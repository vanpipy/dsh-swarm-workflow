import java.io.File;
import java.io.IOException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.nio.file.DirectoryStream;
import java.nio.file.FileVisitResult;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.SimpleFileVisitor;
import java.nio.file.attribute.BasicFileAttributes;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import javax.lang.model.element.Element;
import javax.lang.model.element.ElementKind;
import javax.lang.model.element.ExecutableElement;
import javax.lang.model.element.Modifier;
import javax.lang.model.element.TypeElement;
import javax.lang.model.element.VariableElement;
import javax.lang.model.util.Elements;
import javax.tools.Diagnostic;
import javax.tools.DiagnosticCollector;
import javax.tools.JavaCompiler;
import javax.tools.JavaFileObject;
import javax.tools.SimpleJavaFileObject;
import javax.tools.StandardJavaFileManager;
import javax.tools.ToolProvider;

import com.sun.source.tree.BlockTree;
import com.sun.source.tree.ClassTree;
import com.sun.source.tree.CompilationUnitTree;
import com.sun.source.tree.ExpressionStatementTree;
import com.sun.source.tree.IdentifierTree;
import com.sun.source.tree.ImportTree;
import com.sun.source.tree.LiteralTree;
import com.sun.source.tree.LineMap;
import com.sun.source.tree.MemberSelectTree;
import com.sun.source.tree.MethodTree;
import com.sun.source.tree.PackageTree;
import com.sun.source.tree.StatementTree;
import com.sun.source.tree.Tree;
import com.sun.source.tree.VariableTree;
import com.sun.source.util.JavacTask;
import com.sun.source.util.SourcePositions;
import com.sun.source.util.TreePath;
import com.sun.source.util.TreePathScanner;
import com.sun.source.util.Trees;

/**
 * Answers the seam's questions about one Java file from javac's own semantic
 * model.
 *
 * <p>The compiler is the only authority here. A text search narrows the files
 * that are compiled; every place that is reported was resolved by javac from
 * its symbol table, so a name the compiler does not resolve is never reported
 * however often the text contains it. That is what separates the answer from a
 * grep: the compiler knows which {@code counter} a use refers to, which
 * {@code helper} an argument type selected, and where a static import came
 * from.
 *
 * <p>The fifth question is {@code documentSymbols}: one question answers a whole
 * file with the declarations the compiler bound, the javadoc the compiler
 * attributes to each of them, and the comments the file holds, each one judged
 * by javac's own grammar.
 *
 * <p>The wire is one JSON object on stdout, in the shape the Python front end
 * already answers. Coordinates are zero-based on the way in and on the way
 * out; javac's one-based line map is the one place a one is added.
 */
public final class JavaSemantics {

    /** The questions this analyzer answers; anything else is refused before a file is read. */
    private static final Set<String> OPERATIONS =
            Set.of("goToDefinition", "findReferences", "goToImplementation", "hover", "documentSymbols");

    /** Directories a workspace walk skips; they hold generated or vendored sources. */
    private static final Set<String> SKIPPED_DIRECTORIES =
            Set.of("node_modules", ".git", "target", "build", "out", "dist", ".gradle", ".idea");

    /** The most candidate files one answer may compile before it says it stopped early. */
    private static final int MAX_CANDIDATE_FILES = 2000;

    /** The most candidate bytes one answer may read before it says it stopped early. */
    private static final long MAX_CANDIDATE_BYTES = 8L * 1024 * 1024;

    /** The package a file declares, read from its own text. */
    private static final java.util.regex.Pattern PACKAGE_DECLARATION =
            java.util.regex.Pattern.compile("(?m)^\\s*package\\s+([A-Za-z_$][\\w$]*(?:\\.[A-Za-z_$][\\w$]*)*)\\s*;");

    private JavaSemantics() {
    }

    /**
     * Reads the question from the arguments, answers it, and writes one JSON
     * object to stdout.
     *
     * @param args the operation, the file, the cursor, and the workspace root
     */
    public static void main(String[] args) {
        String answer;
        try {
            answer = answer(Request.parse(args));
        } catch (Exception failure) {
            answer = Json.error(describe(failure));
        }
        byte[] bytes = answer.getBytes(StandardCharsets.US_ASCII);
        System.out.write(bytes, 0, bytes.length);
        System.out.flush();
    }

    private static String describe(Exception failure) {
        String message = failure.getMessage();
        if (message == null || message.isEmpty()) {
            return failure.getClass().getSimpleName();
        }
        return failure.getClass().getSimpleName() + ": " + message;
    }

    private static String answer(Request request) throws IOException {
        // An unknown question is refused before the file is read, so a wrong
        // operation never touches the disk.
        if (!OPERATIONS.contains(request.operation())) {
            return Json.error("unknown operation: " + request.operation());
        }
        String source = Files.readString(request.filePath(), StandardCharsets.UTF_8);
        JavaCompiler compiler = ToolProvider.getSystemJavaCompiler();
        if (compiler == null) {
            throw new IllegalStateException("this runtime has no Java compiler");
        }
        try (StandardJavaFileManager fileManager =
                     compiler.getStandardFileManager(null, null, StandardCharsets.UTF_8)) {
            return new Analyzer(request, source, compiler, fileManager).answer();
        }
    }

    /** The arguments the seam sends: the question, the file, the cursor, and the workspace. */
    private record Request(String operation, Path filePath, int line, int character, Path workspaceRoot) {

        static Request parse(String[] args) {
            if (args.length > 0 && args[0].startsWith("-")) {
                return parseFlags(args);
            }
            if (args.length < 5) {
                throw new IllegalArgumentException(
                        "usage: JavaSemantics <operation> <filePath> <line> <character> <workspaceRoot>");
            }
            String operation = args[0];
            String rawRoot = args[4];
            Path workspaceRoot = rawRoot.isEmpty() ? null : Path.of(rawRoot).toAbsolutePath().normalize();
            Path filePath = resolve(args[1], workspaceRoot, "filePath");
            int line = number(args[2], "line");
            int character = number(args[3], "character");
            return new Request(operation, filePath, line, character, workspaceRoot);
        }

        /**
         * The flags the seam may send instead of the positional arguments.
         *
         * <p>The names are the same as the positional ones, so one answer
         * serves both wires. A flag the answer does not need is read and
         * ignored, and the line and the character may be left out.
         */
        private static Request parseFlags(String[] args) {
            Map<String, String> values = new HashMap<>();
            for (int i = 0; i < args.length; i += 2) {
                String flag = args[i];
                if (!flag.startsWith("-")) {
                    throw new IllegalArgumentException("expected a flag, found: " + flag);
                }
                if (i + 1 >= args.length) {
                    throw new IllegalArgumentException("the flag " + flag + " has no value");
                }
                values.put(flag.substring(1), args[i + 1]);
            }
            String rawRoot = values.getOrDefault("workspace", "");
            Path workspaceRoot = rawRoot.isEmpty() ? null : Path.of(rawRoot).toAbsolutePath().normalize();
            Path filePath = resolve(required(values, "file"), workspaceRoot, "filePath");
            int line = number(values.getOrDefault("line", "0"), "line");
            int character = number(values.getOrDefault("character", "0"), "character");
            return new Request(required(values, "operation"), filePath, line, character, workspaceRoot);
        }

        /** The value of a flag the answer needs. */
        private static String required(Map<String, String> values, String name) {
            String value = values.get(name);
            if (value == null || value.isEmpty()) {
                throw new IllegalArgumentException("the flag -" + name + " is missing");
            }
            return value;
        }

        /**
         * A relative file path is resolved against the workspace root, never
         * against the current directory: the seam's workspace is the only root
         * the answer may name.
         */
        private static Path resolve(String raw, Path workspaceRoot, String name) {
            Path path = Path.of(raw);
            if (path.isAbsolute()) {
                return path.toAbsolutePath().normalize();
            }
            if (workspaceRoot == null) {
                throw new IllegalArgumentException(
                        name + " is relative and no workspace root was given");
            }
            return workspaceRoot.resolve(path).toAbsolutePath().normalize();
        }

        private static int number(String raw, String name) {
            try {
                return Integer.parseInt(raw.trim());
            } catch (NumberFormatException failure) {
                throw new IllegalArgumentException(name + " is not a number: " + raw);
            }
        }
    }

    /** One place in a file: a declaration or a reference. */
    private record Site(Path path, Range range) {
    }

    /** One place in a file, as the seam's range: zero-based lines and characters. */
    private record Range(int startLine, int startCharacter, int endLine, int endCharacter) {
    }

    /**
     * One symbol the compiler bound.
     *
     * <p>Every field is always present: a field that does not apply is the
     * empty string, an empty list, or null, so a reader never has to ask
     * whether a key is missing.
     */
    private record Symbol(Path path, Range range, String kind, String name, String type,
                           String signature, String doc, String scope, List<String> flags,
                           Receiver receiver) {
    }

    /** The receiver of a method: the type that holds it, and the name it has. */
    private record Receiver(String type, String name, boolean pointer) {
    }

    /** One comment the compiler's lexer saw, and whether it carries code. */
    private record Comment(Path path, Range range, String text, boolean code) {
    }

    /** One comment as the text holds it, before its markers are taken off. */
    private record RawComment(int start, int end, String text) {
    }

    /**
     * One javac task, the cursor's element, and the four answers.
     *
     * <p>The task holds every file that could hold a reference to the name under
     * the cursor: the requested file, and -- for {@code findReferences} -- the
     * workspace files whose text contains that name. The text search only
     * narrows the candidates; the compiler resolves every place that is
     * reported.
     */
    private static final class Analyzer {

        private final Request request;
        private final String source;
        private final JavaCompiler compiler;
        private final StandardJavaFileManager fileManager;
        private final Trees trees;
        private final SourcePositions positions;
        private final Elements elements;
        private final List<CompilationUnitTree> units = new ArrayList<>();
        private final List<String> notes = new ArrayList<>();
        /** The files the compiler reported an error in; they have no symbols to vouch for. */
        private final Set<Path> broken = new LinkedHashSet<>();
        /** The refusal the compiler's own diagnostics ask for, or null when the file compiles. */
        private String refusal;

        Analyzer(Request request, String source, JavaCompiler compiler, StandardJavaFileManager fileManager)
                throws IOException {
            this.request = request;
            this.source = source;
            this.compiler = compiler;
            this.fileManager = fileManager;

            List<JavaFileObject> compilationUnits = new ArrayList<>();
            if (request.operation().equals("documentSymbols")) {
                // The question about the declarations of a file is answered for
                // the whole package the file belongs to: the measurement asks
                // the compiler once per package, not once per file.
                for (Path file : packageFiles()) {
                    for (JavaFileObject unit : fileManager.getJavaFileObjects(file.toFile())) {
                        compilationUnits.add(unit);
                    }
                }
            } else {
                for (JavaFileObject unit : fileManager.getJavaFileObjects(request.filePath().toFile())) {
                    compilationUnits.add(unit);
                }
                for (Path candidate : candidateFiles(nameUnderCursor())) {
                    for (JavaFileObject unit : fileManager.getJavaFileObjects(candidate.toFile())) {
                        compilationUnits.add(unit);
                    }
                }
            }

            List<String> options = List.of("-proc:none", "-classpath", "", "-sourcepath", sourcePath());
            // The listener is the compiler's own account of the compilation: a
            // file that does not compile has no symbols the compiler can vouch
            // for, and the refusal has to name the error it reported.
            DiagnosticCollector<JavaFileObject> diagnostics = new DiagnosticCollector<>();
            JavacTask task = (JavacTask) compiler.getTask(
                    null, fileManager, diagnostics, options, null, compilationUnits);
            this.trees = Trees.instance(task);
            this.positions = trees.getSourcePositions();
            this.elements = task.getElements();
            for (CompilationUnitTree unit : task.parse()) {
                units.add(unit);
            }
            task.analyze();
            this.refusal = refusalFor(diagnostics);
        }

        /** The answer for the question the seam asked. */
        String answer() {
            if (refusal != null) {
                // The compiler refused the file, and it said why: the error it
                // reported is the answer, and nothing is guessed in its place.
                return Json.error(refusal);
            }
            if (request.operation().equals("documentSymbols")) {
                return documentSymbolsAnswer();
            }
            CompilationUnitTree unit = requestedUnit();
            if (unit == null) {
                return Json.error("cannot find the requested file among the compiled units");
            }
            int offset = cursorOffset(unit);
            if (offset < 0) {
                return emptyAnswer();
            }
            TreePath cursor = cursorPath(unit, offset);
            Element element = cursor == null ? null : trees.getElement(cursor);
            if (element == null) {
                return unboundNameAnswer(cursor);
            }
            if (element.getKind() == ElementKind.PACKAGE) {
                return packageNameAnswer();
            }
            return switch (request.operation()) {
                case "findReferences" -> Json.locations(referenceSites(element), notes);
                case "goToImplementation" -> Json.locations(implementationSites(element), notes);
                case "hover" -> hoverAnswer(element, cursor, unit);
                default -> Json.locations(declarationSite(element), notes);
            };
        }

        /** The answer when the compiler has nothing to say: the true empty result. */
        private String emptyAnswer() {
            if (request.operation().equals("hover")) {
                return Json.hoverEmpty(notes);
            }
            return Json.locations(List.of(), notes);
        }

        /**
         * The answer when the compiler bound the name under the cursor nowhere.
         *
         * <p>An empty set of locations says nothing: the caller cannot tell
         * "there is nothing here" from "this provider cannot say". The refusal
         * names the operation and the reason.
         *
         * <p>A cursor that holds no name at all is a different question. There
         * is nothing to answer there, and the true empty result is the answer:
         * a position that is not on a name is not a refusal.
         *
         * @param cursor - the tree under the cursor.
         * @returns {String} the answer.
         */
        private String unboundNameAnswer(TreePath cursor) {
            if (!holdsName(cursor)) {
                return emptyAnswer();
            }
            if (request.operation().equals("hover")) {
                return Json.hoverEmpty(notes);
            }
            return Json.error(request.operation() + ": the cursor at line " + request.line()
                    + " character " + request.character() + " is on nothing the compiler binds");
        }

        /**
         * Whether the cursor stands on a name.
         *
         * <p>The tree under the cursor is a name when it is an identifier, a
         * qualified name, an imported member or an import itself. A cursor
         * anywhere else -- a keyword, a space, an operator -- is on no name.
         *
         * @param cursor - the tree under the cursor.
         * @returns {boolean} whether that tree is a name.
         */
        private boolean holdsName(TreePath cursor) {
            if (cursor == null) {
                return false;
            }
            Tree.Kind kind = cursor.getLeaf().getKind();
            return kind == Tree.Kind.IDENTIFIER
                    || kind == Tree.Kind.MEMBER_SELECT
                    || kind == Tree.Kind.MEMBER_REFERENCE
                    || kind == Tree.Kind.IMPORT;
        }

        /**
         * The answer when the name under the cursor names a package.
         *
         * <p>A package is declared by a clause, not by a name the compiler
         * binds to a declaration, and this provider answers declarations. The
         * refusal names the operation and the reason.
         */
        private String packageNameAnswer() {
            if (request.operation().equals("hover")) {
                return Json.hoverEmpty(notes);
            }
            return Json.error(request.operation() + ": the name at line " + request.line()
                    + " character " + request.character() + " names a package, not a declaration");
        }

        // --- the cursor ------------------------------------------------------------

        /**
         * The cursor's offset in the file.
         *
         * <p>javac's line map is one-based; the seam's coordinates are
         * zero-based. This is the one place the two meet.
         */
        private int cursorOffset(CompilationUnitTree unit) {
            try {
                LineMap map = unit.getLineMap();
                return (int) map.getPosition(request.line() + 1, request.character() + 1);
            } catch (RuntimeException outside) {
                return -1;
            }
        }

        /**
         * The innermost tree whose source span holds the cursor.
         *
         * <p>The innermost tree is the name itself when the cursor is on a use,
         * and the declaration when it is on a name that the tree does not carry
         * as a child: javac keeps a declaration's name in a field, not in the
         * tree.
         */
        private TreePath cursorPath(CompilationUnitTree unit, int offset) {
            TreePath[] deepest = new TreePath[1];
            int[] depth = new int[1];
            new TreePathScanner<Void, Void>() {
                @Override
                public Void scan(Tree tree, Void p) {
                    if (tree == null) {
                        return null;
                    }
                    TreePath parent = getCurrentPath();
                    TreePath path = parent == null ? new TreePath(unit) : new TreePath(parent, tree);
                    long start = positions.getStartPosition(unit, tree);
                    long end = positions.getEndPosition(unit, tree);
                    if (start >= 0 && end > start && offset >= start && offset < end
                            && depthOf(path) > depth[0]) {
                        depth[0] = depthOf(path);
                        deepest[0] = path;
                    }
                    return super.scan(tree, p);
                }
            }.scan(unit, null);
            return deepest[0];
        }

        /** How deep a path sits in the tree; the compilation unit itself is zero. */
        private static int depthOf(TreePath path) {
            int depth = 0;
            for (TreePath parent = path.getParentPath(); parent != null; parent = parent.getParentPath()) {
                depth++;
            }
            return depth;
        }

        /** The unit that holds the file the cursor is in. */
        private CompilationUnitTree requestedUnit() {
            for (CompilationUnitTree unit : units) {
                if (pathOf(unit).equals(request.filePath())) {
                    return unit;
                }
            }
            return null;
        }

        // --- the answers ------------------------------------------------------------

        /** The declaration of the element, as one site. */
        private List<Site> declarationSite(Element element) {
            TreePath declaration = trees.getPath(element);
            if (declaration == null) {
                // The element has no declaration in the sources that were
                // compiled -- a JDK class, for instance. The true empty answer.
                return List.of();
            }
            Range range = nameRange(declaration, element);
            if (range == null) {
                return List.of();
            }
            return List.of(new Site(pathOf(declaration.getCompilationUnit()), range));
        }

        /**
         * Every place the compiler resolves to the element: the uses it resolved
         * and the declaration itself.
         */
        private List<Site> referenceSites(Element element) {
            List<Site> sites = new ArrayList<>(declarationSite(element));
            for (CompilationUnitTree unit : units) {
                new TreePathScanner<Void, Void>() {
                    @Override
                    public Void scan(Tree tree, Void p) {
                        if (tree == null) {
                            return null;
                        }
                        TreePath parent = getCurrentPath();
                        TreePath path = parent == null ? new TreePath(unit) : new TreePath(parent, tree);
                        if (tree instanceof IdentifierTree || tree instanceof MemberSelectTree) {
                            long start = positions.getStartPosition(unit, tree);
                            long end = positions.getEndPosition(unit, tree);
                            if (start >= 0 && end > start) {
                                Element found = trees.getElement(path);
                                if (found != null && found.equals(element)) {
                                    sites.add(new Site(pathOf(unit), rangeOf(unit, (int) start, (int) end)));
                                }
                            }
                        }
                        return super.scan(tree, p);
                    }
                }.scan(unit, null);
            }
            sites.sort(Analyzer::byPosition);
            return sites;
        }

        /**
         * The implementations of the element: the methods that override it when
         * it is abstract, and the declaration itself when it is not.
         */
        private List<Site> implementationSites(Element element) {
            if (!(element instanceof ExecutableElement method)) {
                return declarationSite(element);
            }
            boolean abstractMethod = method.getModifiers().contains(Modifier.ABSTRACT);
            boolean interfaceMethod = method.getEnclosingElement().getKind() == ElementKind.INTERFACE;
            if (!abstractMethod && !interfaceMethod) {
                return declarationSite(element);
            }
            List<Site> sites = new ArrayList<>();
            for (CompilationUnitTree unit : units) {
                new TreePathScanner<Void, Void>() {
                    @Override
                    public Void scan(Tree tree, Void p) {
                        if (tree == null) {
                            return null;
                        }
                        TreePath parent = getCurrentPath();
                        TreePath path = parent == null ? new TreePath(unit) : new TreePath(parent, tree);
                        if (tree instanceof MethodTree) {
                            Element candidate = trees.getElement(path);
                            if (candidate instanceof ExecutableElement overrider
                                    && overrider.getEnclosingElement() instanceof TypeElement owner
                                    && elements.overrides(overrider, method, owner)) {
                                sites.addAll(declarationSite(candidate));
                            }
                        }
                        return super.scan(tree, p);
                    }
                }.scan(unit, null);
            }
            sites.sort(Analyzer::byPosition);
            return sites;
        }

        /** What the compiler knows about the element, in words. */
        private String hoverAnswer(Element element, TreePath cursor, CompilationUnitTree unit) {
            String text = describe(element);
            if (text == null) {
                return Json.hoverEmpty(notes);
            }
            long start = positions.getStartPosition(unit, cursor.getLeaf());
            long end = positions.getEndPosition(unit, cursor.getLeaf());
            if (start < 0 || end <= start) {
                return Json.hoverEmpty(notes);
            }
            return Json.hover(text, rangeOf(unit, (int) start, (int) end), notes);
        }

        /** The element in words: its kind, its type, and its name. */
        private String describe(Element element) {
            if (element == null) {
                return null;
            }
            ElementKind kind = element.getKind();
            if (kind == ElementKind.PACKAGE) {
                return null;
            }
            String name = element.getSimpleName().toString();
            if (element instanceof ExecutableElement method) {
                StringBuilder signature = new StringBuilder(method.getReturnType().toString())
                        .append(' ').append(name).append('(');
                List<? extends VariableElement> parameters = method.getParameters();
                for (int i = 0; i < parameters.size(); i++) {
                    if (i > 0) {
                        signature.append(", ");
                    }
                    VariableElement parameter = parameters.get(i);
                    signature.append(parameter.asType()).append(' ').append(parameter.getSimpleName());
                }
                return kindWord(kind) + " " + signature.append(')');
            }
            if (element instanceof VariableElement variable) {
                return kindWord(kind) + " " + variable.asType() + " " + name;
            }
            if (element instanceof TypeElement type) {
                return kindWord(kind) + " " + type.getQualifiedName();
            }
            return kindWord(kind) + " " + name;
        }

        private static String kindWord(ElementKind kind) {
            return switch (kind) {
                case METHOD -> "method";
                case CONSTRUCTOR -> "constructor";
                case FIELD -> "field";
                case LOCAL_VARIABLE -> "variable";
                case PARAMETER -> "parameter";
                case CLASS -> "class";
                case INTERFACE -> "interface";
                case ENUM -> "enum";
                case RECORD -> "record";
                case ANNOTATION_TYPE -> "annotation";
                default -> kind.name().toLowerCase(Locale.ROOT).replace('_', ' ');
            };
        }

        // --- the symbols ---------------------------------------------------------------

        /**
         * The symbols the compiler bound in the package, and the comments it saw.
         *
         * <p>One question answers a whole package: every declaration the
         * compiler bound in the compilation units of the package, with the
         * javadoc the compiler attributes to each of them, and every comment
         * the compiler's lexer saw.
         */
        private String documentSymbolsAnswer() {
            CompilationUnitTree unit = requestedUnit();
            if (unit == null) {
                return Json.error("cannot find the requested file among the compiled units");
            }
            List<Symbol> symbols = new ArrayList<>();
            List<Comment> comments = new ArrayList<>();
            List<Path> files = new ArrayList<>();
            for (CompilationUnitTree member : units) {
                if (broken.contains(pathOf(member))) {
                    // A file that does not compile has no symbols the compiler
                    // can vouch for: it is refused when it is asked about.
                    continue;
                }
                files.add(pathOf(member));
                collectDeclarations(member, symbols);
                collectComments(member, comments);
            }
            return Json.symbols(files, symbols, comments);
        }

        /** Every declaration the compiler bound in the unit, in source order. */
        private void collectDeclarations(CompilationUnitTree unit, List<Symbol> symbols) {
            PackageTree packageTree = unit.getPackage();
            if (packageTree != null) {
                Symbol symbol = packageSymbol(unit, packageTree);
                if (symbol != null) {
                    symbols.add(symbol);
                }
            }
            new TreePathScanner<Void, Void>() {
                @Override
                public Void scan(Tree tree, Void p) {
                    if (tree == null) {
                        return null;
                    }
                    TreePath parent = getCurrentPath();
                    TreePath path = parent == null ? new TreePath(unit) : new TreePath(parent, tree);
                    if (tree instanceof ImportTree importTree) {
                        Symbol symbol = importSymbol(unit, importTree);
                        if (symbol != null) {
                            symbols.add(symbol);
                        }
                    } else if (tree instanceof ClassTree || tree instanceof MethodTree
                            || tree instanceof VariableTree) {
                        Symbol symbol = declarationSymbol(unit, path);
                        if (symbol != null) {
                            symbols.add(symbol);
                        }
                    }
                    return super.scan(tree, p);
                }
            }.scan(unit, null);
        }

        /** The symbol the compiler holds for one declaration, or null when it holds none. */
        private Symbol declarationSymbol(CompilationUnitTree unit, TreePath path) {
            Element element = trees.getElement(path);
            if (element == null) {
                return null;
            }
            String name = symbolName(element);
            if (name.isEmpty()) {
                // An anonymous class has no name to measure.
                return null;
            }
            String kind = symbolKind(element);
            if (kind == null) {
                return null;
            }
            Range range = symbolRange(unit, path, element);
            if (range == null) {
                return null;
            }
            return new Symbol(pathOf(unit), range, kind, name, symbolType(element), symbolSignature(element),
                    docFor(element), symbolScope(element), symbolFlags(element, kind), receiverFor(element));
        }

        /** The symbol of the package the file declares. */
        private Symbol packageSymbol(CompilationUnitTree unit, PackageTree packageTree) {
            long start = positions.getStartPosition(unit, packageTree);
            long end = positions.getEndPosition(unit, packageTree);
            if (start < 0 || end <= start) {
                return null;
            }
            String name = packageTree.getPackageName().toString();
            if (name.isEmpty()) {
                return null;
            }
            return new Symbol(pathOf(unit), rangeOf(unit, (int) start, (int) end), "module", name, "", name,
                    "", "package", List.of(), null);
        }

        /**
         * The symbol of an import.
         *
         * <p>The compiler binds no element to an import tree, so the name is
         * the one the qualified identifier ends with and the signature is the
         * identifier itself.
         */
        private Symbol importSymbol(CompilationUnitTree unit, ImportTree importTree) {
            String qualified = importTree.getQualifiedIdentifier().toString();
            if (qualified.isEmpty()) {
                return null;
            }
            String name = qualified.substring(qualified.lastIndexOf('.') + 1);
            long start = positions.getStartPosition(unit, importTree);
            long end = positions.getEndPosition(unit, importTree);
            if (start < 0 || end <= start) {
                return null;
            }
            return new Symbol(pathOf(unit), rangeOf(unit, (int) start, (int) end), "import", name, "",
                    qualified, "", "package", List.of(), null);
        }

        /** The kind the answer carries, or null when the declaration has none of them. */
        private String symbolKind(Element element) {
            ElementKind kind = element.getKind();
            if (kind == ElementKind.CONSTRUCTOR) {
                return "method";
            }
            return switch (kind) {
                case CLASS, RECORD -> "class";
                case INTERFACE, ANNOTATION_TYPE -> "interface";
                case ENUM -> "enum";
                case ENUM_CONSTANT -> "constant";
                case METHOD -> inInterface(element) ? "interface-method" : "method";
                case FIELD -> inInterface(element) ? "constant" : "field";
                case LOCAL_VARIABLE, RESOURCE_VARIABLE, BINDING_VARIABLE, EXCEPTION_PARAMETER -> "local";
                case PARAMETER -> "parameter";
                case TYPE_PARAMETER -> "type";
                default -> null;
            };
        }

        /**
         * The name the source gives the declaration.
         *
         * <p>A constructor borrows the name of its type: the compiler calls it
         * {@code <init>}, the source calls it the type's name.
         */
        private static String symbolName(Element element) {
            if (element.getKind() == ElementKind.CONSTRUCTOR) {
                Element owner = element.getEnclosingElement();
                if (owner instanceof TypeElement type) {
                    return type.getSimpleName().toString();
                }
            }
            return element.getSimpleName().toString();
        }

        /** Whether the element is declared in an interface; an annotation type is one. */
        private static boolean inInterface(Element element) {
            Element owner = element.getEnclosingElement();
            if (owner == null) {
                return false;
            }
            ElementKind kind = owner.getKind();
            return kind == ElementKind.INTERFACE || kind == ElementKind.ANNOTATION_TYPE;
        }

        /** The enclosing scope the compiler reports. */
        private String symbolScope(Element element) {
            return switch (element.getKind()) {
                case LOCAL_VARIABLE, RESOURCE_VARIABLE, BINDING_VARIABLE, EXCEPTION_PARAMETER -> "block";
                case PARAMETER -> "function";
                case FIELD, ENUM_CONSTANT, METHOD, CONSTRUCTOR -> "class";
                case CLASS, INTERFACE, ENUM, RECORD, ANNOTATION_TYPE, TYPE_PARAMETER -> typeScope(element);
                default -> "unknown";
            };
        }

        /** The scope a type is declared in: its package, or the type that holds it. */
        private static String typeScope(Element element) {
            Element owner = element.getEnclosingElement();
            if (owner == null) {
                return "unknown";
            }
            return switch (owner.getKind()) {
                case PACKAGE -> "package";
                case CLASS, INTERFACE, ENUM, RECORD, ANNOTATION_TYPE -> "class";
                case METHOD, CONSTRUCTOR -> "block";
                default -> "unknown";
            };
        }

        /** The type of the name the compiler bound, or the empty string when it has none. */
        private String symbolType(Element element) {
            if (element.getKind() == ElementKind.CONSTRUCTOR) {
                Element owner = element.getEnclosingElement();
                return owner instanceof TypeElement type ? type.getQualifiedName().toString() : "";
            }
            if (element instanceof ExecutableElement method) {
                return method.getReturnType().toString();
            }
            if (element instanceof VariableElement variable) {
                return variable.asType().toString();
            }
            return "";
        }

        /** The signature as the compiler spells it. */
        private String symbolSignature(Element element) {
            if (element instanceof ExecutableElement method) {
                StringBuilder signature = new StringBuilder();
                if (element.getKind() != ElementKind.CONSTRUCTOR) {
                    signature.append(method.getReturnType()).append(' ');
                }
                signature.append(symbolName(element)).append('(');
                List<? extends VariableElement> parameters = method.getParameters();
                for (int i = 0; i < parameters.size(); i++) {
                    if (i > 0) {
                        signature.append(", ");
                    }
                    VariableElement parameter = parameters.get(i);
                    signature.append(parameter.asType()).append(' ').append(parameter.getSimpleName());
                }
                return signature.append(')').toString();
            }
            if (element instanceof VariableElement variable) {
                return variable.asType() + " " + element.getSimpleName();
            }
            if (element instanceof TypeElement type) {
                return type.getQualifiedName().toString();
            }
            return element.getSimpleName().toString();
        }

        /**
         * The flags the answer carries.
         *
         * <p>The vocabulary is the one the three languages share: a name the
         * language exposes outside its unit is {@code exported}, a name it
         * hides is {@code private}, a modifier carries its own flag, and the
         * role of the declaration mirrors its kind.
         */
        private List<String> symbolFlags(Element element, String kind) {
            List<String> flags = new ArrayList<>();
            Set<Modifier> modifiers = element.getModifiers();
            if (modifiers.contains(Modifier.PUBLIC)) {
                flags.add("exported");
            }
            if (modifiers.contains(Modifier.PRIVATE) || modifiers.contains(Modifier.PROTECTED)) {
                flags.add("private");
            }
            if (modifiers.contains(Modifier.STATIC)) {
                flags.add("static");
            }
            if (modifiers.contains(Modifier.FINAL)) {
                flags.add("final");
            }
            if (modifiers.contains(Modifier.ABSTRACT)) {
                flags.add("abstract");
            }
            if ("constant".equals(kind)) {
                flags.add("constant");
            }
            if ("interface-method".equals(kind)) {
                flags.add("interface-method");
            }
            if ("method".equals(kind) || "interface-method".equals(kind)) {
                flags.add("method");
            }
            if ("field".equals(kind)) {
                flags.add("field");
            }
            if ("local".equals(kind)) {
                flags.add("local");
            }
            if ("parameter".equals(kind)) {
                flags.add("parameter");
            }
            if ("method".equals(kind) || "interface-method".equals(kind)) {
                flags.add("receiver");
            }
            return flags;
        }

        /**
         * The receiver of a method, or null when the declaration is not a method.
         *
         * <p>Java declares no name for its receiver, so the name is empty; the
         * type is the one the compiler holds the method in.
         */
        private Receiver receiverFor(Element element) {
            ElementKind kind = element.getKind();
            if (kind != ElementKind.METHOD && kind != ElementKind.CONSTRUCTOR) {
                return null;
            }
            Element owner = element.getEnclosingElement();
            if (!(owner instanceof TypeElement type)) {
                return null;
            }
            return new Receiver(type.getSimpleName().toString(), "", false);
        }

        /** The range of the name the compiler bound. */
        private Range symbolRange(CompilationUnitTree unit, TreePath path, Element element) {
            Tree leaf = path.getLeaf();
            if (leaf instanceof MethodTree method && element.getKind() == ElementKind.CONSTRUCTOR) {
                Range range = constructorNameRange(unit, method);
                if (range != null) {
                    return range;
                }
            }
            if (leaf instanceof VariableTree variable && variable.getType() == null) {
                // An enum constant carries no type in the tree; its name is the
                // first name of the declaration.
                Range range = declaredNameRange(unit, variable, element.getSimpleName().toString());
                if (range != null) {
                    return range;
                }
            }
            return nameRange(path, element);
        }

        /** The range of a constructor's name, which stands in front of its parameters. */
        private Range constructorNameRange(CompilationUnitTree unit, Tree declaration) {
            int begin = (int) positions.getStartPosition(unit, declaration);
            if (begin < 0) {
                return null;
            }
            String text = unitText(unit);
            int open = text.indexOf('(', begin);
            if (open < 0) {
                return null;
            }
            int start = open;
            while (start > 0 && Character.isJavaIdentifierPart(text.charAt(start - 1))) {
                start--;
            }
            if (start >= open) {
                return null;
            }
            return rangeOf(unit, start, open);
        }

        /** The range of the name that follows the declaration's own start. */
        private Range declaredNameRange(CompilationUnitTree unit, Tree declaration, String name) {
            long begin = positions.getStartPosition(unit, declaration);
            if (begin < 0) {
                return null;
            }
            int found = nameAt(unit, (int) begin, name);
            if (found < 0) {
                return null;
            }
            return rangeOf(unit, found, found + name.length());
        }

        /**
         * The javadoc the compiler attributes to the declaration.
         *
         * <p>The attribution is the compiler's own: a javadoc that an
         * annotation separates from the declaration is still the javadoc of
         * that declaration.
         */
        private String docFor(Element element) {
            String doc = elements.getDocComment(element);
            return doc == null ? "" : doc.trim();
        }

        /**
         * Every comment the file holds, except the javadocs.
         *
         * <p>The JDK's public tree API does not carry the lexer's comment list,
         * so the front end finds the comments in the file's text the way a
         * lexer does: it skips the string, character and text-block literals.
         * Every comment it finds is then judged by javac's own grammar.
         */
        private void collectComments(CompilationUnitTree unit, List<Comment> comments) {
            String text = unitText(unit);
            for (RawComment raw : rawComments(text)) {
                if (raw.text().startsWith("/**")) {
                    // A javadoc is documentation, not a comment.
                    continue;
                }
                String content = stripMarkers(raw.text());
                comments.add(new Comment(pathOf(unit), rangeOf(unit, raw.start(), raw.end()), content,
                        commentCarriesCode(content)));
            }
        }

        /** The comments the text holds, with the places they stand. */
        private static List<RawComment> rawComments(String text) {
            List<RawComment> comments = new ArrayList<>();
            int at = 0;
            while (at < text.length()) {
                char here = text.charAt(at);
                if (here == '/' && at + 1 < text.length() && text.charAt(at + 1) == '/') {
                    int end = at;
                    while (end < text.length() && text.charAt(end) != '\n') {
                        end++;
                    }
                    comments.add(new RawComment(at, end, text.substring(at, end)));
                    at = end;
                } else if (here == '/' && at + 1 < text.length() && text.charAt(at + 1) == '*') {
                    int close = text.indexOf("*/", at + 2);
                    int end = close < 0 ? text.length() : close + 2;
                    comments.add(new RawComment(at, end, text.substring(at, end)));
                    at = end;
                } else if (here == '"' && text.startsWith("\"\"\"", at)) {
                    at = skipTextBlock(text, at);
                } else if (here == '"') {
                    at = skipQuoted(text, at, '"');
                } else if (here == '\'') {
                    at = skipQuoted(text, at, '\'');
                } else {
                    at++;
                }
            }
            return comments;
        }

        /** The place after the quoted literal that starts here. */
        private static int skipQuoted(String text, int start, char quote) {
            int at = start + 1;
            while (at < text.length()) {
                char here = text.charAt(at);
                if (here == '\\') {
                    at += 2;
                    continue;
                }
                if (here == quote) {
                    return at + 1;
                }
                at++;
            }
            return at;
        }

        /** The place after the text block that starts here. */
        private static int skipTextBlock(String text, int start) {
            int close = text.indexOf("\"\"\"", start + 3);
            return close < 0 ? text.length() : close + 3;
        }

        /** The text of a comment without its markers. */
        static String stripMarkers(String raw) {
            String body = raw;
            if (body.startsWith("//")) {
                return body.substring(2).trim();
            }
            if (body.startsWith("/*")) {
                body = body.substring(2);
                if (body.endsWith("*/")) {
                    body = body.substring(0, body.length() - 2);
                }
            }
            String[] lines = body.split("\n", -1);
            StringBuilder out = new StringBuilder();
            for (int i = 0; i < lines.length; i++) {
                if (i > 0) {
                    out.append('\n');
                }
                out.append(i == 0 ? lines[i].stripTrailing() : stripLeadingStar(lines[i]));
            }
            return out.toString().trim();
        }

        /** A line of a block comment without its leading star. */
        private static String stripLeadingStar(String line) {
            int at = 0;
            while (at < line.length() && Character.isWhitespace(line.charAt(at))) {
                at++;
            }
            if (at < line.length() && line.charAt(at) == '*') {
                at++;
                if (at < line.length() && line.charAt(at) == ' ') {
                    at++;
                }
            }
            return line.substring(at).stripTrailing();
        }

        /**
         * Whether the compiler reads the comment's text as a program.
         *
         * <p>The text is put into the positions a Java program has: a method's
         * body and a class's body. A text that parses in neither is prose, and
         * a text that parses holds statements -- a bare name and a bare
         * literal are not statements of code.
         */
        private boolean commentCarriesCode(String text) {
            if (text.isEmpty()) {
                return false;
            }
            return snippetHoldsCode(text, true) || snippetHoldsCode(text, false);
        }

        /** Whether the text parses in a method's body (true) or in a class's body (false). */
        private boolean snippetHoldsCode(String text, boolean methodBody) {
            String source = methodBody
                    ? "class __Probe { void __probe() { " + text + " } }"
                    : "class __Probe { " + text + " }";
            DiagnosticCollector<JavaFileObject> diagnostics = new DiagnosticCollector<>();
            try {
                JavaFileObject file = new SourceFile("__Probe.java", source);
                JavacTask task = (JavacTask) compiler.getTask(
                        null, fileManager, diagnostics, List.of("-proc:none"), null, List.of(file));
                CompilationUnitTree parsed = task.parse().iterator().next();
                for (Diagnostic<? extends JavaFileObject> diagnostic : diagnostics.getDiagnostics()) {
                    if (diagnostic.getKind() == Diagnostic.Kind.ERROR) {
                        return false;
                    }
                }
                return bodyHoldsCode(parsed, methodBody);
            } catch (IOException | RuntimeException failure) {
                return false;
            }
        }

        /** Whether the parsed probe holds a statement that is not a bare name or a bare literal. */
        private static boolean bodyHoldsCode(CompilationUnitTree parsed, boolean methodBody) {
            ClassTree probe = null;
            for (Tree declaration : parsed.getTypeDecls()) {
                if (declaration instanceof ClassTree type) {
                    probe = type;
                    break;
                }
            }
            if (probe == null) {
                return false;
            }
            if (!methodBody) {
                return !probe.getMembers().isEmpty();
            }
            for (Tree member : probe.getMembers()) {
                if (member instanceof MethodTree method) {
                    BlockTree body = method.getBody();
                    return body != null && holdsCodeStatement(body.getStatements());
                }
            }
            return false;
        }

        /** Whether the statements hold one that is not a bare name and not a bare literal. */
        private static boolean holdsCodeStatement(List<? extends StatementTree> statements) {
            for (StatementTree statement : statements) {
                if (statement instanceof ExpressionStatementTree expression) {
                    Tree inner = expression.getExpression();
                    if (inner instanceof IdentifierTree || inner instanceof LiteralTree) {
                        continue;
                    }
                }
                return true;
            }
            return false;
        }

        // --- positions ---------------------------------------------------------------

        /**
         * The range of the name in a declaration.
         *
         * <p>javac does not place a declaration's name in the tree, so the
         * position comes from the type that precedes it: a method's name
         * follows its return type, a variable's name follows its type, and a
         * class's name follows the keyword. The text confirms the name the
         * compiler says is there.
         */
        private Range nameRange(TreePath declaration, Element element) {
            CompilationUnitTree unit = declaration.getCompilationUnit();
            Tree leaf = declaration.getLeaf();
            String name = element.getSimpleName().toString();
            int start = -1;
            if (leaf instanceof MethodTree method) {
                Tree returnType = method.getReturnType();
                start = returnType == null
                        ? (int) positions.getStartPosition(unit, method)
                        : (int) positions.getEndPosition(unit, returnType);
            } else if (leaf instanceof VariableTree variable) {
                start = (int) positions.getEndPosition(unit, variable.getType());
            } else if (leaf instanceof ClassTree) {
                start = classNameStart(unit, leaf, name);
            }
            if (start >= 0) {
                int found = nameAt(unit, start, name);
                if (found >= 0) {
                    return rangeOf(unit, found, found + name.length());
                }
            }
            // The declaration's own extent is the answer of last resort.
            long begin = positions.getStartPosition(unit, leaf);
            long end = positions.getEndPosition(unit, leaf);
            if (begin >= 0 && end > begin) {
                return rangeOf(unit, (int) begin, (int) end);
            }
            return null;
        }

        /** The offset of the class's name, which follows the class keyword. */
        private int classNameStart(CompilationUnitTree unit, Tree declaration, String name) {
            int begin = (int) positions.getStartPosition(unit, declaration);
            if (begin < 0) {
                return -1;
            }
            String text = unitText(unit);
            for (String keyword : List.of("class", "interface", "enum", "record")) {
                int at = indexOfWord(text, keyword, begin);
                if (at >= 0) {
                    int found = nameAt(unit, at + keyword.length(), name);
                    if (found >= 0) {
                        return found;
                    }
                }
            }
            return -1;
        }

        /** The offset of the name, when the text at that offset is the name. */
        private int nameAt(CompilationUnitTree unit, int from, String name) {
            String text = unitText(unit);
            if (text.isEmpty()) {
                return -1;
            }
            int at = skipSpace(text, Math.max(0, Math.min(from, text.length())));
            if (!text.startsWith(name, at)) {
                return -1;
            }
            if (at > 0 && Character.isJavaIdentifierPart(text.charAt(at - 1))) {
                return -1;
            }
            int after = at + name.length();
            if (after < text.length() && Character.isJavaIdentifierPart(text.charAt(after))) {
                return -1;
            }
            return at;
        }

        /** The first whole-word occurrence of the word at or after the offset. */
        private static int indexOfWord(String text, String word, int from) {
            int at = Math.max(0, Math.min(from, text.length()));
            while (at < text.length()) {
                int found = text.indexOf(word, at);
                if (found < 0) {
                    return -1;
                }
                boolean before = found > 0 && Character.isJavaIdentifierPart(text.charAt(found - 1));
                int after = found + word.length();
                boolean behind = after < text.length() && Character.isJavaIdentifierPart(text.charAt(after));
                if (!before && !behind) {
                    return found;
                }
                at = found + 1;
            }
            return -1;
        }

        /** The offset of the next character that is not space. */
        private static int skipSpace(String text, int from) {
            int at = from;
            while (at < text.length() && Character.isWhitespace(text.charAt(at))) {
                at++;
            }
            return at;
        }

        /** The text of a unit, or the empty text when it cannot be read. */
        private static String unitText(CompilationUnitTree unit) {
            try {
                return unit.getSourceFile().getCharContent(false).toString();
            } catch (IOException unreadable) {
                return "";
            }
        }

        /** The range of two offsets, in the seam's zero-based coordinates. */
        private static Range rangeOf(CompilationUnitTree unit, int start, int end) {
            LineMap map = unit.getLineMap();
            int startLine = (int) (map.getLineNumber(start) - 1);
            int startCharacter = (int) (map.getColumnNumber(start) - 1);
            int endLine = (int) (map.getLineNumber(end) - 1);
            int endCharacter = (int) (map.getColumnNumber(end) - 1);
            return new Range(startLine, startCharacter, endLine, endCharacter);
        }

        private static Path pathOf(CompilationUnitTree unit) {
            try {
                return Path.of(unit.getSourceFile().toUri()).toAbsolutePath().normalize();
            } catch (RuntimeException notAFile) {
                return Path.of(unit.getSourceFile().getName()).toAbsolutePath().normalize();
            }
        }

        private static int byPosition(Site left, Site right) {
            int byPath = left.path().compareTo(right.path());
            if (byPath != 0) {
                return byPath;
            }
            int byLine = Integer.compare(left.range().startLine(), right.range().startLine());
            if (byLine != 0) {
                return byLine;
            }
            return Integer.compare(left.range().startCharacter(), right.range().startCharacter());
        }

        // --- the workspace ------------------------------------------------------------

        /**
         * The files of the package the requested file belongs to.
         *
         * <p>A Java package is a folder: every source file beside the
         * requested one is in the same package, and the compiler resolves
         * them as one unit.
         */
        private List<Path> packageFiles() {
            Path directory = request.filePath().getParent();
            if (directory == null) {
                return List.of(request.filePath());
            }
            List<Path> found = new ArrayList<>();
            try (DirectoryStream<Path> stream = Files.newDirectoryStream(directory, "*.java")) {
                for (Path file : stream) {
                    if (Files.isRegularFile(file)) {
                        found.add(file.toAbsolutePath().normalize());
                    }
                }
            } catch (IOException unreadable) {
                notes.add("the package folder could not be read: " + unreadable.getMessage());
                return List.of(request.filePath());
            }
            Collections.sort(found);
            return found;
        }

        /**
         * The refusal the compiler's own diagnostics ask for.
         *
         * <p>A file that does not compile has no symbols the compiler can
         * vouch for: the names it binds are the compiler's error types, not
         * the program's. The refusal names the error the compiler reported,
         * so the reader learns what it said and not only that something
         * failed. Another file's error is that file's own: it is remembered,
         * and it does not make this file unanswerable.
         */
        private String refusalFor(DiagnosticCollector<JavaFileObject> diagnostics) {
            List<String> errors = new ArrayList<>();
            for (Diagnostic<? extends JavaFileObject> diagnostic : diagnostics.getDiagnostics()) {
                if (diagnostic.getKind() != Diagnostic.Kind.ERROR) {
                    continue;
                }
                Path source = pathOf(diagnostic.getSource());
                if (source == null) {
                    continue;
                }
                if (!source.equals(request.filePath().toAbsolutePath().normalize())) {
                    broken.add(source);
                    continue;
                }
                errors.add(describe(diagnostic));
            }
            if (errors.isEmpty()) {
                return null;
            }
            StringBuilder message = new StringBuilder("the file ")
                    .append(request.filePath())
                    .append(" does not compile: ")
                    .append(String.join("; ", errors));
            if (errors.size() > 1) {
                message.append(" (and ").append(errors.size() - 1).append(" more errors)");
            }
            return message.toString();
        }

        /** The compiler's own words about one error, in its own coordinates. */
        private static String describe(Diagnostic<? extends JavaFileObject> diagnostic) {
            StringBuilder text = new StringBuilder();
            JavaFileObject source = diagnostic.getSource();
            Path path = pathOf(source);
            if (path != null) {
                text.append(path.getFileName());
            } else if (source != null) {
                text.append(source.getName());
            }
            text.append(':').append(diagnostic.getLineNumber())
                    .append(':').append(diagnostic.getColumnNumber())
                    .append(": ").append(diagnostic.getMessage(Locale.ROOT));
            return text.toString();
        }

        /** The path of a file the compiler read, or null when it lives only in memory. */
        private static Path pathOf(JavaFileObject file) {
            if (file == null) {
                return null;
            }
            try {
                return Path.of(file.toUri()).toAbsolutePath().normalize();
            } catch (RuntimeException notAFile) {
                return null;
            }
        }

        /**
         * The source path javac resolves against: the file's own folder, the
         * folder its package hangs under, and the workspace.
         *
         * <p>The middle one is what makes a crossing package resolve. javac
         * finds an imported type on the source path, and the source path is
         * where the source root is: the folder the package's path hangs under.
         * Without it the compiler cannot see a type that another package
         * declares, whichever folder the caller names as the workspace.
         */
        private String sourcePath() {
            List<String> roots = new ArrayList<>();
            Path parent = request.filePath().getParent();
            if (parent != null) {
                roots.add(parent.toString());
            }
            Path sourceRoot = sourceRoot();
            if (sourceRoot != null) {
                roots.add(sourceRoot.toString());
            }
            if (request.workspaceRoot() != null) {
                roots.add(request.workspaceRoot().toString());
            }
            return String.join(File.pathSeparator, roots);
        }

        /**
         * The folder the package's files hang under.
         *
         * <p>A package's name is the path of its files below the source root,
         * so the root is the ancestor that many levels up. A file in the
         * default package has no package path and no source root to name.
         */
        private Path sourceRoot() {
            String packageName = packageName();
            if (packageName.isEmpty()) {
                return null;
            }
            Path directory = request.filePath().getParent();
            int levels = packageName.split("\\.").length;
            for (int level = 0; level < levels && directory != null; level++) {
                directory = directory.getParent();
            }
            return directory;
        }

        /** The package the file declares, read from its own text. */
        private String packageName() {
            java.util.regex.Matcher matcher = PACKAGE_DECLARATION.matcher(source);
            return matcher.find() ? matcher.group(1) : "";
        }

        /** The name the cursor is on, read from the text; it only narrows the candidates. */
        private String nameUnderCursor() {
            int offset = offsetInText(request.line(), request.character());
            if (offset < 0 || offset >= source.length()) {
                return "";
            }
            int start = offset;
            while (start > 0 && Character.isJavaIdentifierPart(source.charAt(start - 1))) {
                start--;
            }
            int end = offset;
            while (end < source.length() && Character.isJavaIdentifierPart(source.charAt(end))) {
                end++;
            }
            return source.substring(start, end);
        }

        /** The offset of a zero-based line and character in the text. */
        private int offsetInText(int line, int character) {
            int offset = 0;
            for (int i = 0; i < line; i++) {
                int next = source.indexOf('\n', offset);
                if (next < 0) {
                    return -1;
                }
                offset = next + 1;
            }
            return offset + character;
        }

        /**
         * The workspace files that may hold a reference to the name.
         *
         * <p>The text search only narrows the candidates. Every file that is
         * compiled is then resolved by the compiler, so a file that mentions
         * the name without referring to the element adds nothing to the answer.
         */
        private List<Path> candidateFiles(String name) {
            List<Path> found = new ArrayList<>();
            // An implementation always spells the name it implements, and a
            // definition always spells the name it defines, so the text search
            // finds every file that could hold one -- including the file in
            // another package that declares the name.
            if (!request.operation().equals("findReferences")
                    && !request.operation().equals("goToImplementation")) {
                return found;
            }
            if (request.workspaceRoot() == null) {
                notes.add("no workspace root was given; only the requested file was searched");
                return found;
            }
            if (name.isEmpty()) {
                notes.add("the cursor is not on a name; only the requested file was searched");
                return found;
            }
            long[] bytes = {0};
            boolean[] capped = {false};
            try {
                Files.walkFileTree(request.workspaceRoot(), new SimpleFileVisitor<Path>() {
                    @Override
                    public FileVisitResult preVisitDirectory(Path directory, BasicFileAttributes attributes) {
                        Path directoryName = directory.getFileName();
                        if (directoryName != null && SKIPPED_DIRECTORIES.contains(directoryName.toString())) {
                            return FileVisitResult.SKIP_SUBTREE;
                        }
                        return FileVisitResult.CONTINUE;
                    }

                    @Override
                    public FileVisitResult visitFile(Path file, BasicFileAttributes attributes) {
                        if (!file.getFileName().toString().endsWith(".java") || attributes.isSymbolicLink()) {
                            return FileVisitResult.CONTINUE;
                        }
                        if (found.size() >= MAX_CANDIDATE_FILES) {
                            capped[0] = true;
                            return FileVisitResult.TERMINATE;
                        }
                        try {
                            String text = Files.readString(file, StandardCharsets.UTF_8);
                            bytes[0] += text.length();
                            if (bytes[0] > MAX_CANDIDATE_BYTES) {
                                capped[0] = true;
                                return FileVisitResult.TERMINATE;
                            }
                            if (text.contains(name)) {
                                found.add(file);
                            }
                        } catch (IOException unreadable) {
                            // A file that cannot be read is not a candidate.
                        }
                        return FileVisitResult.CONTINUE;
                    }
                });
            } catch (IOException failure) {
                notes.add("the workspace walk stopped: " + failure.getMessage());
            }
            if (capped[0]) {
                notes.add("the workspace walk stopped at the cap ("
                        + MAX_CANDIDATE_FILES + " files, " + MAX_CANDIDATE_BYTES
                        + " bytes); some files were not searched");
            }
            return found;
        }
    }

    /** Writes the answer as ASCII, with the escapes the JSON format requires. */
    private static final class Json {

        private Json() {
        }

        static String error(String message) {
            return "{\"error\":" + string(message) + "}";
        }

        static String locations(List<Site> sites, List<String> notes) {
            StringBuilder out = new StringBuilder("{\"kind\":\"locations\",\"locations\":[");
            for (int i = 0; i < sites.size(); i++) {
                if (i > 0) {
                    out.append(',');
                }
                Site site = sites.get(i);
                out.append("{\"path\":").append(string(site.path().toString()))
                        .append(",\"range\":").append(range(site.range())).append('}');
            }
            out.append(']');
            notes(out, notes);
            return out.append('}').toString();
        }

        static String hover(String contents, Range site, List<String> notes) {
            StringBuilder out = new StringBuilder("{\"kind\":\"hover\",\"hover\":{\"contents\":")
                    .append(string(contents)).append(",\"range\":").append(range(site)).append('}');
            notes(out, notes);
            return out.append('}').toString();
        }

        static String hoverEmpty(List<String> notes) {
            StringBuilder out = new StringBuilder("{\"kind\":\"hover\",\"hover\":null");
            notes(out, notes);
            return out.append('}').toString();
        }

        /** The answer to the one question a whole file is asked. */
        static String symbols(List<Path> files, List<Symbol> symbols, List<Comment> comments) {
            StringBuilder out = new StringBuilder("{\"kind\":\"symbols\",\"files\":[");
            for (int i = 0; i < files.size(); i++) {
                if (i > 0) {
                    out.append(',');
                }
                out.append(string(files.get(i).toString()));
            }
            out.append("],\"symbols\":[");
            for (int i = 0; i < symbols.size(); i++) {
                if (i > 0) {
                    out.append(',');
                }
                out.append(symbol(symbols.get(i)));
            }
            out.append("],\"comments\":[");
            for (int i = 0; i < comments.size(); i++) {
                if (i > 0) {
                    out.append(',');
                }
                out.append(comment(comments.get(i)));
            }
            return out.append("]}").toString();
        }

        /** One symbol, with every field the answer carries. */
        private static String symbol(Symbol symbol) {
            StringBuilder out = new StringBuilder("{\"path\":").append(string(symbol.path().toString()))
                    .append(",\"range\":").append(range(symbol.range()))
                    .append(",\"symbol\":{\"kind\":").append(string(symbol.kind()))
                    .append(",\"name\":").append(string(symbol.name()))
                    .append(",\"type\":").append(string(symbol.type()))
                    .append(",\"signature\":").append(string(symbol.signature()))
                    .append(",\"doc\":").append(string(symbol.doc()))
                    .append(",\"scope\":").append(string(symbol.scope()))
                    .append(",\"flags\":[");
            List<String> flags = symbol.flags();
            for (int i = 0; i < flags.size(); i++) {
                if (i > 0) {
                    out.append(',');
                }
                out.append(string(flags.get(i)));
            }
            out.append("],\"receiver\":");
            Receiver receiver = symbol.receiver();
            if (receiver == null) {
                out.append("null");
            } else {
                out.append("{\"type\":").append(string(receiver.type()))
                        .append(",\"name\":").append(string(receiver.name()))
                        .append(",\"pointer\":").append(receiver.pointer()).append('}');
            }
            return out.append("}}").toString();
        }

        /** One comment, with the text the compiler saw and whether it carries code. */
        private static String comment(Comment comment) {
            return new StringBuilder("{\"path\":").append(string(comment.path().toString()))
                    .append(",\"range\":").append(range(comment.range()))
                    .append(",\"text\":").append(string(comment.text()))
                    .append(",\"code\":").append(comment.code()).append('}').toString();
        }

        private static String range(Range range) {
            return "{\"start\":{\"line\":" + range.startLine()
                    + ",\"character\":" + range.startCharacter()
                    + "},\"end\":{\"line\":" + range.endLine()
                    + ",\"character\":" + range.endCharacter() + "}}";
        }

        private static void notes(StringBuilder out, List<String> notes) {
            for (String note : notes) {
                out.append(",\"note\":").append(string(note));
            }
        }

        /** A JSON string, ASCII only: every character above the ASCII range is escaped. */
        static String string(String value) {
            StringBuilder out = new StringBuilder("\"");
            for (int i = 0; i < value.length(); i++) {
                char character = value.charAt(i);
                switch (character) {
                    case '"' -> out.append("\\\"");
                    case '\\' -> out.append("\\\\");
                    case '\n' -> out.append("\\n");
                    case '\r' -> out.append("\\r");
                    case '\t' -> out.append("\\t");
                    case '\b' -> out.append("\\b");
                    case '\f' -> out.append("\\f");
                    default -> {
                        if (character < 0x20 || character > 0x7e) {
                            out.append(String.format(Locale.ROOT, "\\u%04x", (int) character));
                        } else {
                            out.append(character);
                        }
                    }
                }
            }
            return out.append('"').toString();
        }
    }

    /** A source file that lives only in memory, for the probes the compiler reads. */
    private static final class SourceFile extends SimpleJavaFileObject {

        private final String text;

        SourceFile(String name, String text) {
            super(URI.create("string:///" + name), Kind.SOURCE);
            this.text = text;
        }

        @Override
        public CharSequence getCharContent(boolean ignoreEncodingErrors) {
            return text;
        }
    }
}
