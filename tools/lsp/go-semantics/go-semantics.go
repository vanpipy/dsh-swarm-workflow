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
		return "", fmt.Errorf("the cursor at line %d character %d is not on an identifier", line, character)
	}
	object := compiler.objectAt(ident, selector)

	switch operation {
	case "goToDefinition", "definition":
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
	Error           *listError
}

// listError is the error `go list -e` reports for a package it cannot load.
type listError struct {
	Err string
}

// listPackages asks the toolchain about the packages in a directory.
func listPackages(dir, goTool string) ([]listedPackage, error) {
	command := exec.Command(goTool, "list", "-e", "-json", "-export", "-deps", ".")
	command.Dir = dir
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
	fset  *token.FileSet
	info  *types.Info
	files []*ast.File
	owned map[string]bool
}

// loadCompiler type-checks the package that holds the target file.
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
	lookup := func(path string) (io.ReadCloser, error) {
		for _, candidate := range packages {
			if candidate.ImportPath != path {
				continue
			}
			if candidate.Export == "" {
				return nil, fmt.Errorf("the package %s has no export data", path)
			}
			return os.Open(candidate.Export)
		}
		return nil, fmt.Errorf("the package %s is not in the export list", path)
	}

	var files []*ast.File
	owned := map[string]bool{}
	for _, name := range listed.GoFiles {
		path := filepath.Join(listed.Dir, name)
		parsed, err := parser.ParseFile(fset, path, nil, parser.ParseComments)
		if err != nil {
			return nil, fmt.Errorf("the file %s cannot be parsed: %w", path, err)
		}
		files = append(files, parsed)
		owned[pathKey(path)] = true
	}

	info := &types.Info{
		Defs:       map[*ast.Ident]types.Object{},
		Uses:       map[*ast.Ident]types.Object{},
		Selections: map[*ast.SelectorExpr]*types.Selection{},
	}
	var problems []string
	config := types.Config{
		Importer: importer.ForCompiler(fset, "gc", lookup),
		Error:    func(err error) { problems = append(problems, err.Error()) },
	}
	if _, err := config.Check(listed.ImportPath, fset, files, info); err != nil && len(problems) == 0 {
		problems = append(problems, err.Error())
	}
	if len(problems) > 0 {
		return nil, fmt.Errorf("the package %s does not type-check: %s", listed.ImportPath, strings.Join(problems, "; "))
	}

	return &compiler{fset: fset, info: info, files: files, owned: owned}, nil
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
	for _, file := range c.files {
		ast.Inspect(file, func(node ast.Node) bool {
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
