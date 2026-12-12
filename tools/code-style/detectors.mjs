/**
 * The style detectors: one per language, each returning the findings it can
 * support from the file's text alone.
 *
 * Every finding names the corpus rule it answers to
 * (`<language>#<section>#<ordinal>`), so a report can point at the rule
 * without a second lookup.  A detector decides the one clause its rule
 * carries and no other: the clauses the corpus leaves open are listed by
 * `rules.mjs` and reported as not measured, never guessed at here.
 *
 * The detectors read text.  A rule that needs a parse tree is not decided by
 * this tool, so nothing here parses a program: every rule below is a
 * question about the shape of a line.
 */

const SNAKE_CASE = /^[a-z_][a-z0-9_]*$/
const CAMEL_CASE = /^[a-z][a-zA-Z0-9]*$/
const PASCAL_CASE = /^[A-Z][A-Za-z0-9]*$/
const UPPER_SNAKE_CASE = /^[A-Z][A-Z0-9_]*$/
const DUNDER = /^__[A-Za-z0-9_]+__$/

/**
 * Whether a name is snake_case.
 * @param {string} name - the name.
 * @returns {boolean} true when the name is snake_case.
 */
export function isSnakeCase(name) {
  return SNAKE_CASE.test(name)
}

/**
 * Whether a name is camelCase.
 * @param {string} name - the name.
 * @returns {boolean} true when the name is camelCase.
 */
export function isCamelCase(name) {
  return CAMEL_CASE.test(name)
}

/**
 * Whether a name is PascalCase.
 * @param {string} name - the name.
 * @returns {boolean} true when the name is PascalCase.
 */
export function isPascalCase(name) {
  return PASCAL_CASE.test(name)
}

/**
 * Whether a name is UPPER_SNAKE_CASE.
 * @param {string} name - the name.
 * @returns {boolean} true when the name is UPPER_SNAKE_CASE.
 */
export function isUpperSnakeCase(name) {
  return UPPER_SNAKE_CASE.test(name)
}

/** A name that starts with two underscores and is not a dunder. */
function isMangled(name) {
  return name.startsWith('__') && !DUNDER.test(name)
}

/** A line that carries no code of its own. */
function isCommentLine(line) {
  const trimmed = line.trim()
  return (
    trimmed === '' ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('/*') ||
    trimmed.startsWith('*') ||
    trimmed.startsWith('#')
  )
}

/**
 * The comment that sits immediately above `index`: the `//` line, the
 * slash-star block, or null.  `kind` is `doc` only for a doc block.
 */
function commentAbove(lines, index) {
  if (index <= 0) return null
  const line = lines[index - 1]
  const trimmed = line.trim()
  if (trimmed.startsWith('//')) {
    return { kind: 'line', text: trimmed.slice(2).trim() }
  }
  if (!trimmed.endsWith('*/')) return null
  let start = index - 1
  while (start >= 0 && !lines[start].includes('/*')) start -= 1
  if (start < 0) return null
  const parts = []
  for (let i = start; i <= index - 1; i += 1) {
    const raw = lines[i]
    if (i === start) parts.push(raw.slice(raw.indexOf('/*') + 2))
    else if (i === index - 1) parts.push(raw.slice(0, raw.lastIndexOf('*/')))
    else parts.push(raw)
  }
  return {
    kind: lines[start].trim().startsWith('/**') ? 'doc' : 'block',
    text: parts.join('\n'),
  }
}

/** The first word of a comment's text, with the decoration taken off. */
function firstWord(text) {
  const cleaned = text
    .replace(/^\s*\/\*+/, '')
    .replace(/\*+\/\s*$/, '')
    .split('\n')
    .map((part) => part.replace(/^\s*\*+\s?/, '').trim())
    .filter((part) => part !== '')
    .join(' ')
  const match = /^[A-Za-z_][A-Za-z0-9_]*/.exec(cleaned.trim())
  return match ? match[0] : ''
}

/* ------------------------------------------------------------------ python */

/** The first line of a module that carries a statement. */
function firstStatementIndex(lines) {
  for (let i = 0; i < lines.length; i += 1) {
    const trimmed = lines[i].trim()
    if (trimmed === '' || trimmed.startsWith('#')) continue
    return i
  }
  return -1
}

/** A line that opens a string literal. */
function startsWithString(text) {
  return /^[A-Za-z]*["']/.test(text.trim())
}

/** Whether the body of the definition at `index` opens with a docstring. */
function hasPythonDocstring(lines, index) {
  const line = lines[index]
  const trimmed = line.trim()
  if (!/:\s*(#.*)?$/.test(trimmed)) {
    const colon = line.lastIndexOf(':')
    const rest = colon === -1 ? '' : line.slice(colon + 1).trim()
    if (rest !== '') return startsWithString(rest)
  }
  const indent = line.length - line.trimStart().length
  for (let i = index + 1; i < lines.length; i += 1) {
    const candidate = lines[i]
    const text = candidate.trim()
    if (text === '' || text.startsWith('#')) continue
    if (candidate.length - candidate.trimStart().length <= indent) return false
    return startsWithString(text)
  }
  return false
}

function pythonModuleFindings(lines) {
  const module = firstStatementIndex(lines)
  if (module === -1 || startsWithString(lines[module])) return []
  return [
    {
      ruleId: 'python#15#3',
      line: module + 1,
      column: 1,
      message: 'the module carries no docstring',
    },
  ]
}

function pythonDefinitionFindings(lines) {
  const findings = []
  lines.forEach((line, index) => {
    const def = /^(\s*)(?:async\s+)?def\s+([A-Za-z_][A-Za-z0-9_]*)/.exec(line)
    if (!def) return
    const name = def[2]
    const column = line.indexOf(name, line.indexOf('def')) + 1
    if (!SNAKE_CASE.test(name)) {
      findings.push({
        ruleId: 'python#15#1',
        line: index + 1,
        column,
        message: `function '${name}' is not snake_case`,
      })
    }
    if (isMangled(name)) {
      findings.push({
        ruleId: 'python#15#2',
        line: index + 1,
        column,
        message: `function '${name}' starts with two underscores — name mangling`,
      })
    }
    if (def[1] === '' && !name.startsWith('_') && !hasPythonDocstring(lines, index)) {
      findings.push({
        ruleId: 'python#15#3',
        line: index + 1,
        column,
        message: `public function '${name}' carries no docstring`,
      })
    }
  })
  return findings
}

function pythonClassFindings(lines) {
  const findings = []
  lines.forEach((line, index) => {
    const cls = /^(\s*)class\s+([A-Za-z_][A-Za-z0-9_]*)/.exec(line)
    if (!cls) return
    const name = cls[2]
    const column = line.indexOf(name, line.indexOf('class')) + 1
    if (!PASCAL_CASE.test(name)) {
      findings.push({
        ruleId: 'python#15#1',
        line: index + 1,
        column,
        message: `class '${name}' is not PascalCase`,
      })
    }
    if (isMangled(name)) {
      findings.push({
        ruleId: 'python#15#2',
        line: index + 1,
        column,
        message: `class '${name}' starts with two underscores — name mangling`,
      })
    }
  })
  return findings
}

function detectPython(lines) {
  return [
    ...pythonModuleFindings(lines),
    ...pythonDefinitionFindings(lines),
    ...pythonClassFindings(lines),
  ]
}

/* -------------------------------------------------------------- typescript */

const TS_FUNCTION = /(?:^|[^\w$.])function\s*\*?\s*([A-Za-z_$][\w$]*)/
const TS_VARIABLE_FUNCTION =
  /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::\s*[A-Za-z_$][\w$.]*(?:<[^>]*>)?)?\s*=\s*(?:async\s+)?(?:function\b|\([^)]*\)\s*=>|[A-Za-z_$][\w$]*\s*=>)/
const TS_TYPE_NAME = /\b(?:class|interface|enum)\s+([A-Za-z_$][\w$]*)/
const TS_TYPE_ALIAS = /\btype\s+([A-Za-z_$][\w$]*)\s*[=<]/
const TS_EXPORTED_FUNCTION = /\bexport\s+(?:default\s+)?(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)/

function typescriptFunctionFindings(lines) {
  const findings = []
  lines.forEach((line, index) => {
    if (isCommentLine(line)) return
    const fn = TS_FUNCTION.exec(line)
    if (fn) {
      const name = fn[1]
      const column = line.indexOf(name, line.lastIndexOf('function')) + 1
      if (!CAMEL_CASE.test(name)) {
        findings.push({
          ruleId: 'typescript#15#1',
          line: index + 1,
          column,
          message: `function '${name}' is not camelCase`,
        })
      }
      return
    }
    const variable = TS_VARIABLE_FUNCTION.exec(line)
    if (!variable) return
    const name = variable[1]
    const column = line.indexOf(name, line.indexOf(variable[0].trim())) + 1
    if (!CAMEL_CASE.test(name)) {
      findings.push({
        ruleId: 'typescript#15#1',
        line: index + 1,
        column,
        message: `function '${name}' is not camelCase`,
      })
    }
  })
  return findings
}

function typescriptTypeFindings(lines) {
  const findings = []
  lines.forEach((line, index) => {
    if (isCommentLine(line)) return
    const type = TS_TYPE_NAME.exec(line)
    const alias = type ? null : TS_TYPE_ALIAS.exec(line)
    if (!type && !alias) return
    const name = (type ?? alias)[1]
    const column = line.indexOf(name) + 1
    if (!PASCAL_CASE.test(name)) {
      findings.push({
        ruleId: 'typescript#15#1',
        line: index + 1,
        column,
        message: `type '${name}' is not PascalCase`,
      })
    }
  })
  return findings
}

function typescriptExportFindings(lines) {
  const findings = []
  lines.forEach((line, index) => {
    if (isCommentLine(line)) return
    const exported = TS_EXPORTED_FUNCTION.exec(line)
    if (!exported) return
    const comment = commentAbove(lines, index)
    if (comment && (comment.kind === 'doc' || comment.kind === 'line')) return
    findings.push({
      ruleId: 'typescript#15#3',
      line: index + 1,
      column: line.indexOf(exported[1]) + 1,
      message: `exported function '${exported[1]}' carries no doc comment`,
    })
  })
  return findings
}

function detectTypeScript(lines) {
  return [
    ...typescriptFunctionFindings(lines),
    ...typescriptTypeFindings(lines),
    ...typescriptExportFindings(lines),
  ]
}

/* -------------------------------------------------------------------- java */

const JAVA_KEYWORDS = new Set([
  'if',
  'for',
  'while',
  'switch',
  'catch',
  'synchronized',
  'try',
  'do',
  'else',
  'return',
  'new',
  'assert',
  'case',
  'instanceof',
  'throw',
])
const JAVA_TYPE_NAME = /\b(?:class|interface|enum|record)\s+([A-Za-z_$][\w$]*)/
const JAVA_PUBLIC_TYPE =
  /\bpublic\s+(?:(?:final|abstract|static|sealed|non-sealed)\s+)*(?:class|interface|enum|record)\s+([A-Za-z_$][\w$]*)/
const JAVA_FIELD =
  /^\s*((?:(?:public|protected|private|static|final|volatile|transient)\s+)+)([\w$][\w$<>\[\],\s.?]*?)\s+([A-Za-z_$][\w$]*)\s*(?:=[^;]*)?;\s*$/

/** The name of the method the line declares, or null. */
function javaMethodName(line) {
  const trimmed = line.trim()
  if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) return null
  const paren = line.indexOf('(')
  if (paren === -1) return null
  if (!line.slice(paren).includes('{')) return null
  if (/\bnew\s+[\w$.<>]+\s*$/.test(line.slice(0, paren))) return null
  const match = /([A-Za-z_$][\w$]*)\s*$/.exec(line.slice(0, paren))
  if (!match) return null
  if (JAVA_KEYWORDS.has(match[1])) return null
  return match[1]
}

function javaTypeNames(lines) {
  const names = new Set()
  for (const line of lines) {
    const type = JAVA_TYPE_NAME.exec(line)
    if (type) names.add(type[1])
  }
  return names
}

function javaTypeFindings(lines) {
  const findings = []
  lines.forEach((line, index) => {
    if (isCommentLine(line)) return
    const type = JAVA_TYPE_NAME.exec(line)
    if (type && !PASCAL_CASE.test(type[1])) {
      findings.push({
        ruleId: 'java#15#1',
        line: index + 1,
        column: line.indexOf(type[1]) + 1,
        message: `type '${type[1]}' is not PascalCase`,
      })
    }
    const publicType = JAVA_PUBLIC_TYPE.exec(line)
    if (!publicType) return
    const comment = commentAbove(lines, index)
    if (comment && comment.kind === 'doc') return
    findings.push({
      ruleId: 'java#15#3',
      line: index + 1,
      column: line.indexOf(publicType[1]) + 1,
      message: `public type '${publicType[1]}' carries no javadoc`,
    })
  })
  return findings
}

function javaMethodFindings(lines, typeNames) {
  const findings = []
  lines.forEach((line, index) => {
    if (isCommentLine(line)) return
    const method = javaMethodName(line)
    if (!method || typeNames.has(method)) return
    const column = line.lastIndexOf(method) + 1
    if (!CAMEL_CASE.test(method)) {
      findings.push({
        ruleId: 'java#15#1',
        line: index + 1,
        column,
        message: `method '${method}' is not camelCase`,
      })
    }
    if (method.includes('_')) {
      findings.push({
        ruleId: 'java#15#2',
        line: index + 1,
        column,
        message: `method '${method}' holds an underscore`,
      })
    }
    if (!/\bpublic\b/.test(line)) return
    const comment = commentAbove(lines, index)
    if (comment && comment.kind === 'doc') return
    findings.push({
      ruleId: 'java#15#3',
      line: index + 1,
      column,
      message: `public method '${method}' carries no javadoc`,
    })
  })
  return findings
}

function javaFieldFindings(lines) {
  const findings = []
  lines.forEach((line, index) => {
    if (isCommentLine(line)) return
    const field = JAVA_FIELD.exec(line)
    if (!field) return
    const modifiers = field[1]
    const name = field[3]
    const column = line.lastIndexOf(name, line.indexOf(';')) + 1
    const constant = /\bstatic\b/.test(modifiers) && /\bfinal\b/.test(modifiers)
    if (constant && !UPPER_SNAKE_CASE.test(name)) {
      findings.push({
        ruleId: 'java#15#1',
        line: index + 1,
        column,
        message: `constant '${name}' is not UPPER_SNAKE_CASE`,
      })
    }
    if (!constant && name.includes('_')) {
      findings.push({
        ruleId: 'java#15#2',
        line: index + 1,
        column,
        message: `field '${name}' holds an underscore`,
      })
    }
  })
  return findings
}

function detectJava(lines) {
  const typeNames = javaTypeNames(lines)
  return [
    ...javaTypeFindings(lines),
    ...javaMethodFindings(lines, typeNames),
    ...javaFieldFindings(lines),
  ]
}

/* ---------------------------------------------------------------------- go */

const GO_FUNC = /^func\s+(?:\(([^)]*)\)\s*)?([A-Za-z_]\w*)\s*\(/
const GO_TYPE = /^type\s+([A-Za-z_]\w*)\b/
const GO_CONST = /^(?:const|var)\s+([A-Za-z_]\w*)\b/
const GO_STRUCT = /^type\s+([A-Za-z_]\w*)\s+struct\s*\{/
const GO_EMBEDDED = /^\*?\s*([A-Za-z_][\w.]*)\s*(?:\/\/.*)?$/
const GO_FIELD = /^([A-Za-z_]\w*)\s+([A-Za-z_][\w.\[\]*]*)\s/

/**
 * The findings an exported package-level name carries.
 *
 * The corpus's Go clause reads "A doc comment starts with the name it
 * documents", so it fires on a declaration that HAS a doc comment whose first
 * word is another name.  A declaration with no doc comment at all belongs to a
 * different clause, and the corpus carries no Go clause for it: this pass
 * says nothing about a missing doc.
 *
 * The comment above the declaration is this pass's own reading of which
 * comment belongs to it.  The compiler's attribution is the reading that
 * decides, and it supersedes this one.
 *
 * @param {string[]} lines - the file's lines.
 * @param {number} index - the line the declaration is on.
 * @param {string} name - the declared name.
 * @param {number} column - the column the name starts at.
 * @returns {object[]} the findings.
 */
function goExportedFindings(lines, index, name, column) {
  const comment = commentAbove(lines, index)
  if (!comment) return []
  const first = firstWord(comment.text)
  if (first === name) return []
  return [
    {
      ruleId: 'go#15#3',
      line: index + 1,
      column,
      message: `the doc comment for '${name}' starts with '${first}'`,
    },
  ]
}

function goPackageFindings(lines) {
  const findings = []
  lines.forEach((line, index) => {
    const clause = /^package\s+([A-Za-z_]\w*)/.exec(line)
    if (!clause) return
    const name = clause[1]
    if (/^[a-z][a-z0-9]*$/.test(name) && name !== 'util') return
    findings.push({
      ruleId: 'go#15#2',
      line: index + 1,
      column: line.indexOf(name) + 1,
      message: `package '${name}' is not one lowercase word — and not 'util'`,
    })
  })
  return findings
}

function goFuncFindings(lines) {
  const findings = []
  lines.forEach((line, index) => {
    const fn = GO_FUNC.exec(line)
    if (!fn) return
    const name = fn[2]
    const column = line.indexOf(name, line.lastIndexOf('fn')) + 1
    if (name.includes('_')) {
      findings.push({
        ruleId: 'go#15#1',
        line: index + 1,
        column,
        message: `function '${name}' holds an underscore`,
      })
    }
    if (/^[A-Z]/.test(name)) {
      findings.push(...goExportedFindings(lines, index, name, column))
    }
    if (!fn[1]) return
    const receiver = /^([A-Za-z_]\w*)\s+(.+)$/.exec(fn[1].trim())
    if (!receiver) return
    if (receiver[1].includes('_')) {
      findings.push({
        ruleId: 'go#15#1',
        line: index + 1,
        column: line.indexOf(receiver[1]) + 1,
        message: `receiver '${receiver[1]}' holds an underscore`,
      })
    }
  })
  return findings
}

function goTypeFindings(lines) {
  const findings = []
  lines.forEach((line, index) => {
    const type = GO_TYPE.exec(line)
    if (!type) return
    const name = type[1]
    const column = line.indexOf(name, line.indexOf('type')) + 1
    if (name.includes('_')) {
      findings.push({
        ruleId: 'go#15#1',
        line: index + 1,
        column,
        message: `type '${name}' holds an underscore`,
      })
    }
    if (/^[A-Z]/.test(name)) {
      findings.push(...goExportedFindings(lines, index, name, column))
    }
  })
  return findings
}

function goConstFindings(lines) {
  const findings = []
  let blockKind = null
  let blockIndent = -1
  lines.forEach((line, index) => {
    if (isCommentLine(line)) return
    const indent = line.length - line.trimStart().length
    const open = /^(const|var)\s*\($/.exec(line)
    if (open) {
      blockKind = open[1]
      blockIndent = indent
      return
    }
    if (blockKind !== null && line.trim() === ')' && indent === blockIndent) {
      blockKind = null
      return
    }
    const single = GO_CONST.exec(line)
    const entry = single
      ? [single[1], line.indexOf(single[1]) + 1]
      : blockKind !== null
        ? (() => {
            const match = /^\s*([A-Za-z_]\w*)\s*(?:[A-Za-z_][\w.\[\]*]*\s*)?(?:,.*)?=/.exec(line)
            return match ? [match[1], line.indexOf(match[1]) + 1] : null
          })()
        : null
    if (!entry) return
    const [name, column] = entry
    if (name.includes('_')) {
      findings.push({
        ruleId: 'go#15#1',
        line: index + 1,
        column,
        message: `'${name}' holds an underscore`,
      })
    }
    if (/^[A-Z]/.test(name)) {
      findings.push(...goExportedFindings(lines, index, name, column))
    }
  })
  return findings
}

function goStructFindings(lines) {
  const findings = []
  lines.forEach((line, index) => {
    const struct = GO_STRUCT.exec(line)
    if (!struct) return
    const indent = line.length - line.trimStart().length
    for (let i = index + 1; i < lines.length; i += 1) {
      const body = lines[i]
      const bodyIndent = body.length - body.trimStart().length
      if (body.trim() === '}' && bodyIndent === indent) break
      const trimmed = body.trim()
      if (trimmed === '' || trimmed.startsWith('//')) continue
      const embedded = GO_EMBEDDED.exec(trimmed)
      if (embedded) {
        findings.push({
          ruleId: 'go#15#6',
          line: i + 1,
          column: body.indexOf(embedded[1]) + 1,
          message: `struct '${struct[1]}' embeds '${embedded[1]}'`,
        })
        continue
      }
      const field = GO_FIELD.exec(trimmed)
      if (field && field[1].includes('_')) {
        findings.push({
          ruleId: 'go#15#1',
          line: i + 1,
          column: body.indexOf(field[1]) + 1,
          message: `field '${field[1]}' holds an underscore`,
        })
      }
    }
  })
  return findings
}

function goReceiverFindings(lines) {
  const groups = new Map()
  lines.forEach((line, index) => {
    const fn = GO_FUNC.exec(line)
    if (!fn || !fn[1]) return
    const receiver = /^([A-Za-z_]\w*)\s+(.+)$/.exec(fn[1].trim())
    if (!receiver) return
    const type = receiver[2].replace(/^\*/, '').trim().split(/[^A-Za-z0-9_]/)[0]
    if (!groups.has(type)) groups.set(type, [])
    groups.get(type).push({ name: receiver[1], line: index + 1 })
  })
  const findings = []
  for (const [type, group] of groups) {
    const names = new Set(group.map((method) => method.name))
    if (names.size < 2) continue
    const first = group[0].name
    for (const method of group) {
      if (method.name === first) continue
      findings.push({
        ruleId: 'go#15#5',
        line: method.line,
        column: 1,
        message: `the receiver '${method.name}' differs from '${first}' on type '${type}'`,
      })
    }
  }
  return findings
}

function detectGo(lines) {
  return [
    ...goPackageFindings(lines),
    ...goFuncFindings(lines),
    ...goTypeFindings(lines),
    ...goConstFindings(lines),
    ...goStructFindings(lines),
    ...goReceiverFindings(lines),
  ]
}

/* -------------------------------------------------------------------- rust */

const RUST_FN = /\bfn\s+([A-Za-z_]\w*)/
const RUST_TYPE = /\b(?:struct|enum|trait)\s+([A-Za-z_]\w*)/
const RUST_TYPE_ALIAS = /\btype\s+([A-Za-z_]\w*)\s*[=<]/
const RUST_CONST = /\b(?:const|static)\s+(?:mut\s+)?([A-Za-z_]\w*)/
const RUST_PUB_ITEM =
  /\bpub\s*(?:\([^)]*\))?\s+(?:default\s+)?(?:async\s+)?(?:unsafe\s+)?(?:extern\s+(?:"[^"]*"\s+)?)?(fn|struct|enum|trait|const|static)\b/
const RUST_KEYWORDS = new Set([
  'fn',
  'unsafe',
  'extern',
  'pub',
  'mut',
  'async',
  'static',
  'const',
])

/** Whether the item at `index` carries a `///` doc comment above it. */
function hasRustDoc(lines, index) {
  for (let i = index - 1; i >= 0; i -= 1) {
    const trimmed = lines[i].trim()
    if (trimmed === '') continue
    if (trimmed.startsWith('#[')) continue
    return trimmed.startsWith('///')
  }
  return false
}

function rustNameFindings(lines) {
  const findings = []
  lines.forEach((line, index) => {
    if (isCommentLine(line)) return
    const fn = RUST_FN.exec(line)
    if (fn) {
      const name = fn[1]
      const column = line.indexOf(name, line.lastIndexOf('fn')) + 1
      if (!SNAKE_CASE.test(name)) {
        findings.push({
          ruleId: 'rust#15#1',
          line: index + 1,
          column,
          message: `function '${name}' is not snake_case`,
        })
      }
      return
    }
    const type = RUST_TYPE.exec(line) ?? RUST_TYPE_ALIAS.exec(line)
    if (type) {
      const name = type[1]
      const column = line.lastIndexOf(name) + 1
      if (!PASCAL_CASE.test(name)) {
        findings.push({
          ruleId: 'rust#15#1',
          line: index + 1,
          column,
          message: `type '${name}' is not CamelCase`,
        })
      }
      return
    }
    const constant = RUST_CONST.exec(line)
    if (!constant || RUST_KEYWORDS.has(constant[1])) return
    const name = constant[1]
    const column = line.lastIndexOf(name) + 1
    if (!UPPER_SNAKE_CASE.test(name)) {
      findings.push({
        ruleId: 'rust#15#1',
        line: index + 1,
        column,
        message: `'${name}' is not SCREAMING_SNAKE_CASE`,
      })
    }
  })
  return findings
}

function rustDocFindings(lines) {
  const findings = []
  lines.forEach((line, index) => {
    if (isCommentLine(line)) return
    if (!RUST_PUB_ITEM.test(line)) return
    if (hasRustDoc(lines, index)) return
    findings.push({
      ruleId: 'rust#15#3',
      line: index + 1,
      column: line.indexOf('pub') + 1,
      message: "the public item carries no '///' doc comment",
    })
  })
  return findings
}

function detectRust(lines) {
  return [...rustNameFindings(lines), ...rustDocFindings(lines)]
}

/* -------------------------------------------------------------------- api */

const DETECTORS = {
  python: detectPython,
  typescript: detectTypeScript,
  java: detectJava,
  go: detectGo,
  rust: detectRust,
}

/**
 * The findings the file's text carries under the corpus rules.
 *
 * @param {string} language  the corpus language: python, typescript, java, go, rust.
 * @param {string} fileText  the file's text.
 * @param {string} [filePath] the file's path, for the report.
 * @returns {Array<{ruleId: string, line: number, column: number, message: string}>}
 */
export function detect(language, fileText, filePath = '') {
  const detector = DETECTORS[language]
  if (!detector) return []
  const lines = String(fileText ?? '').split(/\r\n|\n|\r/)
  return detector(lines, filePath)
}
