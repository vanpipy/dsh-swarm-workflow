// Command go-semantics answers the plugin's LSP questions about a Go file
// from the compiler's own type information.
//
// The provider runs it as
//
//	go run go-semantics.go -operation <op> -file <path> -line <n> -character <n> -workspace <root> -go <resolved go>
//
// with this directory as the working directory, and reads one JSON object
// from stdout:
//
//	{"kind":"locations","locations":[{"path":"...","range":{"start":{"line":N,"character":N},"end":{"line":N,"character":N}}}]}
//	{"kind":"hover","hover":{"contents":"...","range":{"start":{...},"end":{...}}}}
//	{"kind":"hover","hover":null}
//	{"kind":"symbols","files":["..."],"symbols":[...],"comments":[...]}
//	{"error":"..."}
//
// The positions are zero-based on both sides. A named failure - the file is
// not in a package, the cursor is not on an identifier, the package does not
// type-check - is an {"error":...} answer with exit 0; the provider turns it
// into LSP_COMPILER_ERROR. A crash exits non-zero and becomes
// LSP_COMPILER_FAILED.
package main

import (
	"bytes"
	"encoding/json"
	"flag"
	"fmt"
	"go/ast"
	"go/build"
	"go/doc"
	"go/importer"
	"go/parser"
	"go/token"
	"go/types"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"unicode"
	"unicode/utf8"
)

func main() {
	operation := flag.String("operation", "", "the operation to answer")
	file := flag.String("file", "", "the file the question is about")
	line := flag.Int("line", 0, "the zero-based line of the cursor")
	character := flag.Int("character", 0, "the zero-based character of the cursor")
	workspace := flag.String("workspace", "", "the root a relative file path is resolved against")
	goTool := flag.String("go", "", "the resolved Go toolchain")
	flag.Parse()

	answer, err := answer(*operation, *file, *line, *character, *workspace, *goTool)
	if err != nil {
		fmt.Fprint(os.Stdout, errorAnswer(err.Error()))
		return
	}
	fmt.Fprint(os.Stdout, answer)
}

// answer runs the question and returns the JSON the provider reads.
func answer(operation, file string, line, character int, workspace, goTool string) (string, error) {
	switch operation {
	case "goToDefinition", "definition",
		"findReferences", "references",
		"goToImplementation", "implementation", "implementations",
		"hover":
	case "documentSymbols", "symbols":
		// The whole document, not one place in it: the cursor is not read,
		// and the line and the character are not meaningful.
		return documentSymbolsAnswer(file, workspace, goTool)
	default:
		return "", fmt.Errorf("unknown operation %q", operation)
	}

	target, err := resolveFile(file, workspace)
	if err != nil {
		return "", err
	}
	tool := goTool
	if tool == "" {
		tool = "go"
	}

	compiler, err := loadCompiler(filepath.Dir(target), target, tool)
	if err != nil {
		return "", err
	}
	position, err := cursorPosition(compiler.fset, target, line, character)
	if err != nil {
		return "", err
	}
	ident, selector := compiler.identAt(position)
	if ident == nil {
		if compiler.importPathAt(position) {
			return "", fmt.Errorf("%s: the cursor at line %d character %d is on an import path; an import path names a package, not a declaration", operation, line, character)
		}
		return "", fmt.Errorf("%s: the cursor at line %d character %d is not on an identifier", operation, line, character)
	}
	object := compiler.objectAt(ident, selector)

	switch operation {
	case "goToDefinition", "definition":
		if pkgName, ok := object.(*types.PkgName); ok {
			return compiler.importedPackageAnswer(operation, pkgName)
		}
		return locationsAnswer(compiler.definition(object)), nil
	case "findReferences", "references":
		return locationsAnswer(compiler.references(object)), nil
	case "goToImplementation", "implementation", "implementations":
		return locationsAnswer(compiler.implementations(object)), nil
	default:
		contents, span := compiler.hover(object, ident)
		return hoverAnswer(contents, span), nil
	}
}

// resolveFile turns the file the provider named into an absolute path.
func resolveFile(file, workspace string) (string, error) {
	if file == "" {
		return "", fmt.Errorf("no file was named")
	}
	if !filepath.IsAbs(file) {
		if workspace == "" {
			return "", fmt.Errorf("the file path %q is relative and no workspace was named", file)
		}
		file = filepath.Join(workspace, file)
	}
	absolute, err := filepath.Abs(file)
	if err != nil {
		return "", fmt.Errorf("the file path %q cannot be resolved: %w", file, err)
	}
	return filepath.Clean(absolute), nil
}

// listedPackage is what `go list -json` says about one package.
type listedPackage struct {
	Dir             string
	ImportPath      string
	Name            string
	GoFiles         []string
	CompiledGoFiles []string
	Export          string
	Standard        bool
	Imports         []string
	Error           *listError
}

// listError is the error `go list -e` reports for a package it cannot load.
type listError struct {
	Err string
}

// listPackages asks the toolchain about the packages in a directory.
func listPackages(dir, goTool string) ([]listedPackage, error) {
	return listPattern(dir, goTool, ".", nil)
}

// findPackage returns the package that holds the file the question is about.
func findPackage(packages []listedPackage, target string) (*listedPackage, error) {
	for i := range packages {
		listed := &packages[i]
		if listed.Error != nil && listed.Error.Err != "" {
			continue
		}
		for _, name := range listed.CompiledGoFiles {
			if samePath(filepath.Join(listed.Dir, name), target) {
				return listed, nil
			}
		}
		for _, name := range listed.GoFiles {
			if samePath(filepath.Join(listed.Dir, name), target) {
				return listed, nil
			}
		}
	}
	return nil, fmt.Errorf("the file %s is not in a package", target)
}

// compiler holds what the type checker knows about the package under the
// cursor.
type compiler struct {
	fset    *token.FileSet
	info    *types.Info
	files   []sourceFile
	pkg     *types.Package
	owned   map[string]bool
	clauses map[string]*ast.Ident
	docs    documentation
}

// sourceFile is one file of the package: its path and its parsed form.
type sourceFile struct {
	path string
	file *ast.File
}

// loadCompiler type-checks the package that holds the target file, and the
// packages an answer about it crosses.
//
// The target's package is checked from its own source. So are the packages of
// the workspace that import it - a use site of a name the target declares
// lives in one of them - and the packages the target imports - the
// declaration such a use site names lives in one of those. The object a use
// site names is then the very object the declaration is, and an answer crosses
// the package boundary because both ends come from the same check.
func loadCompiler(dir, target, goTool string) (*compiler, error) {
	packages, err := listPackages(dir, goTool)
	if err != nil {
		return nil, err
	}
	listed, err := findPackage(packages, target)
	if err != nil {
		return nil, err
	}

	fset := token.NewFileSet()
	lookup := &exportIndex{
		listed: map[string]string{},
		cached: map[string]string{},
		tool:   goTool,
		dir:    dir,
	}
	for _, candidate := range packages {
		lookup.listed[candidate.ImportPath] = candidate.Export
	}

	var files []*ast.File
	sources := []sourceFile{}
	owned := map[string]bool{}
	for _, name := range listed.GoFiles {
		path := filepath.Join(listed.Dir, name)
		parsed, err := parser.ParseFile(fset, path, nil, parser.ParseComments)
		if err != nil {
			return nil, fmt.Errorf("the file %s cannot be parsed: %w", path, err)
		}
		files = append(files, parsed)
		sources = append(sources, sourceFile{path: path, file: parsed})
		owned[pathKey(path)] = true
	}

	// The workspace is the module the target belongs to. A file outside a
	// module has none, and the answer is then the one the target's own
	// package gives.
	workspace := workspacePackages(dir, goTool)
	sourceSet := map[string]*listedPackage{}
	var importers []string
	if len(workspace) > 0 {
		sourceSet[listed.ImportPath] = listed
		for _, candidate := range workspace {
			if candidate.ImportPath == listed.ImportPath {
				continue
			}
			if namesPackage(candidate.Imports, listed.ImportPath) {
				importers = append(importers, candidate.ImportPath)
			}
			if namesPackage(listed.Imports, candidate.ImportPath) {
				sourceSet[candidate.ImportPath] = candidate
			}
		}
		sort.Strings(importers)
		for _, path := range importers {
			sourceSet[path] = workspace[path]
		}
	}

	info := &types.Info{
		Defs:       map[*ast.Ident]types.Object{},
		Uses:       map[*ast.Ident]types.Object{},
		Selections: map[*ast.SelectorExpr]*types.Selection{},
	}
	resolver := &sourceImporter{
		fset:     fset,
		info:     info,
		lookup:   lookup,
		sources:  sourceSet,
		owned:    owned,
		fallback: importer.ForCompiler(fset, "gc", lookup.open),
		checked:  map[string]*types.Package{},
		pending:  map[string]bool{},
		clauses:  map[string]*ast.Ident{},
	}
	var problems []string
	config := types.Config{
		Importer: resolver,
		Error:    func(err error) { problems = append(problems, err.Error()) },
	}
	pkg, checkErr := config.Check(listed.ImportPath, fset, files, info)
	if checkErr != nil && len(problems) == 0 {
		problems = append(problems, checkErr.Error())
	}
	if len(problems) > 0 {
		return nil, fmt.Errorf("the package %s does not type-check: %s", listed.ImportPath, strings.Join(problems, "; "))
	}

	// The target's own package is the one the importers import. Recording it
	// keeps the two ends of the boundary the same object: a use site in an
	// importer names the very declaration the target's package holds.
	resolver.checked[listed.ImportPath] = pkg

	// The packages that import the target's package are checked after it, so
	// that the names they use are the names the target declares. The export
	// data of the packages those need is asked for in one go.
	needed := []string{}
	for _, candidate := range sourceSet {
		needed = append(needed, candidate.Imports...)
	}
	lookup.ensure(needed)
	for _, path := range importers {
		if _, done := resolver.checked[path]; done {
			continue
		}
		// An importer that does not type-check is left out: the toolchain's
		// export data stands in for it, as it did before.
		_, _ = resolver.Import(path)
	}

	return &compiler{fset: fset, info: info, files: sources, pkg: pkg, owned: owned, clauses: resolver.clauses}, nil
}

// workspacePackages lists the packages of the module that holds the target.
//
// The list is the import graph an answer crosses: a package that imports the
// target's package holds the use sites of the names the target declares, and
// a package the target imports holds the declaration such a use site names.
// A file that is not in a module has no list.
func workspacePackages(dir, goTool string) map[string]*listedPackage {
	root := moduleRoot(dir)
	if root == "" {
		return map[string]*listedPackage{}
	}
	listed, err := listModule(root, goTool)
	if err != nil {
		return map[string]*listedPackage{}
	}
	packages := map[string]*listedPackage{}
	for i := range listed {
		candidate := listed[i]
		if candidate.ImportPath == "" || candidate.Error != nil {
			continue
		}
		packages[candidate.ImportPath] = &candidate
	}
	return packages
}

// moduleRoot returns the directory that holds the module the file belongs to.
//
// The module is the directory that holds a go.mod file. A file that is not in
// a module has none.
func moduleRoot(dir string) string {
	current := dir
	for {
		if _, err := os.Stat(filepath.Join(current, "go.mod")); err == nil {
			return current
		}
		parent := filepath.Dir(current)
		if parent == current {
			return ""
		}
		current = parent
	}
}

// listModule lists the packages of the module, without building them.
//
// The list is about which package imports which, and the export data of the
// target's own package comes from the list the toolchain gave for it.
func listModule(root, goTool string) ([]listedPackage, error) {
	command := exec.Command(goTool, "list", "-e", "-json", "./...")
	command.Dir = root
	var stdout, stderr bytes.Buffer
	command.Stdout = &stdout
	command.Stderr = &stderr
	if err := command.Run(); err != nil {
		return nil, fmt.Errorf("go list failed in %s: %s: %s", root, err, strings.TrimSpace(stderr.String()))
	}
	return decodePackages(&stdout)
}

// decodePackages reads the packages the toolchain listed.
func decodePackages(reader io.Reader) ([]listedPackage, error) {
	decoder := json.NewDecoder(reader)
	var packages []listedPackage
	for {
		var listed listedPackage
		if err := decoder.Decode(&listed); err != nil {
			if err == io.EOF {
				return packages, nil
			}
			return nil, err
		}
		packages = append(packages, listed)
	}
}

// namesPackage reports whether an import list names the package.
func namesPackage(imports []string, path string) bool {
	for _, candidate := range imports {
		if candidate == path {
			return true
		}
	}
	return false
}

// exportIndex opens the toolchain's export data for a package.
//
// The list the toolchain gave for the target's package carries the export
// data of everything that package depends on. A package this front end loads
// beyond that - a package that imports the target's package - can depend on
// packages the list does not name, so a miss is asked of the toolchain once
// and kept.
type exportIndex struct {
	listed map[string]string
	cached map[string]string
	tool   string
	dir    string
}

// open opens the export data of a package.
func (l *exportIndex) open(path string) (io.ReadCloser, error) {
	if file, known := l.listed[path]; known {
		if file == "" {
			return nil, fmt.Errorf("the package %s has no export data", path)
		}
		return os.Open(file)
	}
	if file, cached := l.cached[path]; cached {
		return os.Open(file)
	}
	fetched, err := l.fetch(path)
	if err != nil {
		return nil, fmt.Errorf("the package %s is not in the export list", path)
	}
	l.cached[path] = fetched
	return os.Open(fetched)
}

// ensure asks the toolchain once for the export data of packages the list
// does not carry.
func (l *exportIndex) ensure(paths []string) {
	missing := []string{}
	for _, path := range paths {
		if _, known := l.listed[path]; known {
			continue
		}
		if _, cached := l.cached[path]; cached {
			continue
		}
		missing = append(missing, path)
	}
	if len(missing) == 0 {
		return
	}
	arguments := []string{"list", "-e", "-json", "-export"}
	arguments = append(arguments, missing...)
	command := exec.Command(l.tool, arguments...)
	command.Dir = l.dir
	var stdout bytes.Buffer
	command.Stdout = &stdout
	if err := command.Run(); err != nil {
		return
	}
	listed, err := decodePackages(&stdout)
	if err != nil {
		return
	}
	for _, candidate := range listed {
		if candidate.Export != "" {
			l.cached[candidate.ImportPath] = candidate.Export
		}
	}
}

// fetch asks the toolchain for the export data of one package.
func (l *exportIndex) fetch(path string) (string, error) {
	command := exec.Command(l.tool, "list", "-e", "-json", "-export", path)
	command.Dir = l.dir
	var stdout, stderr bytes.Buffer
	command.Stdout = &stdout
	command.Stderr = &stderr
	if err := command.Run(); err != nil {
		return "", err
	}
	listed, err := decodePackages(&stdout)
	if err != nil {
		return "", err
	}
	for _, candidate := range listed {
		if candidate.ImportPath == path && candidate.Export != "" {
			return candidate.Export, nil
		}
	}
	return "", fmt.Errorf("the package %s has no export data", path)
}

// sourceImporter resolves an import to a package this front end type-checks
// from its own source, and to the toolchain's export data for every other
// package.
//
// A package the workspace holds is checked from source, so the object a use
// site names is the very object the declaration is. That is what lets an
// answer cross the package boundary: both ends come from the same check.
type sourceImporter struct {
	fset     *token.FileSet
	info     *types.Info
	lookup   *exportIndex
	sources  map[string]*listedPackage
	owned    map[string]bool
	fallback types.Importer
	checked  map[string]*types.Package
	pending  map[string]bool
	clauses  map[string]*ast.Ident
}

// Import resolves one import.
func (s *sourceImporter) Import(path string) (*types.Package, error) {
	if pkg, done := s.checked[path]; done {
		return pkg, nil
	}
	if s.pending[path] {
		return nil, fmt.Errorf("the package %s is imported in a cycle", path)
	}
	if listed, local := s.sources[path]; local {
		s.pending[path] = true
		pkg, err := s.check(listed)
		delete(s.pending, path)
		if err == nil {
			s.checked[path] = pkg
			return pkg, nil
		}
	}
	return s.fallback.Import(path)
}

// check type-checks one package from its own source.
//
// A package that does not type-check is not an answer: the importer falls
// back to the toolchain's export data for it, which is what the answer was
// before.
func (s *sourceImporter) check(listed *listedPackage) (*types.Package, error) {
	var files []*ast.File
	var paths []string
	for _, name := range listed.GoFiles {
		path := filepath.Join(listed.Dir, name)
		parsed, err := parser.ParseFile(s.fset, path, nil, parser.ParseComments)
		if err != nil {
			return nil, fmt.Errorf("the file %s cannot be parsed: %w", path, err)
		}
		files = append(files, parsed)
		paths = append(paths, path)
	}
	if len(files) == 0 {
		return nil, fmt.Errorf("the package %s has no Go files", listed.ImportPath)
	}
	var problems []string
	config := types.Config{
		Importer: s,
		Error:    func(err error) { problems = append(problems, err.Error()) },
	}
	pkg, err := config.Check(listed.ImportPath, s.fset, files, s.info)
	if err != nil && len(problems) == 0 {
		problems = append(problems, err.Error())
	}
	if len(problems) > 0 {
		return nil, fmt.Errorf("the package %s does not type-check: %s", listed.ImportPath, strings.Join(problems, "; "))
	}
	for _, path := range paths {
		s.owned[pathKey(path)] = true
	}
	// The clause of the package is where the package's own name is declared.
	// An import statement binds a name to that package, so the clause is what
	// the name resolves to.
	s.clauses[listed.ImportPath] = files[0].Name
	return pkg, nil
}

// --- the package the answer covers ---

// packageFiles returns the files of the package that holds the target file.
//
// The package is the directory's own .go files: the ones the build would
// include. The module is not what makes a package - a directory outside a
// module has no list to ask for, and the file asked about is still in a
// package. The build context's own rule reads the build constraints, so a
// file the build would leave out is left out here too.
//
// A file that is not one of the package's files - a test file, a file the
// build would leave out - is answered for on its own, and the answer names
// just it.
func packageFiles(dir, target string) ([]string, error) {
	entries, err := os.ReadDir(dir)
	if err != nil {
		return nil, fmt.Errorf("the directory %s cannot be read: %w", dir, err)
	}
	paths := []string{}
	for _, entry := range entries {
		name := entry.Name()
		if entry.IsDir() || !strings.HasSuffix(name, ".go") || strings.HasSuffix(name, "_test.go") {
			continue
		}
		path := filepath.Join(dir, name)
		if !buildable(path) {
			continue
		}
		paths = append(paths, path)
	}
	sort.Strings(paths)
	for _, path := range paths {
		if samePath(path, target) {
			return paths, nil
		}
	}
	return []string{target}, nil
}

// buildable reports whether the build would include a file: the build
// context's own rule, which reads the file's build constraints.
func buildable(path string) bool {
	match, err := build.Default.MatchFile(filepath.Dir(path), filepath.Base(path))
	if err != nil {
		return false
	}
	return match
}

// loadPackage loads the package that holds the target file.
//
// The package is the directory's own .go files, and the answer comes from the
// toolchain's own tools: go/ast for the shape, go/types for what it can
// resolve, go/doc for the doc a declaration carries.
//
// A type the compiler cannot resolve leaves its symbol's type empty: the
// clauses the answer is measured on - the receiver's name, the naming, the
// doc - do not need an import to resolve. Only a file that cannot be parsed
// at all is a failure.
func loadPackage(dir, target, goTool string) (*compiler, error) {
	paths, err := packageFiles(dir, target)
	if err != nil {
		return nil, err
	}
	fset := token.NewFileSet()
	parsed, err := parser.ParseFile(fset, target, nil, parser.ParseComments)
	if err != nil {
		return nil, fmt.Errorf("the file %s cannot be parsed: %w", target, err)
	}
	// The package the answer is about is the package the asked file belongs
	// to: a directory may hold more than one package.
	packageName := parsed.Name.Name
	sources := []sourceFile{{path: target, file: parsed}}
	for _, path := range paths {
		if samePath(path, target) {
			continue
		}
		sibling, err := parser.ParseFile(fset, path, nil, parser.ParseComments)
		if err != nil {
			return nil, fmt.Errorf("the file %s cannot be parsed: %w", path, err)
		}
		if sibling.Name.Name != packageName {
			// A file of another package is not one of this package's files.
			continue
		}
		sources = append(sources, sourceFile{path: path, file: sibling})
	}
	sort.Slice(sources, func(left, right int) bool { return sources[left].path < sources[right].path })
	files := []*ast.File{}
	owned := map[string]bool{}
	imports := []string{}
	for _, source := range sources {
		files = append(files, source.file)
		owned[pathKey(source.path)] = true
		for _, imported := range source.file.Imports {
			if name := importPath(imported); name != "" {
				imports = append(imports, name)
			}
		}
	}

	info := &types.Info{
		Defs:       map[*ast.Ident]types.Object{},
		Uses:       map[*ast.Ident]types.Object{},
		Selections: map[*ast.SelectorExpr]*types.Selection{},
	}
	config := types.Config{
		Importer: importer.ForCompiler(fset, "gc", exportLookup(dir, goTool, imports)),
		Error:    func(error) {},
	}
	pkg, _ := config.Check(packageName, fset, files, info)
	if pkg == nil {
		return nil, fmt.Errorf("the package %s cannot be loaded", packageName)
	}
	return &compiler{
		fset:  fset,
		info:  info,
		files: sources,
		pkg:   pkg,
		owned: owned,
		docs:  readDocumentation(sources, packageName),
	}, nil
}

// importPath is the path a file imports.
func importPath(spec *ast.ImportSpec) string {
	if spec.Path == nil {
		return ""
	}
	unquoted, err := strconv.Unquote(spec.Path.Value)
	if err != nil {
		return ""
	}
	return unquoted
}

// exportLookup returns the lookup the importer uses: the export data of the
// packages the file imports.
//
// The toolchain names that data. A directory outside a module has no list of
// its own, so the module-free mode is asked as well: it still names the
// standard library.
func exportLookup(dir, goTool string, imports []string) func(string) (io.ReadCloser, error) {
	paths := map[string]string{}
	for _, name := range imports {
		if isDomainPath(name) {
			// A package from elsewhere is not asked for here: the toolchain
			// would reach for the network, and a type that does not resolve
			// leaves its type empty.
			continue
		}
		for _, listed := range listExports(dir, goTool, name) {
			if listed.Export != "" {
				paths[listed.ImportPath] = listed.Export
			}
		}
	}
	return func(name string) (io.ReadCloser, error) {
		export, found := paths[name]
		if !found {
			return nil, fmt.Errorf("the package %s has no export data", name)
		}
		return os.Open(export)
	}
}

// isDomainPath reports whether an import path names a package from outside
// the standard library: the first element of such a path holds a domain.
func isDomainPath(name string) bool {
	first := name
	if index := strings.Index(name, "/"); index >= 0 {
		first = name[:index]
	}
	return strings.Contains(first, ".")
}

// listExports asks the toolchain about a package and what it depends on: the
// export data it names is what the importer reads.
//
// The toolchain is asked in the module's own mode first. A directory without
// a module has no main module, so the module-free mode is asked as well.
func listExports(dir, goTool, name string) []listedPackage {
	packages, err := listPattern(dir, goTool, name, nil)
	if err != nil {
		packages, err = listPattern(dir, goTool, name, []string{"GO111MODULE=off"})
		if err != nil {
			return nil
		}
	}
	return packages
}

// listPattern asks the toolchain about a package pattern and what it depends
// on, and reads the packages it names.
func listPattern(dir, goTool, pattern string, env []string) ([]listedPackage, error) {
	command := exec.Command(goTool, "list", "-e", "-json", "-export", "-deps", pattern)
	command.Dir = dir
	command.Env = append(os.Environ(), env...)
	var stdout, stderr bytes.Buffer
	command.Stdout = &stdout
	command.Stderr = &stderr
	if err := command.Run(); err != nil {
		return nil, fmt.Errorf("go list failed in %s: %s: %s", dir, err, strings.TrimSpace(stderr.String()))
	}
	decoder := json.NewDecoder(&stdout)
	var packages []listedPackage
	for {
		var listed listedPackage
		if err := decoder.Decode(&listed); err != nil {
			if err == io.EOF {
				break
			}
			return nil, fmt.Errorf("go list in %s produced unreadable output: %w", dir, err)
		}
		packages = append(packages, listed)
	}
	return packages, nil
}

// documentation is the doc the compiler attributes to a package's
// declarations: go/doc's own attribution.
type documentation struct {
	packageDoc string
	funcs      map[*ast.FuncDecl]string
	types      map[*ast.TypeSpec]string
	values     map[*ast.GenDecl]string
}

// readDocumentation reads the doc the compiler attributes to a package's
// declarations.
//
// go/doc is the toolchain's own answer: it says which doc comment belongs to
// which declaration. The AST is kept as it is - the bodies are the answer's
// shape - and the doc is read from go/doc, not from the line above a
// declaration.
func readDocumentation(sources []sourceFile, packageName string) documentation {
	docs := documentation{
		funcs:  map[*ast.FuncDecl]string{},
		types:  map[*ast.TypeSpec]string{},
		values: map[*ast.GenDecl]string{},
	}
	files := map[string]*ast.File{}
	for _, source := range sources {
		files[source.path] = source.file
	}
	read := doc.New(&ast.Package{Name: packageName, Files: files}, "", doc.AllDecls|doc.PreserveAST)
	if read == nil {
		return docs
	}
	docs.packageDoc = trimmed(read.Doc)
	for _, fn := range read.Funcs {
		docs.funcs[fn.Decl] = trimmed(fn.Doc)
	}
	for _, typ := range read.Types {
		for _, fn := range typ.Methods {
			docs.funcs[fn.Decl] = trimmed(fn.Doc)
		}
		for _, spec := range typ.Decl.Specs {
			declared, ok := spec.(*ast.TypeSpec)
			if ok && declared.Name.Name == typ.Name {
				docs.types[declared] = trimmed(typ.Doc)
			}
		}
		for _, value := range typ.Consts {
			docs.values[value.Decl] = trimmed(value.Doc)
		}
		for _, value := range typ.Vars {
			docs.values[value.Decl] = trimmed(value.Doc)
		}
	}
	for _, value := range read.Consts {
		docs.values[value.Decl] = trimmed(value.Doc)
	}
	for _, value := range read.Vars {
		docs.values[value.Decl] = trimmed(value.Doc)
	}
	return docs
}

// trimmed is a doc without the spaces around it: the text a reader sees is
// the text a comment says.
func trimmed(text string) string {
	return strings.TrimSpace(text)
}

// cursorPosition turns the seam's zero-based line and character into a
// position in the parsed file.
func cursorPosition(fset *token.FileSet, target string, line, character int) (token.Pos, error) {
	if line < 0 {
		return token.NoPos, fmt.Errorf("the line %d is not a line", line)
	}
	if character < 0 {
		return token.NoPos, fmt.Errorf("the character %d is not a character", character)
	}
	var file *token.File
	fset.Iterate(func(candidate *token.File) bool {
		if samePath(candidate.Name(), target) {
			file = candidate
			return false
		}
		return true
	})
	if file == nil {
		return token.NoPos, fmt.Errorf("the file %s is not a source file of its package", target)
	}
	number := line + 1
	if number > file.LineCount() {
		return token.NoPos, fmt.Errorf("the line %d is past the end of %s", line, target)
	}
	start := file.LineStart(number)
	return file.Pos(file.Offset(start) + character), nil
}

// identAt returns the identifier under the cursor and the selector it is the
// field or method of, if it is one.
func (c *compiler) identAt(position token.Pos) (*ast.Ident, *ast.SelectorExpr) {
	var ident *ast.Ident
	var selector *ast.SelectorExpr
	for _, source := range c.files {
		ast.Inspect(source.file, func(node ast.Node) bool {
			switch typed := node.(type) {
			case *ast.SelectorExpr:
				if covers(typed.Sel, position) {
					ident = typed.Sel
					selector = typed
				}
			case *ast.Ident:
				if covers(typed, position) && ident == nil {
					ident = typed
				}
			}
			return true
		})
	}
	return ident, selector
}

// objectAt returns the object the identifier under the cursor denotes.
func (c *compiler) objectAt(ident *ast.Ident, selector *ast.SelectorExpr) types.Object {
	if object := c.info.Uses[ident]; object != nil {
		return object
	}
	if object := c.info.Defs[ident]; object != nil {
		return object
	}
	if selector != nil {
		if selection := c.info.Selections[selector]; selection != nil {
			return selection.Obj()
		}
	}
	return nil
}

// importPathAt reports whether the cursor is on the path of an import
// statement.
//
// The path is a string literal, not a name: the compiler binds no
// declaration to it, so a question about it has no answer to give - only a
// refusal that says why.
func (c *compiler) importPathAt(position token.Pos) bool {
	found := false
	for _, source := range c.files {
		ast.Inspect(source.file, func(node ast.Node) bool {
			spec, ok := node.(*ast.ImportSpec)
			if !ok || spec.Path == nil {
				return true
			}
			if spec.Path.Pos() <= position && position < spec.Path.End() {
				found = true
			}
			return true
		})
	}
	return found
}

// importedPackageAnswer answers the clause of the package an import names.
//
// The name in an import statement names a package, and a package is declared
// by its clause: `package base`, in the file that declares it. The compiler
// binds the import's name to that package, so the answer is the clause and
// not the import statement itself.
//
// A package whose clause is not among the sources this front end compiled -
// a package of the standard library, say - has no clause to name. The answer
// is then a refusal that names the operation, not an empty set that says
// nothing.
func (c *compiler) importedPackageAnswer(operation string, pkgName *types.PkgName) (string, error) {
	imported := pkgName.Imported()
	if imported == nil {
		return "", fmt.Errorf("%s: the import names a package the compiler could not load", operation)
	}
	if site := c.importedPackageSite(imported); len(site) > 0 {
		return locationsAnswer(site), nil
	}
	return "", fmt.Errorf("%s: the import names the package %s, whose clause is not among the sources this front end compiled", operation, imported.Path())
}

// importedPackageSite answers the place a package's name is declared: the
// name of its clause, in the file that holds the clause.
//
// The name an import statement binds is not the answer: it is the name of
// the import, in the file that imports. The clause of the imported package
// is where the package's own name is declared.
func (c *compiler) importedPackageSite(imported *types.Package) []site {
	ident, ok := c.clauses[imported.Path()]
	if !ok || ident == nil {
		return nil
	}
	position := ident.Pos()
	if !position.IsValid() {
		return nil
	}
	location := c.fset.Position(position)
	if !c.owned[pathKey(location.Filename)] {
		return nil
	}
	return []site{c.siteAt(position, len(ident.Name))}
}

// definition answers the declaration of the object.
func (c *compiler) definition(object types.Object) []site {
	if object == nil {
		return nil
	}
	position := object.Pos()
	if !position.IsValid() {
		return nil
	}
	location := c.fset.Position(position)
	if !c.owned[pathKey(location.Filename)] {
		return nil
	}
	return []site{c.siteAt(position, len(object.Name()))}
}

// references answers every site in the package that resolves to the object.
func (c *compiler) references(object types.Object) []site {
	if object == nil {
		return nil
	}
	var idents []*ast.Ident
	for ident, defined := range c.info.Defs {
		if defined == object {
			idents = append(idents, ident)
		}
	}
	for ident, used := range c.info.Uses {
		if used == object {
			idents = append(idents, ident)
		}
	}
	sort.Slice(idents, func(i, j int) bool { return idents[i].Pos() < idents[j].Pos() })
	sites := make([]site, 0, len(idents))
	for _, ident := range idents {
		sites = append(sites, c.siteAt(ident.Pos(), len(ident.Name)))
	}
	return sites
}

// implementations answers the code behind the name under the cursor: the
// methods that implement the interface method it is on, and the methods that
// implement the interface type it names. Anything else answers its own
// declaration.
//
// An interface method carries a receiver in go/types - the interface itself
// is the receiver - so the receiver does not tell an interface method from a
// concrete one. The declaring interface does: only an interface's own method
// object is in that interface's method set.
func (c *compiler) implementations(object types.Object) []site {
	if function, ok := object.(*types.Func); ok {
		signature, ok := function.Type().(*types.Signature)
		if !ok {
			return c.definition(object)
		}
		if c.interfaceFor(function) == nil {
			return c.definition(object)
		}
		return c.methodsMatching(function.Name(), signature)
	}
	if name, ok := object.(*types.TypeName); ok {
		iface, ok := name.Type().Underlying().(*types.Interface)
		if !ok {
			return c.definition(object)
		}
		var sites []site
		for i := 0; i < iface.NumMethods(); i++ {
			declared := iface.Method(i)
			signature, ok := declared.Type().(*types.Signature)
			if !ok {
				continue
			}
			sites = append(sites, c.methodsMatching(declared.Name(), signature)...)
		}
		sort.Slice(sites, func(i, j int) bool { return sites[i].before(sites[j]) })
		return sites
	}
	return c.definition(object)
}

// methodsMatching answers the methods of the package's own concrete types
// whose name and signature match the interface method.
func (c *compiler) methodsMatching(name string, signature *types.Signature) []site {
	var sites []site
	for _, typeName := range c.namedTypes() {
		if _, isInterface := typeName.Type().Underlying().(*types.Interface); isInterface {
			continue
		}
		methodSet := types.NewMethodSet(types.NewPointer(typeName.Type()))
		for i := 0; i < methodSet.Len(); i++ {
			member, ok := methodSet.At(i).Obj().(*types.Func)
			if !ok || member.Name() != name {
				continue
			}
			memberSignature, ok := member.Type().(*types.Signature)
			if !ok || !sameSignature(memberSignature, signature) {
				continue
			}
			sites = append(sites, c.siteAt(member.Pos(), len(member.Name())))
		}
	}
	return sites
}

// interfaceFor returns the interface in the package that declares the
// method, if there is one.
func (c *compiler) interfaceFor(function *types.Func) *types.TypeName {
	for _, name := range c.namedTypes() {
		iface, ok := name.Type().Underlying().(*types.Interface)
		if !ok {
			continue
		}
		for i := 0; i < iface.NumMethods(); i++ {
			if iface.Method(i) == function {
				return name
			}
		}
	}
	return nil
}

// namedTypes returns the named types of the package, in source order.
func (c *compiler) namedTypes() []*types.TypeName {
	var names []*types.TypeName
	for _, defined := range c.info.Defs {
		if name, ok := defined.(*types.TypeName); ok {
			names = append(names, name)
		}
	}
	sort.Slice(names, func(i, j int) bool { return names[i].Pos() < names[j].Pos() })
	return names
}

// hover answers the kind, the name and the type of the object, and the range
// of the name under the cursor.
func (c *compiler) hover(object types.Object, ident *ast.Ident) (string, *site) {
	if object == nil {
		return "", nil
	}
	span := c.siteAt(ident.Pos(), len(ident.Name))
	return describe(object), &span
}

// siteAt turns a position and a name length into a zero-based range.
func (c *compiler) siteAt(position token.Pos, length int) site {
	location := c.fset.Position(position)
	return site{
		path:           location.Filename,
		startLine:      location.Line - 1,
		startCharacter: location.Column - 1,
		endLine:        location.Line - 1,
		endCharacter:   location.Column - 1 + length,
	}
}

// site is one place in a file.
type site struct {
	path           string
	startLine      int
	startCharacter int
	endLine        int
	endCharacter   int
}

// before orders two sites by where they are.
func (s site) before(other site) bool {
	if s.path != other.path {
		return s.path < other.path
	}
	if s.startLine != other.startLine {
		return s.startLine < other.startLine
	}
	return s.startCharacter < other.startCharacter
}

// describe names the kind, the name and the type of an object.
func describe(object types.Object) string {
	switch typed := object.(type) {
	case *types.Var:
		if typed.IsField() {
			return "field " + typed.Name() + " " + typed.Type().String()
		}
		return "var " + typed.Name() + " " + typed.Type().String()
	case *types.Func:
		return "func " + typed.Name() + signatureText(typed.Type().(*types.Signature))
	case *types.Const:
		return "const " + typed.Name() + " " + typed.Type().String()
	case *types.TypeName:
		return "type " + typed.Name()
	case *types.PkgName:
		return "package " + typed.Name()
	case *types.Builtin:
		return "builtin " + typed.Name()
	case *types.Nil:
		return "nil"
	case *types.Label:
		return "label " + typed.Name()
	}
	return "object " + object.Name()
}

// signatureText renders a signature the way Go writes it.
func signatureText(signature *types.Signature) string {
	var out strings.Builder
	out.WriteString("(")
	for i := 0; i < signature.Params().Len(); i++ {
		if i > 0 {
			out.WriteString(", ")
		}
		parameter := signature.Params().At(i)
		text := parameter.Type().String()
		if signature.Variadic() && i == signature.Params().Len()-1 {
			if slice, ok := parameter.Type().(*types.Slice); ok {
				text = "..." + slice.Elem().String()
			}
		}
		out.WriteString(text + " " + parameter.Name())
	}
	out.WriteString(")")
	results := signature.Results()
	switch results.Len() {
	case 0:
	case 1:
		out.WriteString(" " + results.At(0).Type().String())
	default:
		out.WriteString(" (")
		for i := 0; i < results.Len(); i++ {
			if i > 0 {
				out.WriteString(", ")
			}
			out.WriteString(results.At(i).Type().String())
		}
		out.WriteString(")")
	}
	return out.String()
}

// sameSignature reports whether two signatures are the same once the
// receiver is taken off.
func sameSignature(left, right *types.Signature) bool {
	return types.Identical(
		types.NewSignature(nil, left.Params(), left.Results(), left.Variadic()),
		types.NewSignature(nil, right.Params(), right.Results(), right.Variadic()),
	)
}

// covers reports whether the position is inside the identifier.
func covers(ident *ast.Ident, position token.Pos) bool {
	return ident.Pos() <= position && position < ident.End()
}

// samePath compares two paths the way the platform does.
func samePath(left, right string) bool {
	return strings.EqualFold(filepath.Clean(left), filepath.Clean(right))
}

// pathKey is the key a path is stored under.
func pathKey(path string) string {
	return strings.ToLower(filepath.Clean(path))
}

// locationsAnswer renders the answer that names places in files.
func locationsAnswer(sites []site) string {
	var out strings.Builder
	out.WriteString(`{"kind":"locations","locations":[`)
	for i, site := range sites {
		if i > 0 {
			out.WriteString(",")
		}
		out.WriteString(site.json())
	}
	out.WriteString(`]}`)
	return out.String()
}

// json renders the site as the provider reads it.
func (s site) json() string {
	var out strings.Builder
	out.WriteString(`{"path":`)
	out.WriteString(jsonString(s.path))
	out.WriteString(`,"range":{"start":{"line":`)
	out.WriteString(strconv.Itoa(s.startLine))
	out.WriteString(`,"character":`)
	out.WriteString(strconv.Itoa(s.startCharacter))
	out.WriteString(`},"end":{"line":`)
	out.WriteString(strconv.Itoa(s.endLine))
	out.WriteString(`,"character":`)
	out.WriteString(strconv.Itoa(s.endCharacter))
	out.WriteString(`}}}`)
	return out.String()
}

// hoverAnswer renders the answer that carries the text under the cursor.
func hoverAnswer(contents string, span *site) string {
	if span == nil {
		return `{"kind":"hover","hover":null}`
	}
	var out strings.Builder
	out.WriteString(`{"kind":"hover","hover":{"contents":`)
	out.WriteString(jsonString(contents))
	out.WriteString(`,"range":{"start":{"line":`)
	out.WriteString(strconv.Itoa(span.startLine))
	out.WriteString(`,"character":`)
	out.WriteString(strconv.Itoa(span.startCharacter))
	out.WriteString(`},"end":{"line":`)
	out.WriteString(strconv.Itoa(span.endLine))
	out.WriteString(`,"character":`)
	out.WriteString(strconv.Itoa(span.endCharacter))
	out.WriteString(`}}}}`)
	return out.String()
}

// errorAnswer renders the answer that names a failure.
func errorAnswer(message string) string {
	return `{"error":` + jsonString(message) + `}`
}

// jsonString renders a JSON string in ASCII only: every character above the
// ASCII range is escaped.
func jsonString(value string) string {
	var out strings.Builder
	out.WriteByte('"')
	for _, character := range value {
		switch character {
		case '"':
			out.WriteString(`\"`)
		case '\\':
			out.WriteString(`\\`)
		case '\n':
			out.WriteString(`\n`)
		case '\r':
			out.WriteString(`\r`)
		case '\t':
			out.WriteString(`\t`)
		case '\b':
			out.WriteString(`\b`)
		case '\f':
			out.WriteString(`\f`)
		default:
			if character < 0x20 || character > 0x7e {
				if character > 0xffff {
					// A JSON escape carries one UTF-16 code unit, so a
					// character outside the basic plane becomes a pair.
					character -= 0x10000
					out.WriteString(fmt.Sprintf(`\u%04x`, 0xd800+(character>>10)))
					out.WriteString(fmt.Sprintf(`\u%04x`, 0xdc00+(character&0x3ff)))
					continue
				}
				out.WriteString(fmt.Sprintf(`\u%04x`, character))
				continue
			}
			out.WriteRune(character)
		}
	}
	out.WriteByte('"')
	return out.String()
}

// --- the documentSymbols answer ---------------------------------------------------

// symbolAnswer is the answer that names the symbols of a document.
//
// The shape is the one the requirement set fixes for the three front ends: one
// JSON object, every field always present, and a field that does not apply
// carried as "", [] or null. The answer is rendered with the standard
// library's encoder rather than by hand: the shape is nested and wide, and a
// struct says what it holds.
type symbolAnswer struct {
	Kind     string         `json:"kind"`
	Files    []string       `json:"files"`
	Symbols  []symbolEntry  `json:"symbols"`
	Comments []commentEntry `json:"comments"`
}

// symbolEntry is one symbol: the place it sits and what it is.
type symbolEntry struct {
	Path   string       `json:"path"`
	Range  rangeBox     `json:"range"`
	Symbol symbolDetail `json:"symbol"`
}

// symbolDetail is what the compiler says a declaration is.
type symbolDetail struct {
	Kind      string       `json:"kind"`
	Name      string       `json:"name"`
	Type      string       `json:"type"`
	Signature string       `json:"signature"`
	Doc       string       `json:"doc"`
	Scope     string       `json:"scope"`
	Flags     []string     `json:"flags"`
	Receiver  *receiverBox `json:"receiver"`
}

// receiverBox is the receiver a method carries: its type, its name and
// whether the receiver is a pointer.
type receiverBox struct {
	Type    string `json:"type"`
	Name    string `json:"name"`
	Pointer bool   `json:"pointer"`
}

// commentEntry is one comment the compiler saw.
type commentEntry struct {
	Path  string   `json:"path"`
	Range rangeBox `json:"range"`
	Text  string   `json:"text"`
	Code  bool     `json:"code"`
}

// rangeBox is a range the way the seam carries one.
type rangeBox struct {
	Start positionBox `json:"start"`
	End   positionBox `json:"end"`
}

// positionBox is one place in a range.
type positionBox struct {
	Line      int `json:"line"`
	Character int `json:"character"`
}

// documentSymbolsAnswer answers the question about a whole document.
//
// The question is about a file, so the file is the package's: the compiler
// loads the package that holds it, and the answer names that package's files
// and the symbols they hold. The cursor is not read - the line and the
// character are not meaningful for this operation.
//
// The package is the file's own directory: the .go files the build would
// include. The toolchain's list is not asked for the files - a directory
// outside a module has no list - but it is asked for the export data of the
// imports. Either way the answer names every file it covered, and every
// symbol carries the file it really lives in.
func documentSymbolsAnswer(file, workspace, goTool string) (string, error) {
	target, err := resolveFile(file, workspace)
	if err != nil {
		return "", err
	}
	tool := goTool
	if tool == "" {
		tool = "go"
	}
	compiler, err := loadPackage(filepath.Dir(target), target, tool)
	if err != nil {
		return "", err
	}
	encoded, err := json.Marshal(compiler.symbols())
	if err != nil {
		return "", fmt.Errorf("the symbols cannot be rendered: %w", err)
	}
	return string(encoded), nil
}

// symbols answers the symbols of the package and the comments it holds.
//
// The declarations come from the compiler: the kind of a declaration is the
// kind the compiler bound, and the scope comes from the place the declaration
// was written in, because a parameter, a local and a package-level variable
// are three different things to a rule that asks what a name is.
func (c *compiler) symbols() symbolAnswer {
	answer := symbolAnswer{
		Kind:     "symbols",
		Files:    []string{},
		Symbols:  []symbolEntry{},
		Comments: []commentEntry{},
	}
	for _, source := range c.files {
		answer.Files = append(answer.Files, source.path)
	}
	c.addPackage(&answer)
	for _, source := range c.files {
		c.addImports(&answer, source)
		for _, decl := range source.file.Decls {
			c.addDecl(&answer, source, decl)
		}
	}
	for _, source := range c.files {
		for _, group := range source.file.Comments {
			answer.Comments = append(answer.Comments, c.commentEntry(source, group))
		}
	}
	return answer
}

// addPackage adds the package itself: the name it is written with and the
// doc comment the compiler attributes to it.
//
// The package is one declaration, so it is added once - with the name the
// first file gives it, and with the doc go/doc attributes to the package.
func (c *compiler) addPackage(answer *symbolAnswer) {
	var clause *ast.Ident
	for _, source := range c.files {
		if clause == nil && source.file.Name != nil {
			clause = source.file.Name
		}
	}
	if clause == nil {
		return
	}
	answer.Symbols = append(answer.Symbols, c.entry(sourceFile{}, clause, symbolDetail{
		Kind:      "module",
		Name:      clause.Name,
		Type:      "",
		Signature: "",
		Doc:       c.docs.packageDoc,
		Scope:     "module",
		Flags:     []string{},
		Receiver:  nil,
	}))
}

// addImports adds the imports a file declares.
//
// An import is a declaration: the file says it needs a package, and the name
// the file uses for it is the alias, or the last element of the path.
func (c *compiler) addImports(answer *symbolAnswer, source sourceFile) {
	for _, spec := range source.file.Imports {
		path := strings.Trim(spec.Path.Value, "\"`")
		name := path
		if index := strings.LastIndex(path, "/"); index >= 0 {
			name = path[index+1:]
		}
		if spec.Name != nil {
			name = spec.Name.Name
		}
		answer.Symbols = append(answer.Symbols, c.entrySpan(source, spec.Pos(), spec.End(), symbolDetail{
			Kind:      "import",
			Name:      name,
			Type:      path,
			Signature: "",
			Doc:       docText(spec.Doc),
			Scope:     "module",
			Flags:     []string{},
			Receiver:  nil,
		}))
	}
}

// addDecl adds the symbols a declaration holds.
func (c *compiler) addDecl(answer *symbolAnswer, source sourceFile, decl ast.Decl) {
	switch typed := decl.(type) {
	case *ast.FuncDecl:
		c.addFunc(answer, source, typed)
	case *ast.GenDecl:
		c.addGenDecl(answer, source, typed)
	}
}

// addFunc adds a function or a method, and what its signature and its body
// declare.
func (c *compiler) addFunc(answer *symbolAnswer, source sourceFile, decl *ast.FuncDecl) {
	kind := "function"
	scope := "function"
	flags := []string{}
	var receiver *receiverBox
	signature := ""
	if object, ok := c.info.Defs[decl.Name].(*types.Func); ok {
		signature = object.Type().String()
		if declared, ok := object.Type().(*types.Signature); ok && declared.Recv() != nil {
			kind = "method"
			scope = "class"
			flags = append(flags, "method", "receiver")
			receiver = c.receiverBox(declared.Recv())
		}
	}
	flags = append(flags, visibilityFlags(decl.Name.Name)...)
	answer.Symbols = append(answer.Symbols, c.entry(source, decl.Name, symbolDetail{
		Kind:      kind,
		Name:      decl.Name.Name,
		Type:      "",
		Signature: signature,
		Doc:       c.docs.funcs[decl],
		Scope:     scope,
		Flags:     flags,
		Receiver:  receiver,
	}))
	c.addSignature(answer, source, decl.Type)
	c.addLocals(answer, source, decl.Body)
}

// addGenDecl adds the declarations a group holds.
func (c *compiler) addGenDecl(answer *symbolAnswer, source sourceFile, decl *ast.GenDecl) {
	for _, spec := range decl.Specs {
		switch typed := spec.(type) {
		case *ast.TypeSpec:
			c.addType(answer, source, typed)
		case *ast.ValueSpec:
			c.addValue(answer, source, decl, typed)
		}
	}
}

// addType adds a type declaration, and the fields or the methods it holds.
func (c *compiler) addType(answer *symbolAnswer, source sourceFile, spec *ast.TypeSpec) {
	kind := "type"
	typeText := ""
	if object, ok := c.info.Defs[spec.Name].(*types.TypeName); ok {
		typeText = c.typeText(object)
		switch object.Type().Underlying().(type) {
		case *types.Struct:
			kind = "struct"
		case *types.Interface:
			kind = "interface"
		}
	}
	answer.Symbols = append(answer.Symbols, c.entry(source, spec.Name, symbolDetail{
		Kind:      kind,
		Name:      spec.Name.Name,
		Type:      typeText,
		Signature: "",
		Doc:       c.docs.types[spec],
		Scope:     "package",
		Flags:     visibilityFlags(spec.Name.Name),
		Receiver:  nil,
	}))
	switch typed := spec.Type.(type) {
	case *ast.StructType:
		c.addFields(answer, source, typed)
	case *ast.InterfaceType:
		c.addInterfaceMethods(answer, source, typed)
	}
}

// addFields adds the fields a struct holds.
//
// An embedded field has no name of its own: the name it binds is the name of
// the type it names, and it carries the embedded flag.
func (c *compiler) addFields(answer *symbolAnswer, source sourceFile, structure *ast.StructType) {
	if structure.Fields == nil {
		return
	}
	for _, field := range structure.Fields.List {
		if len(field.Names) == 0 {
			ident := embeddedIdent(field.Type)
			if ident == nil {
				continue
			}
			flags := []string{"field", "embedded"}
			flags = append(flags, visibilityFlags(ident.Name)...)
			answer.Symbols = append(answer.Symbols, c.entry(source, ident, symbolDetail{
				Kind:      "field",
				Name:      ident.Name,
				Type:      c.typeText(c.info.Defs[ident]),
				Signature: "",
				Doc:       docText(field.Doc),
				Scope:     "class",
				Flags:     flags,
				Receiver:  nil,
			}))
			continue
		}
		for _, ident := range field.Names {
			flags := []string{"field"}
			flags = append(flags, visibilityFlags(ident.Name)...)
			answer.Symbols = append(answer.Symbols, c.entry(source, ident, symbolDetail{
				Kind:      "field",
				Name:      ident.Name,
				Type:      c.typeText(c.info.Defs[ident]),
				Signature: "",
				Doc:       docText(field.Doc),
				Scope:     "class",
				Flags:     flags,
				Receiver:  nil,
			}))
		}
	}
}

// addInterfaceMethods adds the methods an interface holds.
//
// An interface's method carries the interface as its receiver - that is how
// go/types spells it - so it is a method with a receiver, and its kind says
// that the method belongs to an interface.
func (c *compiler) addInterfaceMethods(answer *symbolAnswer, source sourceFile, interfaceType *ast.InterfaceType) {
	if interfaceType.Methods == nil {
		return
	}
	for _, field := range interfaceType.Methods.List {
		for _, ident := range field.Names {
			flags := []string{"interface-method", "method", "receiver"}
			flags = append(flags, visibilityFlags(ident.Name)...)
			var receiver *receiverBox
			signature := ""
			if object, ok := c.info.Defs[ident].(*types.Func); ok {
				signature = object.Type().String()
				if declared, ok := object.Type().(*types.Signature); ok {
					receiver = c.receiverBox(declared.Recv())
				}
			}
			answer.Symbols = append(answer.Symbols, c.entry(source, ident, symbolDetail{
				Kind:      "interface-method",
				Name:      ident.Name,
				Type:      "",
				Signature: signature,
				Doc:       docText(field.Doc),
				Scope:     "class",
				Flags:     flags,
				Receiver:  receiver,
			}))
		}
	}
}

// addValue adds a constant or a variable declaration.
func (c *compiler) addValue(answer *symbolAnswer, source sourceFile, decl *ast.GenDecl, spec *ast.ValueSpec) {
	kind := "variable"
	flags := []string{}
	if decl.Tok == token.CONST {
		kind = "constant"
		flags = append(flags, "constant")
	}
	for _, ident := range spec.Names {
		flags = append(flags, visibilityFlags(ident.Name)...)
		answer.Symbols = append(answer.Symbols, c.entry(source, ident, symbolDetail{
			Kind:      kind,
			Name:      ident.Name,
			Type:      c.typeText(c.info.Defs[ident]),
			Signature: "",
			Doc:       c.docs.values[decl],
			Scope:     "package",
			Flags:     flags,
			Receiver:  nil,
		}))
	}
}

// addSignature adds what a signature declares: the parameters, the named
// results and the type parameters.
func (c *compiler) addSignature(answer *symbolAnswer, source sourceFile, signature *ast.FuncType) {
	if signature.Params != nil {
		for _, field := range signature.Params.List {
			for _, ident := range field.Names {
				answer.Symbols = append(answer.Symbols, c.entry(source, ident, symbolDetail{
					Kind:      "parameter",
					Name:      ident.Name,
					Type:      c.typeText(c.info.Defs[ident]),
					Signature: "",
					Doc:       "",
					Scope:     "function",
					Flags:     []string{"parameter"},
					Receiver:  nil,
				}))
			}
		}
	}
	if signature.Results != nil {
		for _, field := range signature.Results.List {
			for _, ident := range field.Names {
				answer.Symbols = append(answer.Symbols, c.entry(source, ident, symbolDetail{
					Kind:      "local",
					Name:      ident.Name,
					Type:      c.typeText(c.info.Defs[ident]),
					Signature: "",
					Doc:       "",
					Scope:     "function",
					Flags:     []string{"local"},
					Receiver:  nil,
				}))
			}
		}
	}
	if signature.TypeParams != nil {
		for _, field := range signature.TypeParams.List {
			for _, ident := range field.Names {
				answer.Symbols = append(answer.Symbols, c.entry(source, ident, symbolDetail{
					Kind:      "type",
					Name:      ident.Name,
					Type:      c.typeText(c.info.Defs[ident]),
					Signature: "",
					Doc:       docText(field.Doc),
					Scope:     "function",
					Flags:     []string{},
					Receiver:  nil,
				}))
			}
		}
	}
}

// addLocals adds the names a function body declares.
//
// A local is not a variable of the package: it lives in the block that
// declares it, and a rule that asks what a name is has to be able to tell the
// two apart.
func (c *compiler) addLocals(answer *symbolAnswer, source sourceFile, body *ast.BlockStmt) {
	if body == nil {
		return
	}
	ast.Inspect(body, func(node ast.Node) bool {
		switch typed := node.(type) {
		case *ast.AssignStmt:
			if typed.Tok != token.DEFINE {
				return true
			}
			for _, left := range typed.Lhs {
				if ident, ok := left.(*ast.Ident); ok {
					c.addLocal(answer, source, ident, "local", []string{"local"})
				}
			}
		case *ast.DeclStmt:
			decl, ok := typed.Decl.(*ast.GenDecl)
			if !ok {
				return true
			}
			kind := "local"
			flags := []string{"local"}
			if decl.Tok == token.CONST {
				kind = "constant"
				flags = []string{"constant"}
			}
			for _, spec := range decl.Specs {
				value, ok := spec.(*ast.ValueSpec)
				if !ok {
					continue
				}
				for _, ident := range value.Names {
					c.addLocal(answer, source, ident, kind, flags)
				}
			}
		case *ast.RangeStmt:
			for _, left := range []ast.Expr{typed.Key, typed.Value} {
				if ident, ok := left.(*ast.Ident); ok {
					c.addLocal(answer, source, ident, "local", []string{"local"})
				}
			}
		case *ast.FuncLit:
			// A literal declares its own parameters, in its own scope.
			c.addSignature(answer, source, typed.Type)
		}
		return true
	})
}

// addLocal adds a name a block declares.
func (c *compiler) addLocal(answer *symbolAnswer, source sourceFile, ident *ast.Ident, kind string, flags []string) {
	answer.Symbols = append(answer.Symbols, c.entry(source, ident, symbolDetail{
		Kind:      kind,
		Name:      ident.Name,
		Type:      c.typeText(c.info.Defs[ident]),
		Signature: "",
		Doc:       "",
		Scope:     "block",
		Flags:     flags,
		Receiver:  nil,
	}))
}

// entry builds the entry for a declaration: where its name sits and what the
// compiler says it is.
func (c *compiler) entry(source sourceFile, ident *ast.Ident, detail symbolDetail) symbolEntry {
	return c.entrySpan(source, ident.Pos(), ident.End(), detail)
}

// entrySpan builds the entry for a declaration the syntax gives a range of
// its own: an import's path is a literal, not a name.
func (c *compiler) entrySpan(source sourceFile, start, end token.Pos, detail symbolDetail) symbolEntry {
	from := c.fset.Position(start)
	to := c.fset.Position(end)
	path := from.Filename
	if source.path != "" {
		path = source.path
	}
	return symbolEntry{
		Path: path,
		Range: rangeBox{
			Start: positionBox{Line: from.Line - 1, Character: from.Column - 1},
			End:   positionBox{Line: to.Line - 1, Character: to.Column - 1},
		},
		Symbol: detail,
	}
}

// receiverBox is the receiver a method carries.
func (c *compiler) receiverBox(receiver *types.Var) *receiverBox {
	if receiver == nil {
		return nil
	}
	typeText := c.typeName(receiver.Type())
	pointer := false
	if starred, ok := receiver.Type().(*types.Pointer); ok {
		pointer = true
		typeText = c.typeName(starred.Elem())
	}
	return &receiverBox{Type: typeText, Name: receiver.Name(), Pointer: pointer}
}

// typeName is a type's name as the package spells it, without the package
// qualifier: a reader knows the package already.
func (c *compiler) typeName(typ types.Type) string {
	if c.pkg == nil {
		return types.TypeString(typ, nil)
	}
	return types.TypeString(typ, types.RelativeTo(c.pkg))
}

// typeText is the type of an object, as the compiler spells it.
//
// A type the compiler could not resolve is left empty: the contract allows an
// empty type, and one import that does not resolve must not cost the whole
// answer.
func (c *compiler) typeText(object types.Object) string {
	if object == nil {
		return ""
	}
	typ := object.Type()
	if !resolvedType(typ) {
		return ""
	}
	return c.typeName(typ)
}

// resolvedType reports whether the compiler resolved a type.
//
// A type it could not resolve is the invalid type, wherever it sits: in a
// named type's underlying, in a pointer's element, in a signature's
// parameters. An empty type says that honestly; a spelling of "invalid type"
// would not.
func resolvedType(typ types.Type) bool {
	switch typed := typ.(type) {
	case nil:
		return false
	case *types.Basic:
		return typed.Kind() != types.Invalid
	case *types.Named:
		return resolvedType(typed.Underlying())
	case *types.Pointer:
		return resolvedType(typed.Elem())
	case *types.Slice:
		return resolvedType(typed.Elem())
	case *types.Array:
		return resolvedType(typed.Elem())
	case *types.Map:
		return resolvedType(typed.Key()) && resolvedType(typed.Elem())
	case *types.Chan:
		return resolvedType(typed.Elem())
	case *types.Signature:
		for index := 0; index < typed.Params().Len(); index++ {
			if !resolvedType(typed.Params().At(index).Type()) {
				return false
			}
		}
		for index := 0; index < typed.Results().Len(); index++ {
			if !resolvedType(typed.Results().At(index).Type()) {
				return false
			}
		}
	}
	return true
}

// commentEntry builds the entry for a comment group.
func (c *compiler) commentEntry(source sourceFile, group *ast.CommentGroup) commentEntry {
	start := c.fset.Position(group.Pos())
	end := c.fset.Position(group.End())
	text := commentText(group)
	return commentEntry{
		Path: source.path,
		Range: rangeBox{
			Start: positionBox{Line: start.Line - 1, Character: start.Column - 1},
			End:   positionBox{Line: end.Line - 1, Character: end.Column - 1},
		},
		Text: text,
		Code: carriesCode(text),
	}
}

// embeddedIdent is the identifier an embedded field names: the type it
// embeds.
func embeddedIdent(typ ast.Expr) *ast.Ident {
	switch typed := typ.(type) {
	case *ast.Ident:
		return typed
	case *ast.SelectorExpr:
		return typed.Sel
	}
	return nil
}

// visibilityFlags are the flags a name's visibility carries.
//
// Go spells visibility with the case of the first rune: a name that starts
// with an upper-case letter is exposed outside the package, and a name that
// starts with a lower-case one is not.
func visibilityFlags(name string) []string {
	first, size := utf8.DecodeRuneInString(name)
	if size == 0 {
		return []string{}
	}
	if unicode.IsUpper(first) {
		return []string{"exported"}
	}
	return []string{"private"}
}

// docText is the text of a doc comment, stripped of its markers.
func docText(group *ast.CommentGroup) string {
	return commentText(group)
}

// commentText is a comment group's text: every comment's own text without its
// markers, one comment per line.
func commentText(group *ast.CommentGroup) string {
	if group == nil {
		return ""
	}
	lines := make([]string, 0, len(group.List))
	for _, comment := range group.List {
		lines = append(lines, stripMarkers(comment.Text))
	}
	return strings.TrimSpace(strings.Join(lines, "\n"))
}

// stripMarkers removes a comment's markers from its text.
func stripMarkers(text string) string {
	switch {
	case strings.HasPrefix(text, "//"):
		return strings.TrimPrefix(text, "//")
	case strings.HasPrefix(text, "/*"):
		return strings.TrimSuffix(strings.TrimSpace(strings.TrimPrefix(text, "/*")), "*/")
	}
	return text
}

// carriesCode reports whether a comment's text is a program of Go.
//
// The text is put in the two places a Go program can hold it: the body of a
// function, and the body of a file. The comment carries code when one of the
// two parses AND the parsed body holds a statement that is not a bare name,
// not a bare literal and not a marker: a word alone is a word, not a
// program, a marker is a name a tree leaves behind and not a program, and a
// comment that mixes prose and code is prose.
func carriesCode(text string) bool {
	if strings.TrimSpace(text) == "" {
		return false
	}
	fset := token.NewFileSet()
	if file, err := parser.ParseFile(fset, "", "package p\n"+text+"\n", parser.ParseComments); err == nil {
		if len(file.Decls) > 0 {
			return true
		}
	}
	file, err := parser.ParseFile(fset, "", "package p\nfunc _() {\n"+text+"\n}\n", parser.ParseComments)
	if err != nil {
		return false
	}
	for _, decl := range file.Decls {
		function, ok := decl.(*ast.FuncDecl)
		if !ok || function.Body == nil {
			continue
		}
		for _, stmt := range function.Body.List {
			if stmtHoldsCode(stmt) {
				return true
			}
		}
	}
	return false
}

// stmtHoldsCode reports whether a statement is more than a bare name or a
// bare literal.
//
// A label over a bare name is a MARKER, not code: Go's grammar reads
// "TODO: fix" as a labeled statement whose body names something and does
// nothing with it, so a comment that carries only a marker is prose. A label
// over anything else, a call or an assignment, still holds code.
func stmtHoldsCode(stmt ast.Stmt) bool {
	switch statement := stmt.(type) {
	case *ast.ExprStmt:
		switch statement.X.(type) {
		case *ast.Ident, *ast.BasicLit:
			return false
		}
		return true
	case *ast.LabeledStmt:
		return labeledHoldsCode(statement)
	}
	return true
}

// labeledHoldsCode reports whether a labeled statement does more than label a
// name over a bare name.
//
// The label binds nothing and the body names something without using it, so
// the statement as a whole is a marker: "TODO: fix" and "type: ignore" are
// markers in a Go tree. A body that calls or assigns does something, and that
// is code.
func labeledHoldsCode(statement *ast.LabeledStmt) bool {
	expression, ok := statement.Stmt.(*ast.ExprStmt)
	if !ok {
		return true
	}
	_, bare := expression.X.(*ast.Ident)
	return !bare
}
