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

    def __init__(self, text, path):
        self.source = Source(text, path)
        self.tree = ast.parse(text, path)
        self.module = Scope("module", "top", self.tree, None, 0)
        self.scopes = [self.module]
        self.occurrences = []
        self.scope_by_node = {}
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
        """A site for the name an import binds, and the module it names."""
        text = self.source.line_text(node.lineno)
        byte_start = alias.col_offset
        if alias.asname:
            match = re.search(r"\bas\s+" + re.escape(alias.asname), text)
            if match is not None:
                byte_start = len(text[: match.start()].encode("utf-8"))
        col = self.source.utf16_col(node.lineno, byte_start)
        return Site(bound, KIND_IMPORT, node.lineno, col, node.lineno, col + self.source.utf16_len(bound),
                    alias, module)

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
        """Where the name at a place is defined."""
        _, binding = self.resolve(site, scope)
        if binding is None:
            return []
        return self.locations([binding])

    def references_of(self, site, scope):
        """Every place the name at a place is used, its declaration included."""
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
        return self.locations(found)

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
        kind = self._symbol_kind(site, scope, values)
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

    def _symbol_kind(self, site, scope, values):
        """The kind the compiler bound, under the names the contract fixes."""
        if site.kind == KIND_DEF:
            return SYMBOL_METHOD if scope.kind == "class" else SYMBOL_FUNCTION
        if site.kind == KIND_CLASS:
            return SYMBOL_CLASS
        if site.kind == KIND_PARAM:
            return SYMBOL_PARAMETER
        if site.kind == KIND_IMPORT:
            return SYMBOL_IMPORT
        if scope.kind == "module":
            value, _ = values.get(id(site.node), (None, None))
            return SYMBOL_CONSTANT if isinstance(value, ast.Constant) else SYMBOL_VARIABLE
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
        analyzer = Analyzer(text, path)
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
        return {"kind": "locations", "locations": analyzer.definition_of(site, scope)}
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
