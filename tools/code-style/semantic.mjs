/**
 * The semantic pass: the measurement asks the compiler what a declaration is.
 *
 * The text pass (`detectors.mjs`) decides the clauses a line's shape carries.
 * The clauses that need to know WHAT a declaration is — whose comment belongs
 * to it, what kind of thing it is, whether the docstring is true — are decided
 * here, against the compiler's own answer.
 *
 * The compiler is asked IN PROCESS, through the plugin's LSP provider
 * (`tools/lsp/index.mjs`).  This module imports the provider as a namespace and
 * calls its `askCompiler`: a missing export is a run-time condition and never
 * a link error, and no front end is reached by path.
 *
 * The provider's own table decides which languages the seam serves.  A
 * language it does not serve keeps the text measurement, and the report says
 * so.
 *
 * A compiler that refuses is a fact about the measurement, not a crash: the
 * refusal travels on with the file it belongs to, and the text measurement
 * still runs.
 */

import { readFileSync } from 'node:fs'

import * as compilerProvider from '../lsp/index.mjs'
import { isCamelCase, isPascalCase, isSnakeCase, isUpperSnakeCase } from './detectors.mjs'

/** The provider's own table: the extension → the language the seam serves. */
const SERVED = compilerProvider.EXTENSION_TO_LANGUAGE ?? {}

/**
 * The languages whose front end answers the symbol question.
 *
 * The seam serves more languages than it answers this question for: the
 * TypeScript front end answers the four navigation questions and not the
 * symbol one, so TypeScript files keep the text measurement.
 */
const SYMBOL_LANGUAGES = compilerProvider.DOCUMENT_SYMBOL_LANGUAGES ?? Object.values(SERVED)

/** The operation the seam answers with the symbols this pass reads. */
const OPERATION = 'documentSymbols'

/**
 * The type name the Go front end gives a type it could not resolve.
 *
 * "A type it could not resolve is the invalid type, wherever it sits": two
 * methods of two different unresolved types answer the same, so an answer
 * that carries this name decides nothing about the type's method set.
 */
const UNRESOLVED_TYPE = 'invalid type'

/** The file lines this pass read, by path. */
const LINES = new Map()

/**
 * The lines of a file the compiler answered about.
 *
 * @param {string} path - the file's absolute path.
 * @returns {string[]} the file's lines; empty when the file cannot be read.
 */
function linesOf(path) {
  if (!LINES.has(path)) {
    let content = ''
    try {
      content = readFileSync(path, 'utf8')
    } catch {
      content = ''
    }
    LINES.set(path, content.split(/\r\n|\n|\r/))
  }
  return LINES.get(path)
}

/**
 * A pattern that finds a name as a word, so `run` does not match `RunWith`.
 * @param {string} name - the name.
 * @returns {RegExp} the pattern.
 */
function namePattern(name) {
  return new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`)
}

/**
 * Where a declaration's name sits: the line it is on and the column it starts
 * at.  The compiler's range may start at an annotation or a modifier, so the
 * name is looked for inside the range and the range's own start is the
 * fallback.
 *
 * @param {object} entry - the symbol, as the compiler answered it.
 * @returns {{line: number, column: number}} the place, 1-based.
 */
function place(entry) {
  const name = entry.symbol.name
  const lines = linesOf(entry.path)
  const last = Math.min(entry.range.end.line, entry.range.start.line + 60)
  for (let line = entry.range.start.line; line <= last; line += 1) {
    const text = lines[line]
    if (text === undefined) continue
    const index = text.search(namePattern(name))
    if (index >= 0) return { line: line + 1, column: index + 1 }
  }
  return { line: entry.range.start.line + 1, column: entry.range.start.character + 1 }
}

/**
 * A finding the compiler gives.
 * @param {string} ruleId - the corpus rule the finding answers to.
 * @param {object} entry - the symbol, as the compiler answered it.
 * @param {{line: number, column: number}} where - where the name sits.
 * @param {string} message - the reason the compiler gives.
 * @returns {object} the finding.
 */
function finding(ruleId, entry, where, message) {
  return {
    ruleId,
    path: entry.path,
    line: where.line,
    column: where.column,
    message,
    oracle: 'compiler',
  }
}

/**
 * A text finding the compiler's answer makes unnecessary: the declaration the
 * text pass judged is the declaration the compiler bound, and the compiler
 * says what it is.
 *
 * @param {string} ruleId - the corpus rule the finding answers to.
 * @param {object} entry - the symbol, as the compiler answered it.
 * @param {{line: number, column: number}} where - where the name sits.
 * @returns {object} the suppression.
 */
function suppression(ruleId, entry, where) {
  return { ruleId, path: entry.path, line: where.line }
}

/**
 * The parameter names a declaration has, as the compiler bound them.
 *
 * @param {object[]} symbols - every symbol the compiler answered with.
 * @param {object} entry - the declaration.
 * @returns {Set<string>} the names.
 */
function parameterNames(symbols, entry) {
  const names = new Set()
  for (const other of symbols) {
    if (other.symbol.kind !== 'parameter') continue
    if (other.path !== entry.path) continue
    if (other.range.start.line < entry.range.start.line) continue
    if (other.range.start.line > entry.range.end.line) continue
    names.add(other.symbol.name)
  }
  return names
}

/**
 * The parameters a docstring names.
 *
 * The Sphinx form (`:param name:`) and the Google form (an `Args:` section
 * whose entries name the argument) are read; a docstring that names no
 * parameter names none, and no finding follows.
 *
 * @param {string} doc - the doc the compiler attributes to the declaration.
 * @returns {Set<string>} the names.
 */
function docParameters(doc) {
  const names = new Set()
  for (const match of doc.matchAll(/:(?:param|parameter|arg|argument|key)\s+([A-Za-z_][A-Za-z0-9_]*)/g)) {
    names.add(match[1])
  }
  let inArgs = false
  for (const line of doc.split(/\r\n|\n|\r/)) {
    if (/^\s*args?\s*:?\s*$/i.test(line)) {
      inArgs = true
      continue
    }
    if (!inArgs) continue
    if (line.trim() === '') continue
    const entry = /^\s+([A-Za-z_][A-Za-z0-9_]*)\s*(?:\([^)]*\))?\s*:/.exec(line)
    if (entry !== null) {
      names.add(entry[1])
      continue
    }
    inArgs = false
  }
  return names
}

/**
 * The return a docstring promises, when it promises a type and not a sentence.
 *
 * @param {string} doc - the doc the compiler attributes to the declaration.
 * @returns {string} the type; '' when the docstring promises nothing usable.
 */
function docReturn(doc) {
  const match = /:(?:returns?|rtype)\s*:\s*([^\n]+)/.exec(doc)
  if (match === null) return ''
  const promised = match[1].trim()
  if (!/^[A-Za-z_][A-Za-z0-9_.\[\], |]*$/.test(promised)) return ''
  return promised
}

/**
 * The return a signature declares, when the signature says it.
 *
 * @param {object} symbol - the declaration, as the compiler answered it.
 * @returns {string} the type; '' when the signature does not say.
 */
function signatureReturn(symbol) {
  const match = /->\s*([^\s,)]+)/.exec(symbol.signature ?? '')
  if (match === null) return ''
  return match[1].trim()
}

/**
 * A comment that carries code: the text parses as a program of the language.
 *
 * The compiler says so; this pass only reports it.
 *
 * @param {object[]} comments - every comment the compiler answered with.
 * @returns {object[]} the findings.
 */
function commentFindings(comments) {
  const findings = []
  for (const comment of comments) {
    if (comment.code !== true) continue
    const text = String(comment.text ?? '').trim().split(/\r\n|\n|\r/)[0]
    findings.push({
      ruleId: 'shared#3#63',
      path: comment.path,
      line: comment.range.start.line + 1,
      column: comment.range.start.character + 1,
      message: `the comment carries code: ${text}`,
      oracle: 'compiler',
    })
  }
  return findings
}

/**
 * The constant form of a name — the tool's own predicate, on the name's
 * significant part.
 *
 * Python's syntax does not mark a constant, so the corpus's binding of "this
 * module-scope name is a constant" is made by the NAME: a name in the constant
 * form IS the constant, and any other module-scope name is a variable.  One
 * leading underscore marks a name as internal — the corpus's own rule — and
 * does not change the form of what it marks, so the marker comes off before
 * the name is judged.
 *
 * @param {string} name - the name.
 * @returns {boolean} true when the name is in the constant form.
 */
function isConstantForm(name) {
  return isUpperSnakeCase(name.replace(/^_/, ''))
}

/**
 * Python: what the compiler bound, and whether the docstring is true.
 *
 * @param {object[]} symbols - every symbol the compiler answered with.
 * @returns {{findings: object[], suppressions: object[]}} the result.
 */
function pythonPass(symbols) {
  const findings = []
  for (const entry of symbols) {
    const symbol = entry.symbol
    const name = symbol.name
    if (name === '') continue
    const where = place(entry)
    if (symbol.kind === 'function' || symbol.kind === 'method') {
      if (!isSnakeCase(name)) {
        findings.push(finding('python#15#1', entry, where, `function '${name}' is not snake_case`))
      }
    } else if (symbol.kind === 'class') {
      if (!isPascalCase(name)) {
        findings.push(finding('python#15#1', entry, where, `class '${name}' is not PascalCase`))
      }
    } else if (symbol.kind === 'constant' || symbol.kind === 'variable') {
      // The module-scope name: the FORM decides what it is, not the kind the
      // answer carries.  A name in the constant form is the constant and
      // passes the constant clause; any other module-scope name is a variable
      // and is snake_case.
      if (isConstantForm(name)) continue
      if (!isSnakeCase(name)) {
        findings.push(finding('python#15#1', entry, where, `variable '${name}' is not snake_case`))
      }
    }
  }
  for (const entry of symbols) {
    const symbol = entry.symbol
    if (symbol.kind !== 'function' && symbol.kind !== 'method') continue
    const doc = symbol.doc ?? ''
    if (doc === '') continue
    const where = place(entry)
    const actual = parameterNames(symbols, entry)
    for (const promised of docParameters(doc)) {
      if (actual.has(promised)) continue
      findings.push(
        finding('shared#3#64', entry, where, `the docstring names '${promised}', which the signature does not have`),
      )
    }
    const promisedReturn = docReturn(doc)
    const declaredReturn = signatureReturn(symbol)
    if (promisedReturn !== '' && declaredReturn !== '' && promisedReturn !== declaredReturn) {
      findings.push(
        finding(
          'shared#3#64',
          entry,
          where,
          `the docstring promises '${promisedReturn}', the signature declares '${declaredReturn}'`,
        ),
      )
    }
  }
  return { findings, suppressions: [] }
}

/**
 * A constructor, told by the answer the compiler gave.
 *
 * In Java a constructor's name is the type's name by the language's own rule,
 * so the compiler binds it as a method on its own type — the implicit default
 * constructor of a class is bound too.  The naming clauses do not judge a
 * constructor: the name it carries is the type's name, already judged there.
 *
 * This reading is Java's alone: in Go a method may share its type's name and
 * is not a constructor.
 *
 * @param {object} symbol - the declaration, as the compiler answered it.
 * @returns {boolean} whether the declaration is a constructor.
 */
function isConstructor(symbol) {
  if (symbol.kind !== 'method' && symbol.kind !== 'interface-method') return false
  const receiver = symbol.receiver
  if (receiver === null || receiver === undefined) return false
  const type = String(receiver.type ?? '')
  if (type === '') return false
  return symbol.name === type
}

/**
 * A constant, told by the answer the compiler gave.
 *
 * The corpus reads "`UPPER_SNAKE_CASE` for `static final` constants": a field
 * that is both static and final is a constant, whatever the answer calls its
 * kind, and the constants are the one exception to the underscore clause.
 *
 * @param {object} symbol - the declaration, as the compiler answered it.
 * @returns {boolean} whether the declaration is a constant.
 */
function isJavaConstant(symbol) {
  if (symbol.kind === 'constant') return true
  const flags = symbol.flags ?? []
  if (flags.includes('constant')) return true
  return flags.includes('static') && flags.includes('final')
}

/**
 * Java: what the compiler bound, and the javadoc the compiler attributes.
 *
 * The corpus's Java naming clause reads "`camelCase` for methods and fields,
 * `PascalCase` for types, `UPPER_SNAKE_CASE` for `static final` constants":
 * the KIND of the declaration decides the clause that judges its name, and a
 * name that holds an underscore is the underscore clause's violation and not
 * the camelCase clause's.
 *
 * @param {object[]} symbols - every symbol the compiler answered with.
 * @returns {{findings: object[], suppressions: object[]}} the result.
 */
function javaPass(symbols) {
  const findings = []
  const suppressions = []
  for (const entry of symbols) {
    const symbol = entry.symbol
    const name = symbol.name
    if (name === '') continue
    const flags = symbol.flags ?? []
    const isPublic = flags.includes('exported')
    if (isConstructor(symbol)) continue
    const where = place(entry)
    if (symbol.kind === 'method' || symbol.kind === 'interface-method') {
      if (name.includes('_')) {
        findings.push(finding('java#15#2', entry, where, `method '${name}' holds an underscore`))
      } else if (!isCamelCase(name)) {
        findings.push(finding('java#15#1', entry, where, `method '${name}' is not camelCase`))
      }
    } else if (symbol.kind === 'field') {
      if (isJavaConstant(symbol)) {
        if (!isUpperSnakeCase(name)) {
          findings.push(finding('java#15#1', entry, where, `constant '${name}' is not UPPER_SNAKE_CASE`))
        }
      } else if (name.includes('_')) {
        findings.push(finding('java#15#2', entry, where, `field '${name}' holds an underscore`))
      } else if (!isCamelCase(name)) {
        findings.push(finding('java#15#1', entry, where, `field '${name}' is not camelCase`))
      }
    } else if (symbol.kind === 'constant') {
      if (!isUpperSnakeCase(name)) {
        findings.push(finding('java#15#1', entry, where, `constant '${name}' is not UPPER_SNAKE_CASE`))
      }
    } else if (symbol.kind === 'class' || symbol.kind === 'interface' || symbol.kind === 'enum') {
      if (!isPascalCase(name)) {
        findings.push(finding('java#15#1', entry, where, `type '${name}' is not PascalCase`))
      }
    }
    const onThePublicSurface =
      symbol.kind === 'method' ||
      symbol.kind === 'interface-method' ||
      symbol.kind === 'class' ||
      symbol.kind === 'interface' ||
      symbol.kind === 'enum'
    if (!isPublic || !onThePublicSurface) continue
    if ((symbol.doc ?? '') === '') {
      findings.push(finding('java#15#3', entry, where, `the public '${name}' carries no javadoc`))
      continue
    }
    suppressions.push(suppression('java#15#3', entry, where))
  }
  return { findings, suppressions }
}

/**
 * Go: what the compiler bound, the doc comment it attributes, and the
 * receiver name over a type's whole method set.
 *
 * The corpus's Go doc clause reads "A doc comment starts with the name it
 * documents": it fires on a declaration that HAS a doc comment and the doc
 * comment starts with another name.  A declaration with no doc comment belongs
 * to a different clause, and the corpus carries no Go clause for it — so an
 * answer that carries no doc decides nothing about the clause, and the text
 * pass's own reading stands.
 *
 * @param {object[]} symbols - every symbol the compiler answered with.
 * @returns {{findings: object[], suppressions: object[]}} the result.
 */
function goPass(symbols) {
  const findings = []
  const suppressions = []
  const NAMED = new Set([
    'function',
    'method',
    'interface-method',
    'type',
    'struct',
    'field',
    'constant',
    'variable',
    'local',
    'parameter',
  ])
  const DOCUMENTED = new Set(['function', 'method', 'type', 'struct', 'constant', 'variable'])
  for (const entry of symbols) {
    const symbol = entry.symbol
    const name = symbol.name
    if (name === '' || !NAMED.has(symbol.kind)) continue
    const where = place(entry)
    const exported = (symbol.flags ?? []).includes('exported')
    if (name.includes('_')) {
      findings.push(finding('go#15#1', entry, where, `'${name}' holds an underscore`))
    } else if (exported && !/^[A-Z]/.test(name)) {
      findings.push(
        finding('go#15#1', entry, where, `the exported '${name}' does not start with an uppercase letter`),
      )
    } else if (!exported && /^[A-Z]/.test(name)) {
      findings.push(
        finding('go#15#1', entry, where, `the unexported '${name}' starts with an uppercase letter`),
      )
    }
    if (symbol.kind !== 'method') continue
    const receiver = symbol.receiver
    if (receiver === null || receiver === undefined) continue
    if (String(receiver.name ?? '').includes('_')) {
      findings.push(finding('go#15#1', entry, where, `the receiver '${receiver.name}' holds an underscore`))
    }
  }
  for (const entry of symbols) {
    const symbol = entry.symbol
    const name = symbol.name
    if (name === '') continue
    const exported = (symbol.flags ?? []).includes('exported')
    if (!exported) continue
    if (!DOCUMENTED.has(symbol.kind)) continue
    const doc = (symbol.doc ?? '').trim()
    if (doc === '') continue
    const where = place(entry)
    const first = doc.split(/\s+/)[0]
    if (first !== name) {
      findings.push(
        finding('go#15#3', entry, where, `the doc comment for '${name}' starts with '${first}'`),
      )
      continue
    }
    suppressions.push(suppression('go#15#3', entry, where))
  }
  const receivers = receiverFindings(symbols)
  findings.push(...receivers.findings)
  suppressions.push(...receivers.suppressions)
  return { findings, suppressions }
}

/**
 * The receiver name over a type's whole method set, across the files its
 * methods live in.
 *
 * The first method of the type — the first of the type's methods in the
 * answer's order — establishes the name; a later method that names the
 * receiver differently is the violation.  The clause is about the type, so
 * the type's disagreement is ONE violation: the finding points at the FIRST
 * method that names the receiver differently, and the text pass's reading is
 * suppressed at every method of the type.
 *
 * A type the compiler could not resolve is not decided here: the answer calls
 * every type it could not bind the invalid type, so two methods of two
 * different types answer the same.  The text pass's reading of the source
 * stands for those.
 *
 * @param {object[]} symbols - every symbol the compiler answered with.
 * @returns {{findings: object[], suppressions: object[]}} the result.
 */
function receiverFindings(symbols) {
  const findings = []
  const suppressions = []
  const byType = new Map()
  symbols.forEach((entry) => {
    const symbol = entry.symbol
    if (symbol.kind !== 'method') return
    const receiver = symbol.receiver
    if (receiver === null || receiver === undefined) return
    const type = String(receiver.type ?? '')
    if (type === '' || type === UNRESOLVED_TYPE) return
    if (!byType.has(type)) byType.set(type, [])
    byType.get(type).push(entry)
  })
  for (const [type, group] of byType) {
    const names = new Set(group.map((entry) => entry.symbol.receiver.name))
    const first = group[0].symbol.receiver.name
    const list = [...names].sort().join(' and ')
    let reported = false
    for (const entry of group) {
      const name = entry.symbol.receiver.name
      if (!reported && name !== first) {
        findings.push(
          finding('go#15#5', entry, place(entry), `type ${type} has methods with receiver names ${list}`),
        )
        reported = true
      }
      suppressions.push(suppression('go#15#5', entry, place(entry)))
    }
  }
  return { findings, suppressions }
}

/**
 * The text findings the compiler's answer supersedes, for the naming rules.
 *
 * The compiler binds the declarations and says what each one is: a name the
 * text pass judged as a field may be a constant, and a name it judged as a
 * method may be an interface's method.  The compiler's verdict is the rule's
 * verdict, so the text pass's guess about that name is dropped.
 *
 * @param {string} language - the language the seam serves.
 * @param {object[]} symbols - every symbol the compiler answered with.
 * @returns {object[]} the suppressions.
 */
function namingSuppressions(language, symbols) {
  const NAMING = {
    python: {
      kinds: ['function', 'method', 'class', 'constant', 'variable'],
      rules: ['python#15#1'],
    },
    java: {
      kinds: ['method', 'interface-method', 'field', 'constant', 'class', 'interface', 'enum'],
      rules: ['java#15#1', 'java#15#2'],
    },
    go: {
      kinds: [
        'function',
        'method',
        'interface-method',
        'type',
        'struct',
        'field',
        'constant',
        'variable',
        'local',
        'parameter',
      ],
      rules: ['go#15#1'],
    },
  }
  const spec = NAMING[language]
  if (spec === undefined) return []
  const suppressions = []
  for (const entry of symbols) {
    if (!spec.kinds.includes(entry.symbol.kind)) continue
    if (language === 'java' && isConstructor(entry.symbol)) continue
    const where = place(entry)
    for (const ruleId of spec.rules) suppressions.push(suppression(ruleId, entry, where))
  }
  return suppressions
}

/**
 * The pass for one language.
 * @param {string} language - the language the seam serves.
 * @param {object[]} symbols - every symbol the compiler answered with.
 * @param {object[]} comments - every comment the compiler answered with.
 * @returns {{findings: object[], suppressions: object[]}} the result.
 */
function analyse(language, symbols, comments) {
  const findings = commentFindings(comments)
  let pass = { findings: [], suppressions: [] }
  if (language === 'python') pass = pythonPass(symbols)
  if (language === 'java') pass = javaPass(symbols)
  if (language === 'go') pass = goPass(symbols)
  return {
    findings: [...findings, ...pass.findings],
    suppressions: [...pass.suppressions, ...namingSuppressions(language, symbols)],
  }
}

/**
 * The symbols of every answer, one of each: a package reached through two of
 * its files is asked once, and the answer names the same declaration twice.
 *
 * @param {object[]} answers - the answers the compiler gave.
 * @returns {object[]} the symbols.
 */
function mergeSymbols(answers) {
  const symbols = []
  const seen = new Set()
  for (const answer of answers) {
    for (const entry of answer.symbols ?? []) {
      const symbol = entry.symbol ?? {}
      const key = `${entry.path}#${entry.range?.start?.line}#${symbol.kind}#${symbol.name}`
      if (seen.has(key)) continue
      seen.add(key)
      symbols.push(entry)
    }
  }
  return symbols
}

/**
 * The comments of every answer, one of each.
 * @param {object[]} answers - the answers the compiler gave.
 * @returns {object[]} the comments.
 */
function mergeComments(answers) {
  const comments = []
  const seen = new Set()
  for (const answer of answers) {
    for (const comment of answer.comments ?? []) {
      const key = `${comment.path}#${comment.range?.start?.line}#${comment.text}`
      if (seen.has(key)) continue
      seen.add(key)
      comments.push(comment)
    }
  }
  return comments
}

/**
 * The reason a refusal gives.
 * @param {unknown} error - what was thrown.
 * @returns {string} the reason.
 */
function describe(error) {
  if (error === null || error === undefined) return 'the compiler refused without saying why'
  if (typeof error.message === 'string' && error.message.length > 0) return error.message
  return String(error)
}

/**
 * Ask the compiler about one language's files.
 *
 * The compiler is asked once per file, and a file the answer already covers
 * is not asked about again: a Go package reached through two of its files is
 * asked once.
 *
 * @param {string} language - the language the seam serves.
 * @param {object[]} files - the files measured, in that language.
 * @param {{workspaceRoot: string}} options - the workspace the files live in.
 * @returns {Promise<object>} the result.
 */
async function askLanguage(language, files, options) {
  const answers = []
  const failures = []
  const covered = new Set()
  for (const file of files) {
    if (covered.has(file.absolutePath)) continue
    let answer
    try {
      answer = await compilerProvider.askCompiler({
        filePath: file.absolutePath,
        language,
        operation: OPERATION,
        workspaceRoot: options.workspaceRoot ?? '',
      })
    } catch (error) {
      failures.push({ file, reason: describe(error) })
      continue
    }
    answers.push(answer)
    for (const path of answer.files ?? []) covered.add(path)
    covered.add(file.absolutePath)
  }
  const analysis = analyse(language, mergeSymbols(answers), mergeComments(answers))
  if (failures.length === 0) {
    return {
      findings: analysis.findings,
      suppressions: analysis.suppressions,
      refused: [],
      oracle: { language, oracle: 'compiler' },
    }
  }
  // The reason names the files the compiler refused and what it said about
  // them.  The paths are the paths the measurement carries the files under,
  // so one report speaks one path base.
  const refusedPaths = failures.map((failure) => failure.file.path)
  const refusedReasons = failures.map((failure) => failure.reason)
  const reason = `the compiler refused on ${failures.length} of ${files.length} files (${refusedPaths.join(', ')}): ${refusedReasons.join('; ')}`
  if (failures.length === files.length) {
    return {
      findings: analysis.findings,
      suppressions: analysis.suppressions,
      refused: failures.map((failure) => ({ path: failure.file.path, reason: failure.reason })),
      oracle: { language, oracle: 'text', reason },
    }
  }
  return {
    findings: analysis.findings,
    suppressions: analysis.suppressions,
    refused: failures.map((failure) => ({ path: failure.file.path, reason: failure.reason })),
    oracle: { language, oracle: 'mixed', reason },
  }
}

/**
 * The semantic pass: the compiler's answer for every file the measurement
 * covered.
 *
 * @param {object[]} measured - the files the text pass measured.
 * @param {{workspaceRoot?: string}} [options] - the workspace the files live in.
 * @returns {Promise<{findings: object[], suppressions: object[], refused: object[], oracles: object[]}>}
 *   the pass: the findings the compiler gives, the text findings its answer
 *   makes unnecessary, the files it refused, and the oracle per language.
 */
export async function measureSemantics(measured, options = {}) {
  LINES.clear()
  const groups = new Map()
  for (const file of measured) {
    if (!groups.has(file.language)) groups.set(file.language, [])
    groups.get(file.language).push(file)
  }
  const findings = []
  const suppressions = []
  const refused = []
  const oracles = []
  for (const [language, files] of groups) {
    if (!SYMBOL_LANGUAGES.includes(language)) {
      oracles.push({
        language,
        oracle: 'text',
        reason: `the seam does not answer the symbol question for ${language}; the text measurement decides it`,
      })
      continue
    }
    const result = await askLanguage(language, files, options)
    findings.push(...result.findings)
    suppressions.push(...result.suppressions)
    refused.push(...result.refused)
    oracles.push(result.oracle)
  }
  return { findings, suppressions, refused, oracles }
}
