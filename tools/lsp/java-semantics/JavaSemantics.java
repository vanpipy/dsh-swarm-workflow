import java.io.File;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.FileVisitResult;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.SimpleFileVisitor;
import java.nio.file.attribute.BasicFileAttributes;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;

import javax.lang.model.element.Element;
import javax.lang.model.element.ElementKind;
import javax.lang.model.element.ExecutableElement;
import javax.lang.model.element.Modifier;
import javax.lang.model.element.TypeElement;
import javax.lang.model.element.VariableElement;
import javax.lang.model.util.Elements;
import javax.tools.JavaCompiler;
import javax.tools.JavaFileObject;
import javax.tools.StandardJavaFileManager;
import javax.tools.ToolProvider;

import com.sun.source.tree.ClassTree;
import com.sun.source.tree.CompilationUnitTree;
import com.sun.source.tree.IdentifierTree;
import com.sun.source.tree.LineMap;
import com.sun.source.tree.MemberSelectTree;
import com.sun.source.tree.MethodTree;
import com.sun.source.tree.Tree;
import com.sun.source.tree.VariableTree;
import com.sun.source.util.JavacTask;
import com.sun.source.util.SourcePositions;
import com.sun.source.util.TreePath;
import com.sun.source.util.TreePathScanner;
import com.sun.source.util.Trees;

/**
 * Answers the seam's four navigation questions about one Java file from javac's
 * own semantic model.
 *
 * <p>The compiler is the only authority here. A text search narrows the files
 * that are compiled; every place that is reported was resolved by javac from
 * its symbol table, so a name the compiler does not resolve is never reported
 * however often the text contains it. That is what separates the answer from a
 * grep: the compiler knows which {@code counter} a use refers to, which
 * {@code helper} an argument type selected, and where a static import came
 * from.
 *
 * <p>The wire is one JSON object on stdout, in the shape the Python front end
 * already answers. Coordinates are zero-based on the way in and on the way
 * out; javac's one-based line map is the one place a one is added.
 */
public final class JavaSemantics {

    /** The questions this analyzer answers; anything else is refused before a file is read. */
    private static final Set<String> OPERATIONS =
            Set.of("goToDefinition", "findReferences", "goToImplementation", "hover");

    /** Directories a workspace walk skips; they hold generated or vendored sources. */
    private static final Set<String> SKIPPED_DIRECTORIES =
            Set.of("node_modules", ".git", "target", "build", "out", "dist", ".gradle", ".idea");

    /** The most candidate files one answer may compile before it says it stopped early. */
    private static final int MAX_CANDIDATE_FILES = 2000;

    /** The most candidate bytes one answer may read before it says it stopped early. */
    private static final long MAX_CANDIDATE_BYTES = 8L * 1024 * 1024;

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
        private final Trees trees;
        private final SourcePositions positions;
        private final Elements elements;
        private final List<CompilationUnitTree> units = new ArrayList<>();
        private final List<String> notes = new ArrayList<>();

        Analyzer(Request request, String source, JavaCompiler compiler, StandardJavaFileManager fileManager)
                throws IOException {
            this.request = request;
            this.source = source;

            List<JavaFileObject> compilationUnits = new ArrayList<>();
            for (JavaFileObject unit : fileManager.getJavaFileObjects(request.filePath().toFile())) {
                compilationUnits.add(unit);
            }
            for (Path candidate : candidateFiles(nameUnderCursor())) {
                for (JavaFileObject unit : fileManager.getJavaFileObjects(candidate.toFile())) {
                    compilationUnits.add(unit);
                }
            }

            List<String> options = List.of("-proc:none", "-classpath", "", "-sourcepath", sourcePath());
            JavacTask task = (JavacTask) compiler.getTask(
                    null, fileManager, null, options, null, compilationUnits);
            this.trees = Trees.instance(task);
            this.positions = trees.getSourcePositions();
            this.elements = task.getElements();
            for (CompilationUnitTree unit : task.parse()) {
                units.add(unit);
            }
            task.analyze();
        }

        /** The answer for the question the seam asked. */
        String answer() {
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
            if (element == null || element.getKind() == ElementKind.PACKAGE) {
                return emptyAnswer();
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

        /** The source path javac resolves against: the file's own folder and the workspace. */
        private String sourcePath() {
            List<String> roots = new ArrayList<>();
            Path parent = request.filePath().getParent();
            if (parent != null) {
                roots.add(parent.toString());
            }
            if (request.workspaceRoot() != null) {
                roots.add(request.workspaceRoot().toString());
            }
            return String.join(File.pathSeparator, roots);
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
            // An implementation always spells the name it implements, so the
            // text search finds every file that could hold one.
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
}
