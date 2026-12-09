#!/usr/bin/env node
/**
 * The plugin measures itself: the health instrument.
 *
 * One file, no external dependencies, Node ESM. It reads the repository, prints
 * counts, and writes nothing: it never edits a file, never runs the suite, and
 * never ranks the code. Every number it prints is a count; the numbers it
 * cannot measure are named in the last section. A number without its method is
 * a claim, so the methods are printed in the header and a reader can re-derive
 * every number by hand from what the tool says.
 *
 * The only import is the repository's own craft parser
 * (`craft/parse-craft.mjs`), the same one the craft gate uses, so the instrument
 * and the gate count the same sections, the same bullets and the same example
 * blocks.
 *
 * Run it: `node tools/health.mjs` (human-readable) or `node tools/health.mjs --json`.
 *
 * The design of record: `.swarm/designs/plugin-global-design.md` §3.5 and §5;
 * the round design: `.swarm/designs/g10-measure-the-plugin.md` §3.
 */

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

import { parseExamples, parseSections } from '../craft/parse-craft.mjs'

/** The repository root: the parent of the directory this file lives in. */
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/**
 * The advisory corpus cap, in bytes, for the five language files.
 *
 * G7's byte cap (`plugin-global-design.md` §3.6, the G7 requirement set), demoted
 * to advisory in round G10 (`g10-measure-the-plugin.md` §6): a round that
 * exceeds it records the breach and the reason; it is not an acceptance clause.
 */
const CORPUS_ADVISORY_CAP = 72403

/**
 * The caps the craft gate enforces on the worked examples.
 *
 * These are the caps `test/craft-examples.test.mjs` holds today (its `CAPS`
 * constant, lines 96-101). The round that moves a cap there moves the constant
 * here: the instrument prints the caps it measures against.
 */
const EXAMPLE_CAPS = {
  perFile: 6,
  perExampleLines: 14,
  perExampleChars: 1200,
  perFileChars: 2400,
}

/** The fence the craft files use. */
const FENCE = '```'

/** A top-level function declaration: a line at column 0 that opens a function. */
const FUNCTION_DECLARATION = /^(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/

/** An import or re-export specifier. */
const IMPORT_SPECIFIER = /(?:^|\n)\s*(?:import|export)\b[^'"\n]*?from\s*['"]([^'"]+)['"]|(?:^|\n)\s*import\s*['"]([^'"]+)['"]/g

// --- the reading helpers ------------------------------------------------------

/** The text of a repository file, with CRLF normalised to LF. */
const readText = (repoPath) => readFileSync(join(ROOT, repoPath), 'utf8').replace(/\r\n/g, '\n')

/** The raw bytes of a repository file, as it sits on disk. */
const readBytes = (repoPath) => readFileSync(join(ROOT, repoPath))

/** The lines of a text: split on LF, one trailing empty segment dropped. */
const toLines = (text) => {
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  if (lines[lines.length - 1] === '') lines.pop()
  return lines
}

/** The line count of a text: its lines, with no trailing newline counted twice. */
const countLines = (text) => toLines(text).length

/** Every file under a directory, as repository-relative paths. */
const walk = (repoPath, accept = () => true) => {
  const absolute = join(ROOT, repoPath)
  if (!existsSync(absolute)) return []
  const found = []
  for (const entry of readdirSync(absolute).sort()) {
    const child = `${repoPath}/${entry}`
    if (statSync(join(ROOT, child)).isDirectory()) found.push(...walk(child, accept))
    else if (accept(child)) found.push(child)
  }
  return found
}

// --- the measurements ---------------------------------------------------------

/**
 * The shipped modules.
 *
 * The shipped set is derived from `package.json`'s `files` list, so the manifest
 * stays the source of truth. A shipped module is a JavaScript file (`.js` or
 * `.mjs`) under one of those entries. The `test/` subtree is excluded: a test is
 * not a module.
 */
const shippedModules = () => {
  const manifest = JSON.parse(readText('package.json'))
  const found = []
  const visit = (repoPath) => {
    if (repoPath === 'test' || repoPath.startsWith('test/')) return
    const absolute = join(ROOT, repoPath)
    if (!existsSync(absolute)) return
    if (statSync(absolute).isDirectory()) {
      for (const entry of readdirSync(absolute).sort()) visit(`${repoPath}/${entry}`)
      return
    }
    if (/\.(mjs|js)$/.test(repoPath)) found.push(repoPath)
  }
  for (const entry of manifest.files ?? []) visit(String(entry).replace(/\/$/, ''))
  return [...new Set(found)].sort()
}

/**
 * The functions in a module, with their spans.
 *
 * A span runs from a top-level function declaration's line to the line before the
 * next top-level function declaration; the last one runs to the end of the file.
 * A declaration is a line at column 0 that opens a function.
 */
const functionSpans = (lines) => {
  const starts = []
  lines.forEach((line, index) => {
    if (line.length > 0 && !/^\s/.test(line) && FUNCTION_DECLARATION.test(line)) starts.push(index)
  })
  return starts.map((start, position) => {
    const end = position + 1 < starts.length ? starts[position + 1] - 1 : lines.length - 1
    return {
      name: FUNCTION_DECLARATION.exec(lines[start])[1],
      start: start + 1,
      end: end + 1,
      span: end - start + 1,
    }
  })
}

/** The longest function in a module: the one with the widest span. */
const longestFunction = (lines) => {
  const spans = functionSpans(lines)
  if (spans.length === 0) return null
  return spans.reduce((widest, span) => (span.span > widest.span ? span : widest))
}

/** The import specifiers of a text. */
const importSpecifiers = (text) => {
  const found = []
  for (const match of text.matchAll(IMPORT_SPECIFIER)) found.push(match[1] ?? match[2])
  return found
}

/** The module a relative specifier names, as a repository-relative path. */
const resolveSpecifier = (fromRepoPath, specifier) => {
  if (!specifier.startsWith('.')) return null
  const absolute = resolve(ROOT, dirname(fromRepoPath), specifier)
  return relative(ROOT, absolute).split(sep).join('/')
}

/** The preamble every craft file opens with: it is not a rule section. */
const isPreamble = (section) => section.title.trim().toLowerCase() === 'how to use this file'

/**
 * A section's rules: the list items, plus the labelled rule paragraphs.
 * The shared craft states its rules as `**The principle.** ...` paragraphs, so a
 * bullet-only count would call a section with rules an empty one.
 */
const ruleCount = (section) => {
  const labelled = section.body.split('\n').filter((line) => /^\*\*[^*]+\*\*/.test(line)).length
  return section.bullets.length + labelled
}

// --- the report ----------------------------------------------------------------

/**
 * The whole measurement, as one object. The human-readable report and the JSON
 * report print the same numbers; the JSON report is this object.
 */
const measure = () => {
  const modules = shippedModules()

  // 1. the shipped modules: their lines, their longest function, the test files
  //    that reference them and the test files that import them.
  // A data fixture under test/fixtures/ is not a test: the baseline records every
  // shipped module's path by construction, so a fixture that names a module proves
  // nothing about the module being tested. Fixtures are therefore not references.
  const testFiles = walk('test', (path) => /\.(mjs|js)$/.test(path) && !path.startsWith('test/fixtures/'))
  const moduleRows = modules.map((path) => {
    const text = readText(path)
    const lines = toLines(text)
    const longest = longestFunction(lines)
    const referencedBy = testFiles.filter((test) => readText(test).includes(path))
    const importedBy = testFiles.filter((test) =>
      importSpecifiers(readText(test)).some((specifier) => resolveSpecifier(test, specifier) === path),
    )
    return {
      path,
      lines: lines.length,
      longestFunction: longest ? { name: longest.name, span: longest.span, start: longest.start } : null,
      referencedBy,
      importedBy,
      externalImports: [
        ...new Set(
          importSpecifiers(text).filter((specifier) => !specifier.startsWith('.') && !specifier.startsWith('node:')),
        ),
      ],
      imports: importSpecifiers(text)
        .map((specifier) => resolveSpecifier(path, specifier))
        .filter((target) => target !== null && modules.includes(target)),
    }
  })

  // 2. the shipped JavaScript lines.
  const shippedLines = moduleRows.reduce((total, row) => total + row.lines, 0)

  // 3. the functions holding more than a quarter of their module.
  const heavyFunctions = []
  for (const row of moduleRows) {
    const text = readText(row.path)
    for (const span of functionSpans(toLines(text))) {
      if (4 * span.span > row.lines) {
        heavyFunctions.push({
          path: row.path,
          name: span.name,
          span: span.span,
          moduleLines: row.lines,
          share: Number((span.span / row.lines).toFixed(3)),
        })
      }
    }
  }

  // 4. the dependency edges between the shipped modules.
  const edges = []
  for (const row of moduleRows) for (const target of row.imports) edges.push({ from: row.path, to: target })
  const externalDependencies = [
    ...new Set(moduleRows.flatMap((row) => row.externalImports)),
  ].sort()

  // 5. the shipped modules no test file names.
  const modulesWithoutReference = moduleRows
    .filter((row) => row.referencedBy.length === 0)
    .map((row) => row.path)

  // 6. the craft corpus: the five language files, their bytes, their examples.
  const map = JSON.parse(readText('craft/craft-map.json'))
  const languageFiles = Object.entries(map.languages).map(([language, entry]) => ({
    language,
    path: String(entry.file).replace(/^\.\//, ''),
  }))
  const exampleBlock = (example) =>
    [example.meta, `${FENCE}${example.tag}`, ...example.code, FENCE].join('\n')
  const corpusFiles = languageFiles.map(({ language, path }) => {
    const text = readText(path)
    const examples = parseExamples(text)
    const blocks = examples.map(exampleBlock)
    return {
      language,
      path,
      bytes: readBytes(path).length,
      examples: examples.length,
      exampleChars: blocks.reduce((total, block) => total + block.length, 0),
      longestExampleChars: blocks.length === 0 ? 0 : Math.max(...blocks.map((block) => block.length)),
      longestExampleLines: examples.length === 0 ? 0 : Math.max(...examples.map((example) => example.code.length)),
    }
  })
  const corpusTotal = corpusFiles.reduce((total, file) => total + file.bytes, 0)
  const corpusDelta = corpusTotal - CORPUS_ADVISORY_CAP

  // 7. the craft rules per section: the sections, and the thinnest by bullets.
  const rulesPerSection = corpusFiles.map(({ language, path }) => {
    const sections = parseSections(readText(path))
    const ruleSections = sections.filter((section) => !isPreamble(section))
    const thinnest = [...ruleSections]
      .sort((a, b) => a.bullets.length - b.bullets.length || a.number - b.number)
      .slice(0, 3)
      .map((section) => ({ number: section.number, title: section.title, bullets: section.bullets.length }))
    return {
      language,
      path,
      sections: sections.length,
      ruleSections: ruleSections.length,
      bullets: ruleSections.reduce((total, section) => total + section.bullets.length, 0),
      thinnest,
    }
  })

  // 8. the craft topics without an addressable rule.
  //    A topic is addressable when the corpus carries a rule for it: for a
  //    delivery-table topic, every language file carries each named section and
  //    each such section carries at least one rule; for a shared-craft section,
  //    the section itself carries at least one rule. The shared craft's
  //    sections are topics too, and the delivery table does not carry them, so
  //    the runtime cannot deliver them by topic.
  const sectionNumbers = languageFiles.map(({ path }) =>
    new Set(parseSections(readText(path)).map((section) => section.number)),
  )
  const ruleCountsBySection = languageFiles.map(({ path }) => {
    const counts = new Map()
    for (const section of parseSections(readText(path))) counts.set(section.number, ruleCount(section))
    return counts
  })
  const topics = Object.entries(map.topics).map(([name, entry]) => {
    const wanted = entry.sections ?? []
    const missing = wanted.filter((number) => sectionNumbers.some((numbers) => !numbers.has(number)))
    const empty = wanted.filter((number) => ruleCountsBySection.some((counts) => (counts.get(number) ?? 0) === 0))
    return { name, sections: wanted, missing, empty, addressable: missing.length === 0 && empty.length === 0 }
  })
  const sharedSections = parseSections(readText('skills/swarm-engineering/shared.md'))
    .filter((section) => !isPreamble(section))
    .map((section) => ({
      name: `shared#${section.number}`,
      sections: [section.number],
      missing: [],
      empty: ruleCount(section) === 0 ? [section.number] : [],
      addressable: ruleCount(section) > 0,
    }))
  const allTopics = [...topics, ...sharedSections]
  const topicsWithoutRule = allTopics.filter((topic) => !topic.addressable)
  const documentsAddressableAtRuntime = {
    addressable: languageFiles.length,
    total: languageFiles.length + 1,
    notAddressable: ['skills/swarm-engineering/shared.md'],
  }

  return {
    methods: {
      shippedSet:
        "package.json's `files` list, expanded; a shipped module is a .js or .mjs file under one of those entries; the test/ subtree is excluded (a test is not a module)",
      lineCount:
        "the file's lines: the text split on LF with CRLF normalised and one trailing empty segment dropped, so a file ending in a newline does not gain a line",
      functionSpan:
        "from a top-level function declaration's line to the line before the next top-level function declaration; the last one runs to the end of the file; a declaration is a line at column 0 that opens a function; a module whose functions are all arrow constants has no measured function",
      reference:
        "a file under test/ whose text contains the module's repository-relative path; a data fixture under test/fixtures/ is not a reference — it names every shipped module by construction — and a mention in a string counts, which is a weak spot and is printed as such",
      import: "a static import or re-export specifier in that file which resolves to the module",
      corpusBytes: "the file's bytes on disk, UTF-8, exactly as stored",
      craftCounts:
        "the section counts come from the repository's craft parser; the bullet counts count rule bullets only; a section's rules are its bullets plus its labelled rule paragraphs (`**The principle.** ...`), which is how the shared craft states them; the example character counts count the example block as the file carries it (its description, its fence, its code), the same way test/craft-examples.test.mjs counts it",
      craftExcluded:
        "the 'How to use this file' preamble is excluded from the thinnest-section list and from the topic count; headings and prose are not bullets; the fence lines are not example code",
      caps: `the advisory corpus cap is ${CORPUS_ADVISORY_CAP} bytes (G7, demoted to advisory in round G10); the example caps are the craft gate's (${EXAMPLE_CAPS.perFile} per file, ${EXAMPLE_CAPS.perExampleLines} lines, ${EXAMPLE_CAPS.perExampleChars} characters per example, ${EXAMPLE_CAPS.perFileChars} characters per file)`,
    },
    shippedModules: moduleRows,
    shippedLines,
    shippedModuleCount: moduleRows.length,
    heavyFunctions,
    dependencyEdges: edges,
    externalDependencies,
    modulesWithoutReference,
    corpus: {
      files: corpusFiles,
      total: corpusTotal,
      cap: CORPUS_ADVISORY_CAP,
      delta: corpusDelta,
      status: corpusDelta <= 0 ? `under the advisory cap by ${-corpusDelta} bytes` : `over the advisory cap by ${corpusDelta} bytes`,
    },
    rulesPerSection,
    topics: {
      total: allTopics.length,
      addressable: allTopics.filter((topic) => topic.addressable).length,
      withoutAddressableRule: topicsWithoutRule.map((topic) => topic.name),
      deliveryTableTopics: topics.length,
      sharedTopics: sharedSections.length,
    },
    documentsAddressableAtRuntime,
    notMeasured: [
      'complexity',
      'coverage percentage',
      'performance',
      'bundle size',
      'behavioural health',
      'the correctness of the examples in languages Node cannot run',
      "the runtime behaviour of the graph's five answers",
    ],
  }
}

// --- the two reports -------------------------------------------------------------

const pad = (value, width) => String(value).padEnd(width)
const padLeft = (value, width) => String(value).padStart(width)

const report = (data) => {
  const out = []
  out.push("THE PLUGIN'S HEALTH — counts only")
  out.push(`Repository: ${ROOT}`)
  out.push('Measured: the tree as it is. The instrument writes nothing, runs nothing and ranks nothing.')
  out.push('')
  out.push('METHODS')
  for (const [name, text] of Object.entries(data.methods)) out.push(`  ${pad(name, 13)} ${text}`)
  out.push('')
  out.push(`1. SHIPPED MODULES (${data.shippedModuleCount})`)
  for (const row of data.shippedModules) {
    const longest = row.longestFunction ? `${row.longestFunction.name} (${row.longestFunction.span} lines, from line ${row.longestFunction.start})` : 'none measured'
    const referenced = row.referencedBy.length === 0 ? '— no file under test/ names it' : row.referencedBy.join(', ')
    const imported = row.importedBy.length === 0 ? '—' : row.importedBy.join(', ')
    out.push(`  ${row.path} — ${row.lines} lines; longest function ${longest}`)
    out.push(`      referenced by: ${referenced}`)
    out.push(`      imported by:   ${imported}`)
  }
  out.push('')
  out.push(`2. SHIPPED JAVASCRIPT LINES: ${data.shippedLines} lines across ${data.shippedModuleCount} modules`)
  out.push('')
  out.push(`3. FUNCTIONS HOLDING MORE THAN A QUARTER OF A MODULE: ${data.heavyFunctions.length}`)
  for (const fn of data.heavyFunctions) {
    out.push(`  ${pad(`${fn.path}:${fn.name}`, 44)} ${padLeft(fn.span, 5)} of ${padLeft(fn.moduleLines, 5)} lines (${Math.round(fn.share * 100)}%)`)
  }
  out.push('')
  out.push(`4. DEPENDENCY EDGES: ${data.dependencyEdges.length} edges between shipped modules; external dependencies: ${data.externalDependencies.length}`)
  for (const edge of data.dependencyEdges) out.push(`  ${edge.from} -> ${edge.to}`)
  if (data.externalDependencies.length === 0) out.push('  (no external dependency: every import is a relative path or a node: builtin)')
  out.push('')
  out.push(`5. SHIPPED MODULES WITH NO TEST REFERENCE: ${data.modulesWithoutReference.length}`)
  if (data.modulesWithoutReference.length === 0) out.push('  (every shipped module is named by a file under test/)')
  for (const path of data.modulesWithoutReference) out.push(`  ${path}`)
  out.push('')
  out.push('6. CRAFT CORPUS')
  out.push(`  ${pad('language', 12)} ${padLeft('bytes', 7)} ${padLeft('examples', 10)} ${padLeft('example chars', 14)} ${padLeft('longest example', 16)}`)
  for (const file of data.corpus.files) {
    out.push(
      `  ${pad(file.language, 12)} ${padLeft(file.bytes, 7)} ${padLeft(`${file.examples}/${EXAMPLE_CAPS.perFile}`, 10)} ${padLeft(`${file.exampleChars}/${EXAMPLE_CAPS.perFileChars}`, 14)} ${padLeft(`${file.longestExampleChars}c ${file.longestExampleLines}l`, 16)}`,
    )
  }
  out.push(`  corpus total: ${data.corpus.total} bytes; the advisory cap: ${data.corpus.cap} bytes; the delta: ${data.corpus.delta} bytes — ${data.corpus.status}`)
  out.push('')
  out.push('7. CRAFT RULES PER SECTION')
  for (const file of data.rulesPerSection) {
    out.push(`  ${pad(file.language, 12)} sections: ${padLeft(file.sections, 3)} (${file.ruleSections} rule sections), bullets: ${padLeft(file.bullets, 4)}`)
    for (const section of file.thinnest) out.push(`      thinnest: §${section.number} ${section.title} — ${section.bullets} bullets`)
  }
  out.push('')
  out.push(`8. CRAFT TOPICS WITHOUT AN ADDRESSABLE RULE: ${data.topics.withoutAddressableRule.length} of ${data.topics.total}`)
  out.push(`  topics: ${data.topics.deliveryTableTopics} delivery-table rows + ${data.topics.sharedTopics} shared-craft sections`)
  for (const name of data.topics.withoutAddressableRule) out.push(`  ${name}`)
  if (data.topics.withoutAddressableRule.length === 0) out.push('  (every topic resolves to a corpus section that carries a rule)')
  out.push(`  craft documents addressable at runtime: ${data.documentsAddressableAtRuntime.addressable} of ${data.documentsAddressableAtRuntime.total} — not addressable: ${data.documentsAddressableAtRuntime.notAddressable.join(', ')}`)
  out.push('')
  out.push('9. NOT MEASURED')
  out.push(`  ${data.notMeasured.join(', ')}.`)
  return out.join('\n')
}

// --- the entry point ---------------------------------------------------------------

const flags = process.argv.slice(2)
const unknown = flags.filter((flag) => flag !== '--json')
if (unknown.length > 0) {
  process.stderr.write(`health: unknown flag(s): ${unknown.join(', ')}\nhealth: the only flag is --json\n`)
  process.exit(2)
}

const data = measure()
if (flags.includes('--json')) process.stdout.write(`${JSON.stringify(data, null, 2)}\n`)
else process.stdout.write(`${report(data)}\n`)
