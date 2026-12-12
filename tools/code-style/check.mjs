#!/usr/bin/env node
/**
 * The style measurement: it measures a tree against the style rules the
 * corpus carries, and it reports what it did not measure.
 *
 * The rules are not this file's.  `rules.mjs` holds the table, and the
 * corpus under `skills/swarm-engineering/languages/` holds the sentences the
 * table quotes.  Every run re-reads the corpus and refuses to measure
 * anything if a rule has moved (design §3).
 *
 *   node tools/code-style/check.mjs <path> [<path>…] [--json] [--help]
 *
 *   exit 0  measured, and nothing was found
 *   exit 1  measured, and something was found
 *   exit 2  refused: bad arguments, a missing path, an unreadable corpus,
 *           or a rule that has moved
 *
 * The tool writes no file, anywhere: it reads a tree and prints a report.
 *
 * The measurement runs in two passes.  The text pass (`detectors.mjs`) decides
 * the clauses a line's shape carries.  The semantic pass (`semantic.mjs`) asks
 * the compiler, through the plugin's LSP provider, what a declaration is: the
 * comment that belongs to it, the kind of thing it is, whether its docstring
 * is true.  A compiler that refuses is a fact about the measurement and not a
 * crash: the refusal travels on with the file it belongs to, and the report
 * says which oracle decided what.
 */

import { readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, extname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

import { LANGUAGES, NOT_DECIDED, RULES, loadCorpus, verifyAnchors } from './rules.mjs'
import { detect } from './detectors.mjs'
import { measureSemantics } from './semantic.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const DEFAULT_ROOT = resolve(HERE, '..', '..')
const CORPUS_LABEL = 'skills/swarm-engineering'

/** The languages the corpus does not carry, for the not-measured report. */
const OTHER_LANGUAGES = {
  '.js': 'JavaScript',
  '.jsx': 'JavaScript',
  '.mjs': 'JavaScript',
  '.cjs': 'JavaScript',
  '.php': 'PHP',
  '.rb': 'Ruby',
  '.cs': 'C#',
  '.c': 'C',
  '.h': 'C',
  '.cpp': 'C++',
  '.hpp': 'C++',
  '.sh': 'Shell',
  '.bash': 'Shell',
  '.kt': 'Kotlin',
  '.swift': 'Swift',
  '.scala': 'Scala',
  '.dart': 'Dart',
  '.ex': 'Elixir',
  '.erl': 'Erlang',
  '.lua': 'Lua',
  '.pl': 'Perl',
  '.r': 'R',
}

/**
 * The directories that hold no source.  The walk does not enter them: what is
 * inside them is a build's output, a dependency or a version control's
 * bookkeeping, never the source the measurement is about.
 */
const SKIP_DIRECTORIES = new Set([
  '__pycache__',
  '.venv',
  '.git',
  'node_modules',
  '.pytest_cache',
])

/** The files that hold no source: the walk does not collect them. */
const SKIP_EXTENSIONS = new Set(['.pyc'])

function stderr(text) {
  process.stderr.write(`${text}\n`)
}

function stdout(text) {
  process.stdout.write(`${text}\n`)
}

function usage() {
  stderr(
    [
      'usage: node tools/code-style/check.mjs <path> [<path>…] [--json] [--help]',
      '',
      '  <path>     a file or a directory to measure',
      '  --json     print one JSON document instead of the text report',
      '  --help     print this usage',
      '',
      'exit 0  measured, and nothing was found',
      'exit 1  measured, and something was found',
      'exit 2  refused: bad arguments, a missing path, an unreadable corpus,',
      '        or a rule that has moved',
    ].join('\n'),
  )
}

function parseArgs(argv) {
  const paths = []
  const options = { json: false, help: false, error: null }
  let literal = false
  for (const arg of argv) {
    if (literal) {
      paths.push(arg)
      continue
    }
    if (arg === '--') {
      literal = true
      continue
    }
    if (arg === '--json') {
      options.json = true
      continue
    }
    if (arg === '--help' || arg === '-h') {
      options.help = true
      continue
    }
    if (arg.startsWith('-') && arg !== '-') {
      options.error = `unknown option: ${arg}`
      options.paths = paths
      return options
    }
    paths.push(arg)
  }
  options.paths = paths
  return options
}

/** The path as the report shows it: relative to the working directory. */
function displayPath(absolute) {
  const rel = relative(process.cwd(), absolute)
  const text = rel === '' ? absolute : rel
  return text.split(sep).join('/')
}

function countLines(text) {
  const lines = text.split(/\r\n|\n|\r/)
  if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop()
  return lines.length
}

function languageFor(path) {
  const extension = extname(path).toLowerCase()
  for (const [language, spec] of Object.entries(LANGUAGES)) {
    if (spec.extensions.includes(extension)) return language
  }
  return null
}

function reasonFor(path) {
  const language = OTHER_LANGUAGES[extname(path).toLowerCase()]
  return language
    ? `the corpus carries no rule set for ${language}`
    : 'the corpus carries no rule set for this file type'
}

/**
 * The files under `root`, one level deep at a time.
 *
 * The directories that hold no source and the files that hold no source are
 * not collected: the measurement is about the source, and a name it does not
 * measure is a name the report must not carry.
 */
function collectFiles(root, out, depth) {
  if (depth > 12) return
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const full = join(root, entry.name)
    if (entry.isDirectory()) {
      if (SKIP_DIRECTORIES.has(entry.name)) continue
      collectFiles(full, out, depth + 1)
      continue
    }
    if (entry.isFile()) {
      if (SKIP_EXTENSIONS.has(extname(entry.name).toLowerCase())) continue
      out.push(full)
      continue
    }
    let stats
    try {
      stats = statSync(full)
    } catch {
      continue
    }
    if (stats.isDirectory()) {
      if (SKIP_DIRECTORIES.has(entry.name)) continue
      collectFiles(full, out, depth + 1)
    } else if (stats.isFile()) {
      if (SKIP_EXTENSIONS.has(extname(entry.name).toLowerCase())) continue
      out.push(full)
    }
  }
}

function collectTargets(paths) {
  const files = []
  const missing = []
  for (const target of paths) {
    const absolute = resolve(process.cwd(), target)
    let stats
    try {
      stats = statSync(absolute)
    } catch {
      missing.push(target)
      continue
    }
    if (stats.isDirectory()) collectFiles(absolute, files, 0)
    else files.push(absolute)
  }
  return { files, missing }
}

/** The findings of every measured file, grouped by the rule they answer to. */
function groupFindings(measured) {
  const groups = new Map()
  for (const file of measured) {
    for (const finding of file.findings) {
      if (!groups.has(finding.ruleId)) {
        const rule = RULES.find((entry) => entry.id === finding.ruleId)
        groups.set(finding.ruleId, {
          ruleId: finding.ruleId,
          text: rule ? rule.text : '',
          locations: [],
        })
      }
      groups.get(finding.ruleId).locations.push({ ...finding, path: file.path })
    }
  }
  const order = new Map(RULES.map((rule, index) => [rule.id, index]))
  return [...groups.values()].sort(
    (a, b) => (order.get(a.ruleId) ?? 0) - (order.get(b.ruleId) ?? 0),
  )
}

function corpusDescription() {
  const languages = Object.keys(LANGUAGES)
  const sections = [...new Set(Object.values(LANGUAGES).map((spec) => spec.section))].sort(
    (a, b) => a - b,
  )
  const label = sections.length === 1 ? `section ${sections[0]}` : `sections ${sections.join(', ')}`
  return { root: CORPUS_LABEL, languages, sections, label }
}

function buildReport(targets, measured, notMeasured, groups, oracles = [], refused = []) {
  const totalLines = measured.reduce((sum, file) => sum + file.lines, 0)
  const findings = groups.reduce((sum, group) => sum + group.locations.length, 0)
  return {
    target: targets.join(', '),
    corpus: corpusDescription(),
    measured: measured.map((file) => ({
      path: file.path,
      language: file.language,
      lines: file.lines,
    })),
    findings: groups.map((group) => ({
      ruleId: group.ruleId,
      text: group.text,
      locations: group.locations.map((location) => ({
        path: location.path,
        line: location.line,
        column: location.column,
        message: location.message,
        oracle: location.oracle ?? 'text',
      })),
    })),
    refused: refused.map((entry) => ({ path: entry.path, reason: entry.reason })),
    oracles: oracles.map((oracle) => ({
      language: oracle.language,
      oracle: oracle.oracle,
      ...(oracle.reason === undefined ? {} : { reason: oracle.reason }),
    })),
    notMeasured: {
      files: notMeasured,
      rules: NOT_DECIDED.map((rule) => ({ id: rule.id, text: rule.text, reason: rule.reason })),
    },
    counts: {
      files: measured.length,
      lines: totalLines,
      findings,
      notMeasuredFiles: notMeasured.length,
      openRules: NOT_DECIDED.length,
    },
  }
}

function reportText(report) {
  const lines = []
  lines.push(`STYLE MEASUREMENT — ${report.target}`)
  lines.push('')
  lines.push(`CORPUS: ${report.corpus.root} (${report.corpus.languages.join(', ')} — ${report.corpus.label})`)
  lines.push('')
  lines.push(`MEASURED: ${report.counts.files} files, ${report.counts.lines} lines`)
  const width = report.measured.reduce((longest, file) => Math.max(longest, file.path.length), 0)
  for (const file of report.measured) {
    lines.push(`  ${file.path.padEnd(width + 2)}${file.lines} lines`)
  }
  lines.push('')
  lines.push(`FINDINGS: ${report.counts.findings}`)
  for (const group of report.findings) {
    lines.push(`  ${group.ruleId}  ${group.text}`)
    for (const location of group.locations) {
      lines.push(`    ${location.path}:${location.line}  ${location.message}`)
    }
  }
  lines.push('')
  lines.push(`REFUSED: ${report.refused.length}`)
  for (const entry of report.refused) {
    lines.push(`  ${entry.path}  ${entry.reason}`)
  }
  lines.push('')
  lines.push('ORACLES')
  for (const oracle of report.oracles ?? []) {
    const reason = oracle.reason === undefined ? '' : `  (${oracle.reason})`
    lines.push(`  ${oracle.language}  ${oracle.oracle}${reason}`)
  }
  lines.push('')
  lines.push('NOT MEASURED')
  for (const file of report.notMeasured.files) lines.push(`  ${file.path}  ${file.reason}`)
  for (const rule of report.notMeasured.rules) {
    lines.push(`  ${rule.id}  ${rule.text}  (${rule.reason})`)
  }
  return lines.join('\n')
}

function reportDrift(drift) {
  for (const entry of drift) {
    stderr(`drift: ${entry.id}`)
    stderr(`  expected: ${entry.expected}`)
    stderr(`  found: ${entry.found === null || entry.found === undefined ? '(the corpus does not carry the rule)' : entry.found}`)
  }
  stderr('the rules moved; nothing was measured')
}

/**
 * The compiler's findings and the text pass's, in one report.
 *
 * The text finding the compiler's answer supersedes is dropped — the compiler
 * bound that declaration and said what it is — and the compiler's finding
 * takes its place.  A violation both passes see is one finding, and it names
 * the compiler as its oracle.
 *
 * @param {object[]} measured - the files the text pass measured.
 * @param {object} semantic - what the semantic pass found.
 * @returns {object[]} the files the compiler answered about that the
 *   measurement did not ask about.
 */
function mergeSemantic(measured, semantic) {
  const byPath = new Map(measured.map((file) => [file.absolutePath, file]))
  for (const drop of semantic.suppressions) {
    const file = byPath.get(drop.path)
    if (file === undefined) continue
    file.findings = file.findings.filter(
      (finding) => !(finding.ruleId === drop.ruleId && finding.line === drop.line),
    )
  }
  const extra = []
  for (const finding of semantic.findings) {
    const file = byPath.get(finding.path)
    if (file === undefined) {
      extra.push({ path: displayPath(finding.path), findings: [finding] })
      continue
    }
    const existing = file.findings.find(
      (entry) => entry.ruleId === finding.ruleId && entry.line === finding.line,
    )
    if (existing === undefined) {
      file.findings.push(finding)
      continue
    }
    existing.message = finding.message
    existing.column = finding.column
    existing.oracle = 'compiler'
  }
  return extra
}

/**
 * The workspace the measured files live in.
 * @param {string[]} paths - the paths the measurement was asked about.
 * @returns {string} the directory.
 */
function workspaceRoot(paths) {
  const first = paths[0]
  if (first === undefined) return ''
  const absolute = resolve(process.cwd(), first)
  try {
    return statSync(absolute).isDirectory() ? absolute : dirname(absolute)
  } catch {
    return dirname(absolute)
  }
}

function measureFiles(files) {
  const measured = []
  const notMeasured = []
  let failed = null
  for (const absolute of files) {
    const display = displayPath(absolute)
    const language = languageFor(absolute)
    if (!language) {
      notMeasured.push({ path: display, reason: reasonFor(absolute) })
      continue
    }
    let text
    try {
      text = readFileSync(absolute, 'utf8')
    } catch (error) {
      failed = `cannot read ${display}: ${error.message}`
      break
    }
    measured.push({
      path: display,
      absolutePath: absolute,
      language,
      lines: countLines(text),
      findings: detect(language, text, display).map((finding) => ({ ...finding, oracle: 'text' })),
    })
  }
  return { measured, notMeasured, failed }
}

/**
 * The measurement, as a program.
 *
 * @param {string[]} argv  the arguments, without the program name.
 * @param {{root?: string}} [options]  `root` is the directory that holds the
 *   corpus (`skills/`); it defaults to the plugin root the tool ships in.
 * @returns {Promise<number>} the exit code.
 */
export async function main(argv = [], { root = undefined } = {}) {
  const options = parseArgs(argv)
  if (options.help) {
    usage()
    return 0
  }
  if (options.error) {
    stderr(options.error)
    usage()
    return 2
  }
  if (options.paths.length === 0) {
    stderr('no path to measure')
    usage()
    return 2
  }
  const craftDir = root ?? process.env.STYLE_CHECK_CRAFT_DIR ?? DEFAULT_ROOT
  let corpus
  try {
    corpus = loadCorpus(craftDir)
  } catch (error) {
    stderr(error.message)
    return 2
  }
  const anchors = verifyAnchors(corpus, RULES)
  if (!anchors.ok) {
    reportDrift(anchors.drift)
    return 2
  }
  const collected = collectTargets(options.paths)
  if (collected.missing.length > 0) {
    for (const path of collected.missing) stderr(`no such path: ${path}`)
    return 2
  }
  const { measured, notMeasured, failed } = measureFiles(collected.files)
  if (failed) {
    stderr(failed)
    return 2
  }
  const semantic = await measureSemantics(measured, { workspaceRoot: workspaceRoot(options.paths) })
  const extra = mergeSemantic(measured, semantic)
  const groups = groupFindings([...measured, ...extra])
  const report = buildReport(options.paths, measured, notMeasured, groups, semantic.oracles, semantic.refused)
  stdout(options.json ? JSON.stringify(report, null, 2) : reportText(report))
  return report.counts.findings > 0 ? 1 : 0
}

const invokedDirectly =
  process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))
if (invokedDirectly) {
  process.exitCode = await main(process.argv.slice(2))
}
