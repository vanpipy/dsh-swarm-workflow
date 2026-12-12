"""The compiler-backed answer for a Python file.

The interpreter's own front end is the compiler here.  ``ast`` gives the tree
and its positions; ``symtable`` gives the scopes the compiler itself resolved.
No answer is bound by a text search: every binding is read off the tree the
compiler built, so a name that a text search would bind to the wrong place --
a shadowed builtin, an alias, a binding in an enclosing scope -- is bound the
way the compiler binds it.  The line's text is read for one thing only: the
exact column of a name the tree does not place -- the name after ``def`` or
``class``, and the name an ``as`` binds.

One JSON request on stdin, one JSON answer on stdout::

    request  {"operation": "goToDefinition", "filePath": "demo.py",
              "position": {"line": 9, "character": 11}}
    answer   {"kind": "locations", "locations": [...]}

The request's position is zero-based, the convention the seam speaks.  Every
position in the answer is zero-based too, for the same reason.

The answer never guesses.  A file the compiler cannot parse, a name that is
bound nowhere, a compiler that is not here: each is reported as what it is.
"""

from __future__ import annotations

import ast
import builtins
import importlib.util
import io
import json
import os
import re
import sys
import tokenize

#: A comprehension is its own scope up to Python 3.11 and is inlined into the
#: enclosing scope from Python 3.12 on (PEP 709).  The rule follows the
#: interpreter this module runs under, because the interpreter is the compiler
#: whose answer is being reported.
COMPREHENSION_HAS_SCOPE = sys.version_info < (3, 12)

#: The kinds of place a name can stand at.
KIND_DEF = "def"
KIND_CLASS = "class"
KIND_PARAM = "param"
KIND_ASSIGN = "assign"
KIND_IMPORT = "import"
KIND_USE = "use"
KIND_ATTRIBUTE = "attr"
KIND_EXCEPT = "except"

#: The questions this analyzer answers.  A question that is not one of these is
#: refused before a file is read.
OPERATIONS = ("goToDefinition", "findReferences", "goToImplementation", "hover", "documentSymbols")

#: The kinds a symbol carries in the answer.  The contract fixes this set for
#: the three front ends, so a symbol's kind is one of these or none of them.
#: The kinds Python has no use for -- an interface method, an enum, a struct --
#: are left out: a language reports the kinds it has.
SYMBOL_FUNCTION = "function"
SYMBOL_METHOD = "method"
SYMBOL_CLASS = "class"
SYMBOL_FIELD = "field"
SYMBOL_CONSTANT = "constant"
SYMBOL_VARIABLE = "variable"
SYMBOL_LOCAL = "local"
SYMBOL_PARAMETER = "parameter"
SYMBOL_IMPORT = "import"
SYMBOL_MODULE = "module"

#: The flags a symbol carries.  The names are the same in the three languages,
#: so the tool reads one flag vocabulary.
FLAG_EXPORTED = "exported"
FLAG_PRIVATE = "private"
FLAG_CONSTANT = "constant"
FLAG_METHOD = "method"
FLAG_RECEIVER = "receiver"
FLAG_LOCAL = "local"
FLAG_PARAMETER = "parameter"
FLAG_FIELD = "field"

#: The flags that mirror a kind, so a reader can filter on the flags alone.
MIRRORED_FLAGS = {
    "local": (FLAG_LOCAL,),
    "parameter": (FLAG_PARAMETER,),
    "field": (FLAG_FIELD,),
    "method": (FLAG_METHOD,),
    "constant": (FLAG_CONSTANT,),
}

#: The scopes a symbol can stand in: the scope that HOLDS the binding.
SCOPE_MODULE = "module"
SCOPE_CLASS = "class"
SCOPE_FUNCTION = "function"
SCOPE_BLOCK = "block"

#: The constant form: the tool's own predicate, spelled in the front end's
#: own language.
#:
#: The tool judges a module-scope name by `isConstantForm` in
#: tools/code-style/semantic.mjs: one leading underscore marks a name as
#: internal and comes off before the name is judged, and what is left must be
#: the tool's `isUpperSnakeCase` -- an upper-case name.  The front end cannot
#: ask the tool, so the rule is spelled here; the two must agree on every
#: name, because the bound kind is part of the answer.
CONSTANT_FORM = re.compile(r"^[A-Z][A-Z0-9_]*$")


def is_constant_form(name):
    """Whether a name is in the constant form, the tool's rule exactly.

    One leading underscore marks a name as internal and comes off before the
    name is judged; what is left must be the tool's own `isUpperSnakeCase`.
    """
    significant = name[1:] if name.startswith("_") else name
    return CONSTANT_FORM.match(significant) is not None

#: The directories a workspace walk does not enter: the ones that hold
#: vendored, generated or cached code, none of which is the workspace's own.
WORKSPACE_IGNORED = frozenset({
    ".git", ".hg", ".svn", ".venv", "venv", "node_modules", "__pycache__",
    ".mypy_cache", ".pytest_cache", ".ruff_cache", ".tox", "build", "dist",
    "site-packages", "vendor",
})

#: How many files a workspace walk reads at most.  A workspace larger than this
#: is answered from the files the walk reached.
WORKSPACE_FILE_LIMIT = 400

#: The files that mark a directory as the root of a project: the metadata that
#: says which project a file belongs to.
PROJECT_MARKERS = (".git", "pyproject.toml", "setup.py", "setup.cfg", "tox.ini")

#: How many hops a chain of re-exports is followed.  A package re-exports the
#: names of the modules it holds; a chain is a few packages deep at most.
MAX_REEXPORT_HOPS = 8


class Refusal(Exception):
    """A question the compiler cannot answer, and the reason why.

    The front end raises it where the language leaves a name undecidable; the
    answer carries the operation that was asked and the reason it was refused.
    """


class Site:
    """One named place in a file: a definition, a binding, or a use."""

    __slots__ = ("name", "kind", "line", "col", "end_line", "end_col", "node", "detail")

    def __init__(self, name, kind, line, col, end_line, end_col, node=None, detail=None):
        self.name = name
        self.kind = kind
        self.line = line
        self.col = col
        self.end_line = end_line
        self.end_col = end_col
        self.node = node
        self.detail = detail

    def as_range(self):
        """The site as the seam's range: zero-based lines and characters."""
        return {
            "start": {"line": self.line - 1, "character": self.col},
            "end": {"line": self.end_line - 1, "character": self.end_col},
        }


class Scope:
    """One lexical scope: the module, a function, a class, or a lambda."""

    __slots__ = ("kind", "name", "node", "parent", "children", "bindings", "lineno")

    def __init__(self, kind, name, node, parent, lineno):
        self.kind = kind
        self.name = name
        self.node = node
        self.parent = parent
        self.children = []
        self.bindings = {}
        self.lineno = lineno

    def bind(self, site):
        """Record a binding of a name in this scope."""
        self.bindings.setdefault(site.name, []).append(site)


class Source:
    """The file's text, with the conversions the tree's positions need.

    The tree counts a line's columns in bytes and the seam counts them in
    UTF-16 code units, so every position that leaves this module is converted.
    """

    def __init__(self, text, path):
        self.text = text
        self.path = path
        self.lines = text.split("\n")

    def line_text(self, lineno):
        """The text of a one-based line."""
        if 1 <= lineno <= len(self.lines):
            return self.lines[lineno - 1]
        return ""

    def utf16_col(self, lineno, byte_col):
        """A byte offset in a line, as a UTF-16 character offset."""
        prefix = self.line_text(lineno).encode("utf-8")[:byte_col].decode("utf-8", "ignore")
        return len(prefix.encode("utf-16-le")) // 2

    def utf16_len(self, text):
        """The length of a string in UTF-16 code units."""
        return len(text.encode("utf-16-le")) // 2


def all_args(args):
    """Every parameter of an argument list, in the order the signature reads."""
    found = list(getattr(args, "posonlyargs", []))
    found.extend(args.args)
    if args.vararg is not None:
        found.append(args.vararg)
    found.extend(args.kwonlyargs)
    if args.kwarg is not None:
        found.append(args.kwarg)
    return found


class Analyzer:
    """The tree, the scopes it opens, and the names that stand in them."""

    def __init__(self, text, path, workspace_root=""):
        self.source = Source(text, path)
        self.workspace_root = os.path.abspath(workspace_root) if isinstance(workspace_root, str) and workspace_root else ""
        self.tree = ast.parse(text, path)
        self.module = Scope("module", "top", self.tree, None, 0)
        self.scopes = [self.module]
        self.occurrences = []
        self.scope_by_node = {}
        self._index = None
        self._walk_body(self.tree.body, self.module)
        self.symtables = self._pair_symtables()

    # --- the walk ----------------------------------------------------------------

    def _walk_body(self, body, scope):
        """Walk a block of statements in one scope."""
        for statement in body:
            self._walk(statement, scope)

    def _walk(self, node, scope):
        """Visit one node in one scope, opening a scope where the tree opens one."""
        if isinstance(node, ast.Name):
            self._name(node, scope)
            return
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            self._function(node, scope)
            return
        if isinstance(node, ast.ClassDef):
            self._class(node, scope)
            return
        if isinstance(node, ast.Lambda):
            self._lambda(node, scope)
            return
        if isinstance(node, ast.Attribute):
            self._attribute(node, scope)
            self._walk(node.value, scope)
            return
        if isinstance(node, (ast.Import, ast.ImportFrom)):
            self._import(node, scope)
            return
        if isinstance(node, ast.arg):
            self._parameter(node, scope)
            return
        if isinstance(node, ast.ExceptHandler):
            self._except(node, scope)
            return
        if isinstance(node, ast.Assign):
            for target in node.targets:
                self._bind_target(target, scope)
            self._walk(node.value, scope)
            return
        if isinstance(node, ast.AnnAssign):
            self._bind_target(node.target, scope)
            if node.value is not None:
                self._walk(node.value, scope)
            if node.annotation is not None:
                self._walk(node.annotation, scope)
            return
        if isinstance(node, ast.AugAssign):
            self._bind_target(node.target, scope)
            self._walk(node.value, scope)
            return
        if isinstance(node, (ast.For, ast.AsyncFor)):
            self._bind_target(node.target, scope)
            self._walk(node.iter, scope)
            for child in node.body:
                self._walk(child, scope)
            for child in node.orelse:
                self._walk(child, scope)
            return
        if isinstance(node, (ast.With, ast.AsyncWith)):
            for item in node.items:
                self._walk(item.context_expr, scope)
                if item.optional_vars is not None:
                    self._bind_target(item.optional_vars, scope)
            for child in node.body:
                self._walk(child, scope)
            return
        if isinstance(node, (ast.ListComp, ast.SetComp, ast.DictComp, ast.GeneratorExp)):
            self._comprehension(node, scope)
            return
        for child in ast.iter_child_nodes(node):
            self._walk(child, scope)

    def _function(self, node, scope):
        """A function: its name binds in the enclosing scope, its body opens one."""
        site = self._keyword_site(node, node.name, KIND_DEF)
        scope.bind(site)
        self.occurrences.append((site, scope))
        inner = Scope("function", node.name, node, scope, node.lineno)
        self.scopes.append(inner)
        scope.children.append(inner)
        self.scope_by_node[id(node)] = inner
        for decorator in node.decorator_list:
            self._walk(decorator, scope)
        for default in node.args.defaults:
            self._walk(default, scope)
        for default in node.args.kw_defaults:
            if default is not None:
                self._walk(default, scope)
        for argument in all_args(node.args):
            if argument.annotation is not None:
                self._walk(argument.annotation, scope)
        for argument in all_args(node.args):
            self._parameter(argument, inner)
        for statement in node.body:
            self._walk(statement, inner)

    def _class(self, node, scope):
        """A class: its name binds in the enclosing scope, its body opens one."""
        site = self._keyword_site(node, node.name, KIND_CLASS)
        scope.bind(site)
        self.occurrences.append((site, scope))
        inner = Scope("class", node.name, node, scope, node.lineno)
        self.scopes.append(inner)
        scope.children.append(inner)
        self.scope_by_node[id(node)] = inner
        for decorator in node.decorator_list:
            self._walk(decorator, scope)
        for base in node.bases:
            self._walk(base, scope)
        for keyword in node.keywords:
            self._walk(keyword.value, scope)
        for statement in node.body:
            self._walk(statement, inner)

    def _lambda(self, node, scope):
        """A lambda: its parameters bind in a scope of its own."""
        inner = Scope("function", "lambda", node, scope, node.lineno)
        self.scopes.append(inner)
        scope.children.append(inner)
        for argument in all_args(node.args):
            self._parameter(argument, inner)
        self._walk(node.body, inner)

    def _comprehension(self, node, scope):
        """A comprehension: its target binds in its own scope, or in the enclosing one."""
        inner = scope
        if COMPREHENSION_HAS_SCOPE:
            inner = Scope("function", "genexpr" if isinstance(node, ast.GeneratorExp) else "listcomp",
                          node, scope, node.lineno)
            self.scopes.append(inner)
            scope.children.append(inner)
        generators = node.generators
        self._walk(generators[0].iter, scope)
        for index, generator in enumerate(generators):
            if index > 0:
                self._walk(generator.iter, inner)
            self._bind_target(generator.target, inner)
            for condition in generator.ifs:
                self._walk(condition, inner)
        if isinstance(node, ast.DictComp):
            self._walk(node.key, inner)
            self._walk(node.value, inner)
        else:
            self._walk(node.elt, inner)

    def _name(self, node, scope):
        """A name: a use where it is read, a binding where it is written."""
        site = self._site(node, node.id, KIND_USE)
        if isinstance(node.ctx, ast.Load):
            self.occurrences.append((site, scope))
            return
        site.kind = KIND_ASSIGN
        scope.bind(site)
        self.occurrences.append((site, scope))

    def _attribute(self, node, scope):
        """An attribute: the name after the dot is read on the object."""
        end_byte = node.end_col_offset
        start_byte = end_byte - len(node.attr.encode("utf-8"))
        line = node.end_lineno
        site = Site(node.attr, KIND_ATTRIBUTE, line, self.source.utf16_col(line, start_byte), line,
                    self.source.utf16_col(line, end_byte), node)
        self.occurrences.append((site, scope))

    def _parameter(self, node, scope):
        """A parameter: the name binds in the scope the signature opens."""
        site = self._site(node, node.arg, KIND_PARAM)
        scope.bind(site)
        self.occurrences.append((site, scope))

    def _except(self, node, scope):
        """An except handler: the caught name binds in the enclosing scope."""
        if isinstance(node.name, str):
            site = self._site(node, node.name, KIND_EXCEPT)
            scope.bind(site)
            self.occurrences.append((site, scope))
        for child in node.body:
            self._walk(child, scope)

    def _bind_target(self, node, scope):
        """A target: a name binds, an attribute sets a field, a tuple unpacks."""
        if isinstance(node, ast.Name):
            self._name(node, scope)
            return
        if isinstance(node, (ast.Tuple, ast.List)):
            for element in node.elts:
                self._bind_target(element, scope)
            return
        if isinstance(node, ast.Starred):
            self._bind_target(node.value, scope)
            return
        if isinstance(node, ast.Attribute):
            self._attribute(node, scope)
            self._walk(node.value, scope)
            return
        for child in ast.iter_child_nodes(node):
            self._walk(child, scope)

    def _import(self, node, scope):
        """An import: the bound name is the one the statement names."""
        for alias in node.names:
            if alias.name == "*":
                continue
            if alias.asname:
                bound = alias.asname
                module = alias.name
            elif isinstance(node, ast.ImportFrom):
                bound = alias.name
                module = f"{node.module}.{alias.name}" if node.module else alias.name
            else:
                bound = alias.name.split(".")[0]
                module = bound
            site = self._import_site(node, alias, bound, module)
            scope.bind(site)
            self.occurrences.append((site, scope))

    # --- positions ---------------------------------------------------------------

    def _site(self, node, name, kind):
        """A site for a name the tree places at a node."""
        line = node.lineno
        col = self.source.utf16_col(line, node.col_offset)
        end_line = getattr(node, "end_lineno", None) or line
        end_byte = getattr(node, "end_col_offset", None)
        if end_byte is None:
            end_byte = node.col_offset + len(name.encode("utf-8"))
        return Site(name, kind, line, col, end_line, self.source.utf16_col(end_line, end_byte), node)

    def _keyword_site(self, node, name, kind):
        """A site for a name that follows a keyword: the name token itself."""
        text = self.source.line_text(node.lineno)
        pattern = r"((?:async\s+)?(?:def|class)\s+)" + re.escape(name)
        match = re.search(pattern, text)
        if match is None:
            return self._site(node, name, kind)
        byte_start = len(text[: match.end(1)].encode("utf-8"))
        col = self.source.utf16_col(node.lineno, byte_start)
        return Site(name, kind, node.lineno, col, node.lineno, col + self.source.utf16_len(name), node)

    def _import_site(self, node, alias, bound, module):
        """A site for the name an import binds, and the module it names.

        The alias carries its own place in the source: a statement may open a
        list of names over several lines, and the name the cursor is on is the
        one the alias writes on its own line.
        """
        line = getattr(alias, "lineno", None) or node.lineno
        col = self.source.utf16_col(line, alias.col_offset)
        end_byte = getattr(alias, "end_col_offset", None)
        if end_byte is None:
            end_byte = alias.col_offset + len(bound.encode("utf-8"))
        end_col = self.source.utf16_col(line, end_byte)
        return Site(bound, KIND_IMPORT, line, col, line, end_col, alias, module)

    # --- the compiler's scopes ----------------------------------------------------

    def _pair_symtables(self):
        """Pair every scope this module opened with the compiler's own table.

        The compiler's tables are keyed by the block they open and the line
        they open at, which is the line the tree reports for the same block.
        A scope the compiler did not open -- or one this module opened and the
        compiler did not -- is left unpaired, and the answer falls back to the
        tree alone.
        """
        try:
            import symtable
        except ImportError:
            return {}
        try:
            top = symtable.symtable(self.source.text, self.source.path, "exec")
        except (SyntaxError, ValueError):
            return {}
        tables = []
        stack = [top]
        while stack:
            table = stack.pop(0)
            tables.append(table)
            stack.extend(table.get_children())
        buckets = {}
        for table in tables:
            buckets.setdefault((table.get_type(), table.get_lineno()), []).append(table)
        paired = {}
        for scope in self.scopes:
            bucket = buckets.get((scope.kind, scope.lineno))
            if bucket:
                paired[id(scope)] = bucket.pop(0)
        return paired

    def _symbol(self, scope, name):
        """The compiler's own symbol for a name in a scope, when it has one."""
        table = self.symtables.get(id(scope))
        if table is None:
            return None
        for symbol in table.get_symbols():
            if symbol.get_name() == name:
                return symbol
        return None

    def _binding_scope(self, name, scope):
        """The scope that binds a name as seen from a scope.

        The compiler decides this, not this module: the symbol it recorded says
        whether the name is local to the scope, free in it, or global in it.
        A name the compiler does not know is a builtin or an unbound name.
        """
        symbol = self._symbol(scope, name)
        if symbol is None:
            return None
        if symbol.is_local():
            return scope
        if symbol.is_free():
            for outer in self._enclosing_functions(scope):
                outer_symbol = self._symbol(outer, name)
                if outer_symbol is not None and outer_symbol.is_local():
                    return outer
            return None
        return self.module

    def _enclosing_functions(self, scope):
        """The scopes around a scope, with the class scopes left out.

        A name a function reads is not looked up in a class scope: the class
        body is not part of the chain a nested function searches.
        """
        found = []
        current = scope.parent
        while current is not None:
            if current.kind != "class":
                found.append(current)
            current = current.parent
        return found

    # --- the answer ---------------------------------------------------------------

    def occurrence_at(self, line, character):
        """The name under a cursor, when one stands there."""
        best = None
        for site, scope in self.occurrences:
            if site.line != line:
                continue
            if site.col <= character < site.end_col:
                if best is None or (site.end_col - site.col) < (best[0].end_col - best[0].col):
                    best = (site, scope)
        return best

    def resolve(self, site, scope):
        """The scope and the binding site of the name at a place."""
        if site.kind == KIND_ATTRIBUTE:
            return self._resolve_attribute(site, scope)
        binding_scope = self._binding_scope(site.name, scope)
        if binding_scope is None:
            return None, None
        sites = binding_scope.bindings.get(site.name)
        if not sites:
            return binding_scope, None
        return binding_scope, sites[0]

    def _resolve_attribute(self, site, scope):
        """Where an attribute access reaches, when the tree says which class it reaches.

        The compiler's symbol table binds names, not attributes: `shape.area` is
        not a name the scope knows.  What the tree does know is the class the
        base names -- directly, or through an annotation the compiler resolved
        -- and the class's own body is where the attribute is defined.
        """
        class_scope = self._attribute_scope(site.node, scope)
        if class_scope is None:
            return None, None
        sites = class_scope.bindings.get(site.name)
        if not sites:
            return class_scope, None
        return class_scope, sites[0]

    def _attribute_scope(self, node, scope):
        """The class an attribute access names, when the tree names one."""
        if node is None or not isinstance(node.value, ast.Name):
            return None
        found = self._occurrence_of_node(node.value)
        if found is None:
            return None
        base_site, base_scope = found
        binding_scope, binding = self.resolve(base_site, base_scope)
        owner = self._class_scope_of(binding)
        if owner is not None:
            return owner
        if binding is None or binding.kind != KIND_PARAM:
            return None
        annotation = getattr(binding.node, "annotation", None)
        if not isinstance(annotation, ast.Name):
            return None
        annotation_found = self._occurrence_of_node(annotation)
        if annotation_found is None:
            return None
        annotation_site, annotation_scope = annotation_found
        _, annotation_binding = self.resolve(annotation_site, annotation_scope)
        return self._class_scope_of(annotation_binding)

    def _class_scope_of(self, binding):
        """The scope a class opens, when the binding is that class."""
        if binding is None or binding.kind != KIND_CLASS:
            return None
        return self.scope_by_node.get(id(binding.node))

    def _occurrence_of_node(self, node):
        """The occurrence recorded for a node, when the walk recorded one."""
        for site, scope in self.occurrences:
            if site.node is node:
                return site, scope
        return None

    def locations(self, sites):
        """A list of sites as the seam's locations."""
        answer = []
        for site in sites:
            answer.append({"path": self.source.path, "range": site.as_range()})
        return answer

    def definition_of(self, site, scope):
        """Where the name at a place is defined.

        A name that came from another module is defined there: the import
        statement that brought the name in is not the definition, it is the
        road to it.
        """
        _, binding = self.resolve(site, scope)
        if binding is None:
            across = self._attribute_definition(site)
            if across:
                return across
            return []
        if binding.kind == KIND_IMPORT:
            across = self._across_module_definition(site, binding)
            if across:
                return across
        return self.locations([binding])

    def references_of(self, site, scope):
        """Every place the name at a place is used, its declaration included.

        The walk follows the imports: a name this module defines is used in
        the modules that import it, and those uses are references of it.
        """
        _, binding = self.resolve(site, scope)
        found = []
        for other, other_scope in self.occurrences:
            if other.name != site.name:
                continue
            other_scope_of, other_binding = self.resolve(other, other_scope)
            if binding is None:
                if other_binding is None:
                    found.append(other)
            elif other_binding is binding:
                found.append(other)
        answer = self.locations(found)
        answer.extend(self._across_module_references(site))
        return answer

    def implementation_of(self, site, scope):
        """What implements the name at a place."""
        _, binding = self.resolve(site, scope)
        if binding is None:
            return []
        if binding.kind == KIND_IMPORT:
            module = self._module_of(binding)
            found = self._module_location(module)
            if found:
                return found
            return self.locations([binding])
        if binding.kind == KIND_CLASS:
            class_scope = self.scope_by_node.get(id(binding.node))
            found = [binding]
            if class_scope is not None:
                for sites in class_scope.bindings.values():
                    for candidate in sites:
                        if candidate.kind == KIND_DEF:
                            found.append(candidate)
            return self.locations(found)
        return self.locations([binding])

    def _module_of(self, binding):
        """The module an import names, when it names one."""
        if binding.kind != KIND_IMPORT or not binding.detail:
            return None
        return binding.detail

    def _module_location(self, module):
        """Where a module's own file stands, when the import system finds it.

        The directory the analysed file stands in is searched first, the way
        the interpreter searches the directory of the script it runs, so that a
        module next to the file is found by the name the file imports.
        """
        if not module or "." in module:
            return []
        directory = os.path.dirname(self.source.path)
        added = directory and directory not in sys.path
        if added:
            sys.path.insert(0, directory)
        try:
            spec = importlib.util.find_spec(module)
        except (ImportError, ValueError, AttributeError, TypeError):
            return []
        finally:
            if added:
                sys.path.remove(directory)
        if spec is None or not spec.origin or spec.origin in ("built-in", "frozen", "namespace"):
            return []
        return [{"path": spec.origin, "range": {"start": {"line": 0, "character": 0},
                                               "end": {"line": 0, "character": 0}}}]

    # --- the workspace ------------------------------------------------------------------

    def _module_name(self):
        """The name this file's module is known by.

        The name is the one Python gives the file, not the path the request
        came in on.  A file that stands in a package is named by the path
        under the directory that holds the topmost package it belongs to: with
        `src/pkg/__init__.py` a package, `src/pkg/core.py` is `pkg.core` and
        `src/pkg/__init__.py` is `pkg`, whatever the root of the request was.
        A file that stands in no package is named by itself: `tests/test_use.py`
        is `test_use`.
        """
        return self._module_name_of(self.source.path)

    @staticmethod
    def _module_name_of(path):
        """The name Python knows a file by, from the packages it stands in."""
        absolute = os.path.abspath(path)
        parts = []
        directory = os.path.dirname(absolute)
        while os.path.isfile(os.path.join(directory, "__init__.py")):
            parts.append(os.path.basename(directory))
            parent = os.path.dirname(directory)
            if parent == directory:
                break
            directory = parent
        base = os.path.basename(absolute)
        if base == "__init__.py":
            return ".".join(reversed(parts))
        if not base.endswith(".py"):
            return None
        name = base[: -len(".py")]
        if parts:
            return ".".join(list(reversed(parts)) + [name])
        return name

    def _module_package(self):
        """The package this file stands in, when it stands in one."""
        name = self._module_name()
        if name is None:
            return None
        if os.path.basename(os.path.abspath(self.source.path)) == "__init__.py":
            return name
        parts = name.split(".")
        return ".".join(parts[:-1]) if len(parts) > 1 else ""

    def _module_file(self, module, level=0, base_package=None):
        """The file a module name stands in, when the workspace holds one.

        The name is looked for by the name Python gives it: the index holds
        every module of the workspace under its own name, so a package that
        sits under `src` is found whatever the root of the request was.  A
        relative import names the package it stands in, so it is read against
        that package first; after the index, the name is looked for as a path
        under the roots, the way the interpreter looks for a module next to
        the script it runs.
        """
        if base_package is None:
            base_package = self._module_package()
        name = self._qualified_module(module, level, base_package)
        if not name:
            return None
        index = self._module_index()
        if name in index:
            return index[name]
        parts = [part for part in name.split(".") if part]
        if not parts:
            return None
        relative = os.path.join(*parts)
        roots = list(self._search_roots())
        roots.append(os.path.dirname(os.path.abspath(self.source.path)))
        for root in roots:
            for candidate in (os.path.join(root, relative + ".py"),
                              os.path.join(root, relative, "__init__.py")):
                if os.path.isfile(candidate):
                    return os.path.abspath(candidate)
        return None

    @staticmethod
    def _qualified_module(module, level, base_package):
        """The name of a module, a relative import read against its package."""
        if level <= 0:
            return module or None
        parts = base_package.split(".") if base_package else []
        for _ in range(level - 1):
            if not parts:
                return None
            parts = parts[:-1]
        tail = [part for part in module.split(".") if part]
        joined = ".".join(parts + tail)
        return joined or None

    def _import_target(self, site):
        """What an import site names: the module it names and the name it binds.

        The alias of `from os import path` names the module `os.path` and binds
        the name `path`; the alias of `import a.b` names the module `a.b` and
        binds the name `a`.  The statement the alias stands in is read off the
        tree, because the alias itself does not carry the module.
        """
        alias = site.node
        for node in ast.walk(self.tree):
            names = getattr(node, "names", None)
            if names is None:
                continue
            for candidate in names:
                if candidate is not alias:
                    continue
                if isinstance(node, ast.ImportFrom):
                    module = "." * node.level + (node.module or "")
                    return {"module": module, "name": candidate.name,
                            "level": node.level, "from_import": True}
                return {"module": candidate.name, "name": candidate.name.split(".")[0],
                        "level": 0, "from_import": False}
        return None

    def _definition_in(self, path, name):
        """Where a name is defined in another module, through a re-export.

        A package's `__init__.py` re-exports the names of the modules it
        holds: the binding there is an import, and the definition is one hop
        further on.  The chain is followed until a module defines the name.
        """
        current = os.path.abspath(path)
        seen = set()
        hops = 0
        while hops <= MAX_REEXPORT_HOPS:
            other = self._analyzer_at(current)
            if other is None:
                return None
            binding = other._module_binding(name)
            if binding is None:
                return None
            if binding.kind != KIND_IMPORT:
                return {"path": current, "range": binding.as_range()}
            target = other._import_target(binding)
            if target is None:
                return None
            package = other._module_package()
            module = self._qualified_module(target["module"], target["level"], package)
            nxt = self._module_file(module, 0, package)
            if nxt is None or nxt in seen:
                return None
            seen.add(nxt)
            current = nxt
            hops += 1
        return None

    def _analyzer_at(self, path):
        """The analyzer of another file, when that file can be read."""
        try:
            text = read_source(path)
            return Analyzer(text, path)
        except (OSError, SyntaxError, LookupError, UnicodeDecodeError):
            return None

    def _module_binding(self, name):
        """The binding a name has in the module this file stands in."""
        for site in self.module.bindings.get(name, []):
            return site
        return None

    def _import_binding(self, name):
        """The import that binds a name in the module this file stands in."""
        for site in self.module.bindings.get(name, []):
            if site.kind == KIND_IMPORT:
                return site
        return None

    def _imports_of(self, name):
        """The imports in this module that bring a name in."""
        found = []
        for site, _ in self.occurrences:
            if site.kind != KIND_IMPORT:
                continue
            target = self._import_target(site)
            if target is None or not target["from_import"] or target["name"] != name:
                continue
            found.append((site, target))
        return found

    def _module_imports(self):
        """The plain imports in this module: `import pkg.module`."""
        found = []
        for site, _ in self.occurrences:
            if site.kind != KIND_IMPORT:
                continue
            target = self._import_target(site)
            if target is None or target["from_import"]:
                continue
            found.append((site, target))
        return found

    def _uses_name(self, bound):
        """The places a bound name is used in this module."""
        return [use for use, _ in self.occurrences
                if use.kind == KIND_USE and use.name == bound]

    def _attribute_uses(self, bound, name):
        """The places an attribute of a bound module is read: `module.name`."""
        found = []
        for use, _ in self.occurrences:
            if use.kind != KIND_ATTRIBUTE or use.name != name:
                continue
            base = getattr(use.node, "value", None)
            if not isinstance(base, ast.Name) or base.id != bound:
                continue
            found.append(use)
        return found

    def _across_module_definition(self, site, binding):
        """The definition of an imported name, in the module it came from.

        A name an import statement writes is defined in the module the
        statement names: the symbol a `from` import brings in, or the file a
        plain import names.  A plain import binds the package, so the name a
        use site reads is the attribute it reads -- that is the r24 road.
        """
        target = self._import_target(binding)
        if target is None:
            raise Refusal("the compiler cannot read this import statement")
        name = target["name"]
        if not target["from_import"]:
            # `import pkg.module` binds the package; the name asked for is the
            # attribute the use site reads.
            if site.kind != KIND_ATTRIBUTE:
                return self._imported_module_location(target)
            name = site.name
        path = self._module_file(target["module"], target["level"])
        if path is None:
            raise Refusal(f"the module `{target['module']}` is not in the workspace")
        found = self._definition_in(path, name)
        if found is None:
            raise Refusal(f"the module `{target['module']}` does not define `{name}`")
        return [found]

    def _imported_module_location(self, target):
        """The file a plain import names, as a location."""
        path = self._module_file(target["module"], target["level"])
        if path is not None:
            return [{"path": os.path.abspath(path),
                     "range": {"start": {"line": 0, "character": 0},
                               "end": {"line": 0, "character": 0}}}]
        found = self._module_location(target["module"])
        if found:
            return found
        raise Refusal(f"the module `{target['module']}` is not in the workspace")

    def _attribute_definition(self, site):
        """The definition an attribute reads, in the module it was imported from.

        The tree spells an attribute as a chain: `pkg.core` is the name `pkg`
        with the attribute `core`.  The chain is walked back to its root, and
        the import that brought the root in says which module the chain names.
        """
        if site.kind != KIND_ATTRIBUTE:
            return None
        root, parts = self._module_chain(site)
        if root is None:
            return None
        binding = self._import_binding(root)
        if binding is None:
            return None
        target = self._import_target(binding)
        if target is None:
            raise Refusal(f"the compiler cannot read the import of `{root}`")
        module = self._chain_module(target, root, parts)
        path = self._module_file(module, target["level"])
        if path is None:
            raise Refusal(f"the module `{module}` is not in the workspace")
        found = self._definition_in(path, site.name)
        if found is None:
            raise Refusal(f"the module `{module}` does not define `{site.name}`")
        return [found]

    def _module_chain(self, site):
        """The root name an attribute is read off, and the chain below the site."""
        parts = []
        current = getattr(site.node, "value", None)
        while isinstance(current, ast.Attribute):
            parts.append(current.attr)
            current = current.value
        if not isinstance(current, ast.Name):
            return None, []
        parts.reverse()
        return current.id, parts

    def _chain_module(self, target, root, parts):
        """The module a chain of names names, given the import of its root."""
        chain = [root] + parts
        name = ".".join(part for part in chain if part)
        if target["from_import"]:
            # `from pkg import mod` binds `mod`: the chain names something
            # inside the module `pkg.mod`.
            prefix = target["module"]
            return prefix + "." + name if prefix else name
        # `import pkg.mod` binds `pkg`: the chain itself names the module.
        return name

    def _workspace_files(self, root):
        """The Python files of a root, in a bounded walk."""
        found = []
        if not root:
            return found
        for base, directories, names in os.walk(root):
            directories[:] = [name for name in directories
                              if name not in WORKSPACE_IGNORED and not name.startswith(".")]
            for name in sorted(names):
                if not name.endswith(".py"):
                    continue
                found.append(os.path.join(base, name))
                if len(found) >= WORKSPACE_FILE_LIMIT:
                    return found
        return found

    def _search_roots(self):
        """The roots the workspace is searched in.

        The root the request named is one of them.  The project the file
        belongs to is another: a project's tests live beside its `src`
        directory and not inside it, so a search that stopped at the root of
        the request would never find the use sites of a name that a package
        under `src` re-exports.
        """
        roots = []
        for root in (self.workspace_root, self._project_root(), self._layout_root()):
            if not root:
                continue
            absolute = os.path.abspath(root)
            if absolute not in roots:
                roots.append(absolute)
        return roots

    def _project_root(self):
        """The project the analysed file belongs to, when it belongs to one.

        A project is the directory that holds the metadata that says so: a
        `pyproject.toml`, a `setup.py`, or the repository itself.  The search
        walks up from the file and stops at the first directory that holds one.
        """
        directory = os.path.dirname(os.path.abspath(self.source.path))
        while True:
            for marker in PROJECT_MARKERS:
                if os.path.exists(os.path.join(directory, marker)):
                    return directory
            parent = os.path.dirname(directory)
            if parent == directory:
                return None
            directory = parent

    def _layout_root(self):
        """The root of the project a `src` layout belongs to.

        A project that keeps its package under `src` keeps its tests beside
        that directory, so the directory above `src` is the root of the
        project.  The search walks up from the root of the request and from
        the analysed file, and stops at the first `src` it meets.
        """
        starts = []
        if self.workspace_root:
            starts.append(os.path.abspath(self.workspace_root))
        starts.append(os.path.dirname(os.path.abspath(self.source.path)))
        for start in starts:
            directory = start
            while True:
                if os.path.basename(directory).lower() == "src":
                    return os.path.dirname(directory)
                parent = os.path.dirname(directory)
                if parent == directory:
                    break
                directory = parent
        return None

    def _module_index(self):
        """Every module of the workspace, under the name Python knows it by."""
        if self._index is not None:
            return self._index
        index = {}
        for root in self._search_roots():
            for path in self._workspace_files(root):
                name = self._module_name_of(path)
                if name is None:
                    continue
                index.setdefault(name, path)
        self._index = index
        return index

    def _across_module_references(self, site):
        """The use sites of this module's name, in the modules that use it.

        The chain of re-exports comes first: a package that re-exports a name
        is a link in the chain, and a module that imports the name from any
        link of the chain uses the definition itself.
        """
        module = self._module_name()
        if module is None or site.kind not in (KIND_ASSIGN, KIND_DEF, KIND_CLASS):
            return []
        modules = self._workspace_modules(site.name)
        chain = {module}
        changed = True
        while changed:
            changed = False
            for name, other in modules.items():
                if name in chain:
                    continue
                if self._reexports(other, site.name, chain):
                    chain.add(name)
                    changed = True
        found = []
        for name, other in modules.items():
            found.extend(self._uses_of(other, site.name, chain))
        return found

    def _workspace_modules(self, needle):
        """The modules of the workspace, by the name Python knows them by."""
        found = {}
        for root in self._search_roots():
            for path in self._workspace_files(root):
                if os.path.abspath(path) == os.path.abspath(self.source.path):
                    continue
                try:
                    text = read_source(path)
                except (OSError, SyntaxError, LookupError, UnicodeDecodeError):
                    continue
                if needle not in text:
                    continue
                name = self._module_name_of(path)
                if name is None or name in found:
                    continue
                try:
                    found[name] = Analyzer(text, path)
                except SyntaxError:
                    continue
        return found

    def _reexports(self, other, name, chain):
        """Whether a module re-exports a name it imports from the chain."""
        for import_site, target in other._imports_of(name):
            if import_site.name != name:
                continue
            source = self._qualified_module(target["module"], target["level"],
                                            other._module_package())
            if source not in chain:
                continue
            if other._uses_name(import_site.name):
                continue
            return True
        return False

    def _uses_of(self, other, name, chain):
        """The places a module uses a name it imports from the chain."""
        found = []
        for import_site, target in other._imports_of(name):
            source = self._qualified_module(target["module"], target["level"],
                                            other._module_package())
            if source not in chain:
                continue
            for use in other._uses_name(import_site.name):
                found.append({"path": os.path.abspath(other.source.path),
                              "range": use.as_range()})
            found.append({"path": os.path.abspath(other.source.path),
                          "range": import_site.as_range()})
        for import_site, target in other._module_imports():
            source = self._qualified_module(target["module"], target["level"],
                                            other._module_package())
            if source not in chain:
                continue
            for use in other._attribute_uses(import_site.name, name):
                found.append({"path": os.path.abspath(other.source.path),
                              "range": use.as_range()})
        return found

    def hover_of(self, site, scope):
        """What the compiler says about the name at a place."""
        binding_scope, binding = self.resolve(site, scope)
        if binding is None:
            if hasattr(builtins, site.name):
                return self._builtin_hover(site)
            return None
        contents = self._describe(binding, binding_scope)
        if contents is None:
            return None
        return {"contents": contents, "range": site.as_range()}

    def _builtin_hover(self, site):
        """What can be said about a name the compiler did not bind: a builtin."""
        member = getattr(builtins, site.name, None)
        if member is None:
            return None
        doc = getattr(member, "__doc__", None) or ""
        first = doc.strip().split("\n")[0] if doc.strip() else ""
        contents = f"builtin {site.name}" + (f" — {first}" if first else "")
        return {"contents": contents, "range": site.as_range()}

    def _describe(self, binding, binding_scope):
        """A line about a binding: its kind, its signature, and its docstring."""
        node = binding.node
        if binding.kind == KIND_DEF and isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            signature = f"def {node.name}({self._signature(node)})"
            if binding_scope is not None and binding_scope.kind == "class":
                signature = f"{signature}\nmethod of {binding_scope.name}"
            return self._with_doc(signature, node)
        if binding.kind == KIND_CLASS and isinstance(node, ast.ClassDef):
            bases = ", ".join(self._expression(base) for base in node.bases)
            signature = f"class {node.name}" + (f"({bases})" if bases else "")
            return self._with_doc(signature, node)
        if binding.kind == KIND_PARAM:
            annotation = self._annotation(node)
            return f"parameter {binding.name}" + (f": {annotation}" if annotation else "")
        if binding.kind == KIND_IMPORT:
            return f"import {binding.detail}" if binding.detail else f"import {binding.name}"
        if binding.kind == KIND_EXCEPT:
            return f"except {binding.name}"
        return self._value_of(binding)

    def _value_of(self, binding):
        """What a name is bound to, when the binding says so in the tree."""
        node = binding.node
        value = None
        if isinstance(node, ast.Assign) and node.targets:
            value = node.targets[0].value
        elif isinstance(node, ast.AnnAssign):
            value = node.value
        if isinstance(value, ast.Constant):
            return f"{binding.name} = {value.value!r}"
        return f"variable {binding.name}"

    def _with_doc(self, signature, node):
        """A signature and the docstring under it."""
        doc = ast.get_docstring(node)
        if not doc:
            return signature
        return f"{signature}\n{doc.strip()}"

    def _signature(self, node):
        """A function's parameters, as the tree spells them."""
        parts = self._parameter_parts(node)
        returns = self._annotation(node)
        if returns:
            parts.append(f"-> {returns}")
        return ", ".join(parts)

    def _parameter_parts(self, node):
        """A function's parameters, one by one, as the tree spells them."""
        parts = []
        arguments = all_args(node.args)
        for index, argument in enumerate(arguments):
            text = argument.arg
            if argument.annotation is not None:
                text = f"{text}: {self._expression(argument.annotation)}"
            if argument is node.args.vararg:
                text = f"*{text}"
            elif argument is node.args.kwarg:
                text = f"**{text}"
            parts.append(text)
        return parts

    def _annotation(self, node):
        """The annotation of a function or a parameter, as the tree spells it."""
        annotation = getattr(node, "annotation", None)
        if annotation is None:
            return ""
        return self._expression(annotation)

    def _expression(self, node):
        """A short, readable form of an expression the tree holds."""
        try:
            return ast.unparse(node)
        except Exception:
            return "<expression>"

    # --- the document's symbols ------------------------------------------------------

    def document_symbols(self):
        """The symbols the compiler bound in the file, and the comments it saw.

        One question answers a whole file.  The symbols are the names that stand
        in the scopes the compiler opened, read off the scope tree this module
        built: a name bound in the module is a module-level name, a name bound
        in a class body is a field or a method, a name bound in a function is a
        local or a parameter.  The comments are the ones the compiler's own
        lexer saw -- a docstring is a string, not a comment, so the compiler
        never gives one to the lexer as a comment.
        """
        values = self._assigned_values()
        imports = self._imports()
        symbols = [self._module_symbol()]
        for scope in self.scopes:
            for sites in scope.bindings.values():
                for site in sites:
                    symbols.append(self._symbol_of(site, scope, values, imports))
        symbols.sort(key=_symbol_position)
        return {
            "kind": "symbols",
            "files": [self._absolute_path()],
            "symbols": symbols,
            "comments": self._comments(),
        }

    def _absolute_path(self):
        """The path of the file, as an absolute path."""
        return os.path.abspath(self.source.path)

    def _module_symbol(self):
        """The module itself: the name it is written with, and its docstring.

        The module is one declaration, and the docstring the compiler attributes
        to it is the module's own -- the first statement of the file, when that
        statement is a string.
        """
        name = os.path.splitext(os.path.basename(self.source.path))[0]
        lines = self.source.lines
        end_line = max(len(lines) - 1, 0)
        end_column = self.source.utf16_len(lines[end_line]) if lines else 0
        return {
            "path": self._absolute_path(),
            "range": {
                "start": {"line": 0, "character": 0},
                "end": {"line": end_line, "character": end_column},
            },
            "symbol": {
                "kind": SYMBOL_MODULE,
                "name": name,
                "type": "",
                "signature": "",
                "doc": ast.get_docstring(self.tree) or "",
                "scope": SCOPE_MODULE,
                "flags": [],
                "receiver": None,
            },
        }

    def _assigned_values(self):
        """The value and the annotation each name is bound by, by the name's place.

        A binding site holds the name the tree binds, not the statement that
        binds it, so the statements are read off the tree here: the name of an
        assignment is the same tree node the site holds.
        """
        found = {}
        for node in ast.walk(self.tree):
            if isinstance(node, ast.Assign):
                for target in node.targets:
                    self._record_target(target, node.value, None, found)
            elif isinstance(node, ast.AnnAssign):
                self._record_target(node.target, node.value, node.annotation, found)
        return found

    def _record_target(self, target, value, annotation, found):
        """Record what a target binds, for every name the target holds."""
        if isinstance(target, ast.Name):
            found[id(target)] = (value, annotation)
            return
        if isinstance(target, (ast.Tuple, ast.List)):
            for element in target.elts:
                self._record_target(element, value, annotation, found)
            return
        if isinstance(target, ast.Starred):
            self._record_target(target.value, value, annotation, found)

    def _imports(self):
        """What every import names, by the alias's place in the tree.

        An alias does not name the module on its own: the alias of
        `from os import path` names the module `os.path`, and the alias of
        `import a.b` names the module `a.b` while it binds the name `a`.  The
        imports are read off the tree here, so the answer can name the module
        the way the compiler does, and spell the import the way Python writes
        it.
        """
        found = {}
        for node in ast.walk(self.tree):
            if isinstance(node, ast.Import):
                for alias in node.names:
                    spelled = f"import {alias.name}"
                    if alias.asname:
                        spelled += f" as {alias.asname}"
                    found[id(alias)] = (alias.name, spelled)
            elif isinstance(node, ast.ImportFrom):
                module = "." * node.level
                if node.module:
                    module += node.module
                for alias in node.names:
                    if alias.name == "*":
                        continue
                    spelled = f"from {module} import {alias.name}"
                    if alias.asname:
                        spelled += f" as {alias.asname}"
                    found[id(alias)] = (f"{module}.{alias.name}", spelled)
        return found

    def _symbol_of(self, site, scope, values, imports):
        """One symbol: what the compiler bound, and where it stands."""
        kind = self._symbol_kind(site, scope)
        return {
            "path": self._absolute_path(),
            "range": self._symbol_range(site),
            "symbol": {
                "kind": kind,
                "name": site.name,
                "type": self._symbol_type(site, values, imports),
                "signature": self._symbol_signature(site, imports),
                "doc": self._symbol_doc(site),
                "scope": self._scope_name(scope, site),
                "flags": self._symbol_flags(site, scope, kind),
                "receiver": self._symbol_receiver(site, scope, kind),
            },
        }

    def _symbol_range(self, site):
        """The range of the declaration the name stands for.

        A function's range covers its head -- the name and the parameters it
        binds -- so a reader that asks which parameters belong to it can read
        the answer off the positions.  Every other declaration's range is the
        name the compiler bound.
        """
        node = site.node
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            arguments = all_args(node.args)
            if arguments:
                last = arguments[-1]
                line = last.lineno
                column = self.source.utf16_col(line, last.col_offset)
                return {
                    "start": {"line": site.line - 1, "character": site.col},
                    "end": {"line": line - 1, "character": column + self.source.utf16_len(last.arg)},
                }
        return site.as_range()

    def _symbol_kind(self, site, scope):
        """The kind the compiler bound, under the names the contract fixes.

        A name the module holds is a constant when it is written in the
        constant form and a variable otherwise.  The form decides, not the
        value the name is bound to: the tool's naming clause judges a
        module-scope name by that same form, so `LIMIT = compute()` is a
        constant and `x = 5` is a variable.
        """
        if site.kind == KIND_DEF:
            return SYMBOL_METHOD if scope.kind == "class" else SYMBOL_FUNCTION
        if site.kind == KIND_CLASS:
            return SYMBOL_CLASS
        if site.kind == KIND_PARAM:
            return SYMBOL_PARAMETER
        if site.kind == KIND_IMPORT:
            return SYMBOL_IMPORT
        if scope.kind == "module":
            return SYMBOL_CONSTANT if is_constant_form(site.name) else SYMBOL_VARIABLE
        if scope.kind == "class":
            return SYMBOL_FIELD
        return SYMBOL_LOCAL

    def _symbol_type(self, site, values, imports):
        """The type the compiler shows for the name, or "" when it shows none."""
        node = site.node
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            # a function's type is the type it returns
            return self._return_annotation(node)
        if isinstance(node, ast.arg):
            return self._annotation(node)
        if site.kind == KIND_IMPORT:
            # an import binds a name to the module it names
            module, _ = imports.get(id(node), ("", ""))
            return module or site.detail or ""
        if isinstance(node, ast.Name):
            _, annotation = values.get(id(node), (None, None))
            if annotation is not None:
                return self._expression(annotation)
        return ""

    def _symbol_signature(self, site, imports):
        """The signature as the compiler spells it, or "" when the name has none."""
        node = site.node
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            return self._function_signature(node)
        if isinstance(node, ast.ClassDef):
            bases = ", ".join(self._expression(base) for base in node.bases)
            return f"class {node.name}" + (f"({bases})" if bases else "")
        if site.kind == KIND_IMPORT:
            _, spelled = imports.get(id(node), ("", ""))
            if spelled:
                return spelled
            return f"import {site.detail}" if site.detail else f"import {site.name}"
        return ""

    def _function_signature(self, node):
        """A function's signature, as the compiler spells it.

        The parameters come first and the return comes last, the way Python
        writes them: `def f(x: int) -> str`.
        """
        keyword = "async def" if isinstance(node, ast.AsyncFunctionDef) else "def"
        parts = self._parameter_parts(node)
        signature = f"{keyword} {node.name}({', '.join(parts)})"
        returns = self._return_annotation(node)
        if returns:
            signature += f" -> {returns}"
        return signature

    def _return_annotation(self, node):
        """The return a function declares, as the tree spells it."""
        returns = getattr(node, "returns", None)
        if returns is None:
            return ""
        return self._expression(returns)

    def _symbol_doc(self, site):
        """The docstring the compiler attributes to the declaration, or ""."""
        node = site.node
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            return ast.get_docstring(node) or ""
        return ""

    def _scope_name(self, scope, site):
        """The scope that holds the binding, under the names the contract fixes.

        A name the module holds is a module-level name, and a name a class body
        holds is a field or a method.  A parameter is held by the signature of
        the function it belongs to, and a local by the block of the body it is
        written in -- the two the other front ends spell the same way.
        """
        if scope.kind == "module":
            return SCOPE_MODULE
        if scope.kind == "class":
            return SCOPE_CLASS
        if site.kind == KIND_PARAM:
            return SCOPE_FUNCTION
        return SCOPE_BLOCK

    def _symbol_flags(self, site, scope, kind):
        """The flags the compiler's own facts spell.

        A name the language exposes outside its unit is exported and a name it
        hides is private; only a name that belongs to a unit -- a module or a
        class -- is exposed at all.  The rest of the flags mirror the kind, so
        a reader can filter on the flags alone.
        """
        flags = list(MIRRORED_FLAGS.get(kind, ()))
        if kind == SYMBOL_METHOD:
            flags.append(FLAG_RECEIVER)
        if scope.kind in ("module", "class"):
            if site.name.startswith("_"):
                flags.append(FLAG_PRIVATE)
            else:
                flags.append(FLAG_EXPORTED)
        return flags

    def _symbol_receiver(self, site, scope, kind):
        """The receiver a method names, or None when the declaration is not a method."""
        if kind != SYMBOL_METHOD:
            return None
        name = ""
        arguments = all_args(site.node.args)
        if arguments:
            name = arguments[0].arg
        return {"type": scope.name, "name": name, "pointer": False}

    # --- the comments ---------------------------------------------------------------

    def _comments(self):
        """Every comment the compiler's lexer saw, and whether it carries code."""
        path = self._absolute_path()
        comments = []
        for token in tokenize.generate_tokens(io.StringIO(self.source.text).readline):
            if token.type != tokenize.COMMENT:
                continue
            row, column = token.start
            end_row, end_column = token.end
            text = self._comment_text(token.string)
            comments.append({
                "path": path,
                "range": {
                    "start": {"line": row - 1, "character": self._column(row, column)},
                    "end": {"line": end_row - 1, "character": self._column(end_row, end_column)},
                },
                "text": text,
                "code": self._comment_carries_code(text),
            })
        return comments

    def _comment_text(self, raw):
        """A comment's text, without its markers."""
        return raw.strip().lstrip("#").strip()

    def _column(self, lineno, character):
        """A column the tokenizer counts in characters, as the seam counts it."""
        return self.source.utf16_len(self.source.line_text(lineno)[:character])

    def _comment_carries_code(self, text):
        """Whether the comment's text is a program of this language.

        The text is put into the program positions the language has -- a file's
        body, a class's body, a function's body -- and parsed there.  It carries
        code when one of those parses succeeds and the parsed body holds a
        statement that is not a bare name, not a bare literal and not a bare
        annotation: a word alone is a word, not a program, and a statement that
        only declares a name is a declaration, not a program.  The positions are
        tried one after another, because a statement is a program where the
        language allows it -- a `return` is a statement in a function's body and
        not in a file's.
        """
        if not text:
            return False
        for program in self._comment_programs(text):
            try:
                tree = ast.parse(program)
            except SyntaxError:
                continue
            if self._holds_code(tree):
                return True
        return False

    def _comment_programs(self, text):
        """The programs the comment's text can be, one for each body position."""
        indented = "    " + text.replace("\n", "\n    ")
        return (text, "class _:\n" + indented, "def _():\n" + indented)

    def _holds_code(self, tree):
        """Whether the parsed program holds a statement that is more than a word.

        A statement that annotates a name without assigning a value is a
        declaration, not a program: `TODO: fix` and `type: ignore` parse as
        annotations, and a comment that only declares a name is not
        commented-out code.  An annotation that carries a value is a program
        like any other -- `x: int = 5` assigns a value.
        """
        for statement in self._parsed_body(tree):
            if self._is_declaration(statement):
                continue
            if not isinstance(statement, ast.Expr):
                return True
            if not isinstance(statement.value, (ast.Name, ast.Constant)):
                return True
        return False

    def _is_declaration(self, statement):
        """Whether the statement only annotates a name, without a value."""
        return isinstance(statement, ast.AnnAssign) and statement.value is None

    def _parsed_body(self, tree):
        """The statements the parsed comment holds."""
        body = tree.body
        if body and isinstance(body[0], (ast.ClassDef, ast.FunctionDef, ast.AsyncFunctionDef)):
            return body[0].body
        return body


def _symbol_position(symbol):
    """Where a symbol stands, so the symbols can be read in source order."""
    start = symbol["range"]["start"]
    return (start["line"], start["character"])


def read_source(path):
    """Read a Python file the way the compiler reads it.

    A source file may carry a byte-order mark and may declare its encoding in
    a coding cookie; the tokenizer's own rules decide both, so the file is read
    as bytes and decoded with the encoding the compiler would use.  A file
    written by an editor that saves a BOM is ordinary Python, and reading it as
    plain UTF-8 would turn it into a parse error.
    """
    with open(path, "rb") as handle:
        raw = handle.read()
    encoding, _ = tokenize.detect_encoding(io.BytesIO(raw).readline)
    return raw.decode(encoding)


def answer(request):
    """The answer to one request."""
    operation = request.get("operation")
    if operation not in OPERATIONS:
        return {"error": f"unknown operation: {operation}"}
    path = request.get("filePath")
    position = request.get("position") or {}
    line = int(position.get("line", 0)) + 1
    character = int(position.get("character", 0))
    try:
        text = read_source(path)
    except OSError as error:
        return {"error": f"the file could not be read: {error.strerror or error}"}
    except (SyntaxError, LookupError, UnicodeDecodeError) as error:
        return {"error": f"the compiler cannot read this file: {error}"}
    try:
        analyzer = Analyzer(text, path, request.get("workspaceRoot") or "")
    except SyntaxError as error:
        return {"error": f"the compiler cannot parse this file: {error.msg} (line {error.lineno})"}
    if operation == "documentSymbols":
        # the whole file is the unit of this question, so the position in the
        # request says nothing about it
        return analyzer.document_symbols()
    found = analyzer.occurrence_at(line, character)
    if found is None:
        if operation == "hover":
            return {"kind": "hover", "hover": None}
        return {"kind": "locations", "locations": []}
    site, scope = found
    if operation == "goToDefinition":
        try:
            return {"kind": "locations", "locations": analyzer.definition_of(site, scope)}
        except Refusal as refusal:
            return {"error": f"{operation}: {refusal}"}
    if operation == "findReferences":
        return {"kind": "locations", "locations": analyzer.references_of(site, scope)}
    if operation == "goToImplementation":
        return {"kind": "locations", "locations": analyzer.implementation_of(site, scope)}
    return {"kind": "hover", "hover": analyzer.hover_of(site, scope)}


def main():
    """Read one request, write one answer."""
    raw = sys.stdin.read()
    try:
        request = json.loads(raw) if raw.strip() else {}
    except json.JSONDecodeError as error:
        sys.stdout.write(json.dumps({"error": f"the request is not JSON: {error.msg}"}))
        return
    try:
        result = answer(request)
    except Exception as error:  # a crash must still answer, in words
        result = {"error": f"{type(error).__name__}: {error}"}
    # the answer is written as bytes in ASCII: the escapes inside the JSON are
    # read back by the caller, and the console's own encoding cannot mangle them
    sys.stdout.buffer.write(json.dumps(result).encode("ascii"))


if __name__ == "__main__":
    main()
