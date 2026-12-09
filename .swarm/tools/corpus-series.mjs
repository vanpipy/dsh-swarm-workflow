#!/usr/bin/env node
/**
 * The series: the craft corpus's metrics at every commit that touched it.
 *
 * Every number is measured on the tree at that commit. A commit is materialised
 * into a throwaway directory (git archive, never a checkout of the working
 * tree), measured there, and the directory is thrown away. The working tree is
 * read, never written, except for the report this tool owns.
 *
 *   node .swarm/tools/corpus-series.mjs            measure, write the report, print the table
 *   node .swarm/tools/corpus-series.mjs --verify   re-measure and check every recorded row
 *   node .swarm/tools/corpus-series.mjs --json     print the rows as JSON and write nothing
 *
 * The columns are frozen in .swarm/requirements/g11-the-corpus-is-a-benchmark.md
 * ("The series' columns"): commit, date, subject, corpus bytes, rules per file,
 * topics without an addressable rule, examples, gate clauses at that commit,
 * what the commit did.
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..', '..')
const REPORT_PATH = path.join(ROOT, '.swarm', 'reports', 'g11-corpus-series.md')
const CORPUS_DIR = 'skills/swarm-engineering'
const SHARED_FILE = `${CORPUS_DIR}/shared.md`
const MAP_FILE = 'craft/craft-map.json'
const INSTRUMENT = 'tools/health.mjs'

/** The gates that hold the corpus, in the order the report lists them. */
const GATE_FILES = [
  'test/method.test.mjs',
  'test/craft-inject.test.mjs',
  'test/craft-truth.test.mjs',
  'test/craft-examples.test.mjs',
]

/** The short name a file carries in the table, so a cell stays readable. */
const SHORT_NAMES = {
  [`${CORPUS_DIR}/shared.md`]: 'shared',
  [`${CORPUS_DIR}/swarm-engineering.md`]: 'eng',
  [`${CORPUS_DIR}/developer.md`]: 'dev',
  [`${CORPUS_DIR}/tester.md`]: 'tester',
  [`${CORPUS_DIR}/reviewer.md`]: 'rev',
  [`${CORPUS_DIR}/languages/python.md`]: 'py',
  [`${CORPUS_DIR}/languages/java.md`]: 'java',
  [`${CORPUS_DIR}/languages/go.md`]: 'go',
  [`${CORPUS_DIR}/languages/typescript.md`]: 'ts',
  [`${CORPUS_DIR}/languages/rust.md`]: 'rust',
}

const SECTION_HEADING = /^##\s+(?:(\d+)\.?\s+)?(.*)$/
const RULE_BULLET = /^\*\s/
const LABELLED_RULE = /^\*\*[^*]+\*\*/
const EXAMPLE_META = /^\s*<!--\s*example:/
const FENCE = /^\s*```/
const PREAMBLE_TITLE = 'how to use this file'

// ---------------------------------------------------------------- primitives

/**
 * Run a command with its output written to a file, and nothing captured
 * through a pipe: a sandbox that forbids named pipes still allows this.
 * @param {string} command the program to run.
 * @param {string[]} args its arguments.
 * @param {string} outFile the file the output goes to.
 * @param {{cwd?: string, timeout?: number}} [options] the working directory and the timeout.
 * @returns {{exitCode: number|null}} the exit code, or null when the process was killed.
 */
function capture(command, args, outFile, options = {}) {
  const fd = fs.openSync(outFile, 'w')
  try {
    execFileSync(command, args, {
      cwd: options.cwd ?? ROOT,
      stdio: ['ignore', fd, fd],
      timeout: options.timeout ?? 300000,
    })
    return { exitCode: 0 }
  } catch (err) {
    return { exitCode: typeof err?.status === 'number' ? err.status : null }
  } finally {
    fs.closeSync(fd)
  }
}

/**
 * The file's text with CRLF normalised, as the instrument reads it.
 * @param {string} file the absolute path.
 * @returns {string} the text.
 */
function readText(file) {
  return fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
}

/**
 * The text as lines, with one trailing empty segment dropped.
 * @param {string} text the text.
 * @returns {string[]} the lines.
 */
function toLines(text) {
  const lines = text.split('\n')
  if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop()
  return lines
}

/**
 * The numbered sections of a craft file, with the rule bullets and the
 * labelled rule paragraphs each one carries. Fenced code is not prose and is
 * not counted.
 * @param {string} text the file's text.
 * @returns {{number: number|null, title: string, bullets: string[], labelled: number, rules: number}[]} the sections.
 */
function parseSections(text) {
  const sections = []
  let current = null
  let inFence = false
  for (const line of toLines(text)) {
    if (FENCE.test(line)) {
      inFence = !inFence
      continue
    }
    if (inFence) continue
    const heading = SECTION_HEADING.exec(line)
    if (heading) {
      current = {
        number: heading[1] ? Number(heading[1]) : null,
        title: heading[2].trim(),
        bullets: [],
        labelled: 0,
        rules: 0,
      }
      sections.push(current)
      continue
    }
    if (!current) continue
    if (RULE_BULLET.test(line)) current.bullets.push(line)
    if (LABELLED_RULE.test(line)) current.labelled += 1
  }
  for (const section of sections) section.rules = section.bullets.length + section.labelled
  return sections
}

/**
 * The worked examples a craft file carries: a meta line and the fenced block
 * below it. The character count is the block as the file carries it, the same
 * way the instrument counts it.
 * @param {string} text the file's text.
 * @returns {{meta: string, tag: string, code: string[], chars: number}[]} the examples.
 */
function parseExamples(text) {
  const lines = toLines(text)
  const examples = []
  for (let i = 0; i < lines.length; i += 1) {
    if (!EXAMPLE_META.test(lines[i])) continue
    const opening = /^\s*```(\S*)\s*$/.exec(lines[i + 1] ?? '')
    if (!opening) continue
    const code = []
    let j = i + 2
    while (j < lines.length && !FENCE.test(lines[j])) {
      code.push(lines[j])
      j += 1
    }
    const block = [lines[i], `\`\`\`${opening[1]}`, ...code, '```']
    examples.push({ meta: lines[i], tag: opening[1], code, chars: block.join('\n').length })
    i = j
  }
  return examples
}

/**
 * Every file under a directory, as repository-relative POSIX paths, sorted.
 * @param {string} root the repository root.
 * @param {string} relative the directory, relative to the root.
 * @returns {string[]} the paths.
 */
function walkFiles(root, relative) {
  const absolute = path.join(root, relative)
  if (!fs.existsSync(absolute)) return []
  const found = []
  const stack = ['']
  while (stack.length > 0) {
    const current = stack.pop()
    for (const entry of fs.readdirSync(path.join(absolute, current), { withFileTypes: true })) {
      const next = current === '' ? entry.name : `${current}/${entry.name}`
      if (entry.isDirectory()) stack.push(next)
      else found.push(next)
    }
  }
  return found.map((rel) => `${relative}/${rel}`).sort()
}

/**
 * Unpack a tar archive. `git archive` writes a plain ustar stream; the paths
 * in it are repository-relative, and a path that would escape the target
 * directory is refused rather than written.
 * @param {Buffer} buffer the archive.
 * @param {string} destination the directory to unpack into.
 * @returns {number} the number of files written.
 */
function extractTar(buffer, destination) {
  let offset = 0
  let written = 0
  let longName = null
  const root = path.resolve(destination)
  while (offset + 512 <= buffer.length) {
    const header = buffer.subarray(offset, offset + 512)
    if (header.every((byte) => byte === 0)) break
    const name = header.subarray(0, 100).toString('utf8').replace(/\0.*$/, '')
    const prefix = header.subarray(345, 500).toString('utf8').replace(/\0.*$/, '')
    const size = parseInt(header.subarray(124, 136).toString('ascii').replace(/\0.*$/, '').trim(), 8) || 0
    const type = String.fromCharCode(header[156] || 48)
    const start = offset + 512
    const data = buffer.subarray(start, start + size)
    offset = start + Math.ceil(size / 512) * 512
    if (type === 'L') {
      longName = data.toString('utf8').replace(/\0.*$/, '')
      continue
    }
    if (type === 'x' || type === 'g') continue
    if (type !== '0' && type !== '\0' && type !== '7') continue
    const full = longName ?? (prefix ? `${prefix}/${name}` : name)
    longName = null
    const target = path.resolve(root, full)
    if (target !== root && !target.startsWith(root + path.sep)) {
      throw new Error(`the archive names a path outside the workspace: ${full}`)
    }
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, data)
    written += 1
  }
  return written
}

// ------------------------------------------------------------------ the tree

/**
 * The corpus as it stands in a tree: the files, their bytes, their rules, their
 * examples, the topics without an addressable rule and the gates' clause counts.
 * @param {string} tree the directory holding the tree.
 * @returns {object} the measurement.
 */
function measureTree(tree) {
  const files = walkFiles(tree, CORPUS_DIR).map((rel) => {
    const absolute = path.join(tree, rel)
    const text = readText(absolute)
    const sections = parseSections(text)
    const ruleSections = sections.filter((section) => section.title.toLowerCase() !== PREAMBLE_TITLE)
    const examples = parseExamples(text)
    const thinnest = [...ruleSections].sort((a, b) => a.rules - b.rules || (a.number ?? 0) - (b.number ?? 0))[0]
    return {
      path: rel,
      bytes: fs.statSync(absolute).size,
      sections: sections.length,
      ruleSections: ruleSections.length,
      bullets: sections.reduce((n, section) => n + section.bullets.length, 0),
      labelled: sections.reduce((n, section) => n + section.labelled, 0),
      rules: sections.reduce((n, section) => n + section.rules, 0),
      thinnest: thinnest ? { number: thinnest.number, title: thinnest.title, rules: thinnest.rules } : null,
      examples: examples.length,
      exampleChars: examples.reduce((n, example) => n + example.chars, 0),
      longestExampleChars: examples.reduce((n, example) => Math.max(n, example.chars), 0),
    }
  })
  const languageFiles = files.filter((file) => file.path.startsWith(`${CORPUS_DIR}/languages/`))
  return {
    files,
    corpusBytes: files.reduce((n, file) => n + file.bytes, 0),
    languageBytes: languageFiles.reduce((n, file) => n + file.bytes, 0),
    languageFiles: languageFiles.length,
    topics: measureTopics(tree, files),
    gates: measureGates(tree),
  }
}

/**
 * The topics that do not resolve to a section carrying a rule: the delivery
 * table of `craft/craft-map.json` and the numbered sections of `shared.md`.
 * Where the map does not exist at that commit the delivery topics cannot be
 * measured, and that is said rather than reported as a zero.
 * @param {string} tree the directory holding the tree.
 * @param {{path: string}[]} files the corpus files, already measured.
 * @returns {object} the topic measurement.
 */
function measureTopics(tree, files) {
  const mapPath = path.join(tree, MAP_FILE)
  const sharedPath = path.join(tree, SHARED_FILE)
  const sharedSections = fs.existsSync(sharedPath)
    ? parseSections(readText(sharedPath)).filter((section) => section.title.toLowerCase() !== PREAMBLE_TITLE)
    : []
  const sharedTopics = sharedSections.map((section) => ({
    name: `shared#${section.number}`,
    addressable: section.rules > 0,
  }))
  if (!fs.existsSync(mapPath)) {
    return {
      available: false,
      total: sharedTopics.length,
      without: sharedTopics.filter((topic) => !topic.addressable).map((topic) => topic.name),
      deliveryCount: 0,
      sharedCount: sharedTopics.length,
    }
  }
  const map = JSON.parse(readText(mapPath))
  const languages = Object.values(map.languages ?? {}).map((entry) => entry.file.replace(/^\.\//, ''))
  const perLanguage = languages.map((rel) => {
    const absolute = path.join(tree, rel)
    if (!fs.existsSync(absolute)) return { rel, numbers: new Set(), counts: new Map() }
    const sections = parseSections(readText(absolute))
    return {
      rel,
      numbers: new Set(sections.map((section) => section.number)),
      counts: new Map(sections.map((section) => [section.number, section.rules])),
    }
  })
  const delivery = Object.entries(map.topics ?? {}).map(([name, entry]) => {
    const sections = entry.sections ?? []
    const missing = sections.filter((number) => perLanguage.some((language) => !language.numbers.has(number)))
    const empty = sections.filter((number) => perLanguage.some((language) => (language.counts.get(number) ?? 0) === 0))
    return { name, addressable: missing.length === 0 && empty.length === 0 }
  })
  const all = [...delivery, ...sharedTopics]
  return {
    available: true,
    total: all.length,
    without: all.filter((topic) => !topic.addressable).map((topic) => topic.name),
    deliveryCount: delivery.length,
    sharedCount: sharedTopics.length,
  }
}

/**
 * The clauses the corpus gates run at that commit, measured by running each
 * gate in that commit's tree. A gate that does not exist at that commit is
 * reported as absent; a gate that cannot run is reported as it was.
 * @param {string} tree the directory holding the tree.
 * @returns {{gate: string, present: boolean, clauses: number|null, method: string, exitCode: number|null}[]} the gates.
 */
function measureGates(tree) {
  const gates = []
  for (const rel of GATE_FILES) {
    const absolute = path.join(tree, rel)
    if (!fs.existsSync(absolute)) {
      gates.push({ gate: rel, present: false, clauses: null, method: 'no gate at this commit', exitCode: null })
      continue
    }
    const outFile = path.join(tree, '.corpus-series-gate-output.txt')
    const run = capture(process.execPath, [absolute], outFile, { cwd: tree })
    const output = fs.existsSync(outFile) ? fs.readFileSync(outFile, 'utf8') : ''
    fs.rmSync(outFile, { force: true })
    const own = /SUITE CHECKS:\s*(\d+)/i.exec(output)
    const clauseLines = (output.match(/^(?:ok|not ok|PASS|FAIL)\b/gm) ?? []).length
    const clauses = own ? Number(own[1]) : clauseLines || null
    const method = own
      ? "the gate's own count"
      : clauseLines
        ? 'the clause lines it printed'
        : 'the gate printed no clause count'
    gates.push({ gate: rel, present: true, clauses, method, exitCode: run.exitCode })
  }
  return gates
}

// ------------------------------------------------------------------ the git

/**
 * Every commit that touched the corpus, oldest first.
 * @returns {{sha: string, date: string, subject: string}[]} the commits.
 */
function listCommits() {
  const logFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'corpus-series-')), 'log.txt')
  capture('git', ['log', '--reverse', '--date=short', '--format=%H|%ad|%s', '--', CORPUS_DIR], logFile)
  const commits = fs
    .readFileSync(logFile, 'utf8')
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => {
      const [sha, date, ...rest] = line.split('|')
      return { sha, date, subject: rest.join('|') }
    })
  fs.rmSync(path.dirname(logFile), { recursive: true, force: true })
  return commits
}

/**
 * Materialise a commit's tree into a throwaway directory.
 * @param {string} sha the commit.
 * @param {string} destination the directory to fill.
 * @returns {number} the number of files written.
 */
function materialise(sha, destination) {
  const tarFile = path.join(destination, 'tree.tar')
  const run = capture('git', ['archive', '--format=tar', '-o', tarFile, sha], path.join(destination, 'archive.log'))
  if (run.exitCode !== 0) throw new Error(`git archive failed for ${sha}`)
  const written = extractTar(fs.readFileSync(tarFile), destination)
  fs.rmSync(tarFile, { force: true })
  fs.rmSync(path.join(destination, 'archive.log'), { force: true })
  return written
}

// ---------------------------------------------------------------- the series

/**
 * The short name a corpus file carries in the table.
 * @param {string} rel the repository-relative path.
 * @returns {string} the short name.
 */
function shortName(rel) {
  return SHORT_NAMES[rel] ?? path.basename(rel, '.md')
}

/**
 * The bullets of every corpus file, in a fixed order.
 * @param {{path: string, bullets: number}[]} files the measured files.
 * @returns {Record<string, number>} the bullets per file.
 */
function bulletsByFile(files) {
  const order = Object.keys(SHORT_NAMES)
  const sorted = [...files].sort((a, b) => {
    const ai = order.indexOf(a.path)
    const bi = order.indexOf(b.path)
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi)
  })
  const out = {}
  for (const file of sorted) out[shortName(file.path)] = file.bullets
  return out
}

/**
 * The measured delta between two rows.
 * @param {object} previous the earlier row.
 * @param {object} row the later row.
 * @returns {string} the delta, in words a reader can check.
 */
function describeDelta(previous, row) {
  const signed = (n) => (n > 0 ? `+${n}` : `${n}`)
  const bullets = (r) => Object.values(r.bulletsByFile).reduce((a, b) => a + b, 0)
  const parts = [
    `${signed(row.corpusBytes - previous.corpusBytes)} B of corpus`,
    `${signed(row.languageBytes - previous.languageBytes)} B of language`,
    `${signed(bullets(row) - bullets(previous))} rule bullets`,
    `${signed(row.examples.total - previous.examples.total)} examples`,
  ]
  const before = previous.gates.filter((gate) => gate.present).map((gate) => gate.gate).join(' ')
  const after = row.gates.filter((gate) => gate.present).map((gate) => gate.gate).join(' ')
  if (before !== after) parts.push(`the gates at this commit: ${after || 'none'}`)
  else parts.push(`${signed(row.gateClauses - previous.gateClauses)} gate clauses`)
  if (row.topics.available !== previous.topics.available) {
    parts.push(row.topics.available ? 'the delivery map arrives' : 'the delivery map is gone')
  } else if (row.topics.available) {
    parts.push(`topics without a rule: ${previous.topics.without.length} → ${row.topics.without.length}`)
  }
  return parts.join('; ')
}

/**
 * Measure every commit that touched the corpus.
 * @returns {object[]} the rows, oldest first.
 */
function buildRows() {
  const rows = []
  let previous = null
  for (const commit of listCommits()) {
    const workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'corpus-series-'))
    try {
      materialise(commit.sha, workspace)
      const measured = measureTree(workspace)
      const row = {
        commit: commit.sha.slice(0, 7),
        sha: commit.sha,
        date: commit.date,
        subject: commit.subject,
        corpusBytes: measured.corpusBytes,
        languageBytes: measured.languageBytes,
        bulletsByFile: bulletsByFile(measured.files),
        topics: measured.topics,
        examples: {
          total: measured.files.reduce((n, file) => n + file.examples, 0),
          byFile: Object.fromEntries(measured.files.map((file) => [shortName(file.path), file.examples])),
        },
        gates: measured.gates,
        gateClauses: measured.gates.reduce((n, gate) => n + (gate.clauses ?? 0), 0),
        files: measured.files.map((file) => ({
          path: file.path,
          bytes: file.bytes,
          sections: file.sections,
          ruleSections: file.ruleSections,
          bullets: file.bullets,
          labelled: file.labelled,
          rules: file.rules,
          thinnest: file.thinnest,
          examples: file.examples,
          exampleChars: file.exampleChars,
          longestExampleChars: file.longestExampleChars,
        })),
      }
      row.delta = previous === null ? 'the corpus’s first commit' : describeDelta(previous, row)
      rows.push(row)
      previous = row
    } finally {
      fs.rmSync(workspace, { recursive: true, force: true })
    }
  }
  return rows
}

/**
 * The instrument's own numbers for the tree as it is, parsed from the output
 * it prints.
 * @returns {object|null} the instrument's numbers, or null when it did not run.
 */
function runInstrument() {
  const absolute = path.join(ROOT, INSTRUMENT)
  if (!fs.existsSync(absolute)) return null
  const outFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'corpus-series-')), 'instrument.txt')
  const run = capture(process.execPath, [absolute], outFile, { cwd: ROOT })
  const output = fs.existsSync(outFile) ? fs.readFileSync(outFile, 'utf8') : ''
  fs.rmSync(path.dirname(outFile), { recursive: true, force: true })
  if (run.exitCode !== 0) return null
  const corpus = {}
  const corpusLine = /^\s*(\w+)\s+(\d+)\s+(\d+)\/(\d+)\s+(\d+)\/(\d+)\s+(\d+)c\s+(\d+)l/gm
  for (const match of output.matchAll(corpusLine)) {
    corpus[match[1]] = {
      bytes: Number(match[2]),
      examples: Number(match[3]),
      exampleChars: Number(match[5]),
      longestExampleChars: Number(match[7]),
      longestExampleLines: Number(match[8]),
    }
  }
  const total = /corpus total:\s*(\d+)\s*bytes/i.exec(output)
  const sections = {}
  const thinnest = {}
  let current = null
  for (const line of output.split('\n')) {
    const file = /^\s*(\w+)\s+sections:\s+(\d+)\s+\((\d+)\s+rule sections\),\s+bullets:\s+(\d+)/.exec(line)
    if (file) {
      current = file[1]
      sections[current] = { sections: Number(file[2]), ruleSections: Number(file[3]), bullets: Number(file[4]) }
      continue
    }
    const thin = /^\s*thinnest:\s*§(\d+)\s+(.+?)\s+—\s+(\d+)\s+bullets/.exec(line)
    if (thin && current && !thinnest[current]) {
      thinnest[current] = { number: Number(thin[1]), title: thin[2], rules: Number(thin[3]) }
    }
  }
  const topics = /CRAFT TOPICS WITHOUT AN ADDRESSABLE RULE:\s*(\d+)\s+of\s+(\d+)/i.exec(output)
  return {
    corpus,
    corpusTotal: total ? Number(total[1]) : null,
    sections,
    thinnest,
    topics: topics ? { without: Number(topics[1]), total: Number(topics[2]) } : null,
  }
}

// --------------------------------------------------------------- the report

/**
 * A number with a space between the thousands.
 * @param {number} n the number.
 * @returns {string} the grouped number.
 */
function group(n) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
}

/**
 * A number with its sign.
 * @param {number} n the number.
 * @returns {string} the signed number.
 */
function signed(n) {
  return n > 0 ? `+${n}` : `${n}`
}

/**
 * The cell that holds the corpus's bytes.
 * @param {object} row the row.
 * @returns {string} the cell.
 */
function bytesCell(row) {
  return `${group(row.corpusBytes)} B total (${group(row.languageBytes)} B language)`
}

/**
 * The cell that holds the rules per file.
 * @param {object} row the row.
 * @returns {string} the cell.
 */
function rulesCell(row) {
  const parts = Object.entries(row.bulletsByFile).map(([name, count]) => `${name} ${count}`)
  return parts.length > 0 ? parts.join(' · ') : 'no corpus file'
}

/**
 * The cell that holds the topics without an addressable rule.
 * @param {object} row the row.
 * @returns {string} the cell.
 */
function topicsCell(row) {
  if (!row.topics.available) {
    const shared = row.topics.without.length
    return `no delivery map at this commit (shared: ${shared} of ${row.topics.total} without a rule)`
  }
  return `${row.topics.without.length} of ${row.topics.total}`
}

/**
 * The cell that holds the examples.
 * @param {object} row the row.
 * @returns {string} the cell.
 */
function examplesCell(row) {
  const parts = Object.entries(row.examples.byFile)
    .filter(([, count]) => count > 0)
    .map(([name, count]) => `${name} ${count}`)
  if (row.examples.total === 0) return 'none'
  return `${row.examples.total} (${parts.join(' · ')})`
}

/**
 * The cell that holds the gates' clause counts.
 * @param {object} row the row.
 * @returns {string} the cell.
 */
function gatesCell(row) {
  const parts = row.gates
    .filter((gate) => gate.present)
    .map((gate) => `${path.basename(gate.gate, '.test.mjs')} ${gate.clauses ?? 'no count'}`)
  if (parts.length === 0) return 'no gate at this commit'
  const failing = row.gates.filter((gate) => gate.present && gate.exitCode !== 0 && gate.exitCode !== null)
  const note = failing.length > 0 ? ` — ${failing.length} gate(s) exited non-zero` : ''
  return `${parts.join(' · ')} (${row.gateClauses})${note}`
}

/**
 * The rows as JSON, the way --verify reads them back.
 * @param {object[]} rows the rows.
 * @returns {string} the JSON.
 */
function rowsAsJson(rows) {
  return JSON.stringify(
    {
      version: 1,
      columns: [
        'commit',
        'date',
        'subject',
        'corpusBytes',
        'rulesPerFile',
        'topicsWithoutAnAddressableRule',
        'examples',
        'gateClauses',
        'whatTheCommitDid',
      ],
      rows: rows.map((row) => ({
        commit: row.commit,
        date: row.date,
        subject: row.subject,
        corpusBytes: row.corpusBytes,
        languageBytes: row.languageBytes,
        rulesPerFile: row.bulletsByFile,
        topicsWithoutAnAddressableRule: { available: row.topics.available, total: row.topics.total, without: row.topics.without },
        examples: row.examples,
        gates: row.gates.map((gate) => ({ gate: gate.gate, present: gate.present, clauses: gate.clauses, exitCode: gate.exitCode })),
        whatTheCommitDid: row.delta,
      })),
    },
    null,
    2,
  )
}

/**
 * Write the report.
 * @param {object[]} rows the rows.
 * @param {object} instrument the instrument's numbers, or null.
 * @param {object} working the measurement of the working tree, or null.
 */
function writeReport(rows, instrument, working) {
  const measuredOn = new Date().toISOString().slice(0, 10)
  const lines = []
  lines.push('# G11 — the series: the craft corpus’s metrics at every commit that touched it')
  lines.push('')
  lines.push('**Requirement of record:** `.swarm/requirements/g11-the-corpus-is-a-benchmark.md` G11-7 (board task-59).')
  lines.push('')
  lines.push('**Generated by** `.swarm/tools/corpus-series.mjs`. Run it to regenerate this file; run it with `--verify`')
  lines.push('to re-measure every commit and check that each recorded row still reproduces.')
  lines.push('')
  lines.push(`**Measured:** ${measuredOn}, over the ten commits that touched \`${CORPUS_DIR}/\`.`)
  lines.push('')
  lines.push('## What each column is')
  lines.push('')
  lines.push('| Column | How it is measured |')
  lines.push('| --- | --- |')
  lines.push('| commit | the short SHA of a commit that touched the corpus (`git log --reverse -- skills/swarm-engineering/`) |')
  lines.push('| date | the commit’s author date, short format |')
  lines.push('| subject | the commit’s subject line |')
  lines.push('| corpus bytes | the bytes on disk of every file under `skills/swarm-engineering/` at that commit, and the five language files’ subtotal — the number the corpus cap governs |')
  lines.push('| rules per file | the rule bullets in each corpus file (a `* ` at the start of a line, outside fenced blocks), the count `tools/health.mjs` prints as *bullets*. `swarm-engineering.md` states its rules as labelled paragraphs rather than bullets; the per-file detail counts both |')
  lines.push('| topics without an addressable rule | the delivery-table topics of `craft/craft-map.json` plus the numbered sections of `shared.md` that do not resolve to a section carrying a rule — the instrument’s §8 count. Where no map exists at that commit the delivery topics cannot be measured, and the cell says so |')
  lines.push('| examples | the worked examples each corpus file carries (`<!-- example: … -->` meta lines), per file and in total |')
  lines.push('| gate clauses at that commit | the clauses the corpus gates run at that commit, measured by running each gate in that commit’s throwaway tree |')
  lines.push('| what the commit did | the commit’s subject and the measured delta against the previous commit |')
  lines.push('')
  lines.push('Every commit is materialised into a throwaway directory with `git archive` — the same files a checkout of that')
  lines.push('commit would give, without a copy of the history — and measured there. The working tree is read, never')
  lines.push('checked out, never written; the only file this tool writes is this report.')
  lines.push('')
  lines.push('## The series')
  lines.push('')
  lines.push('| commit | date | subject | corpus bytes | rules per file | topics without an addressable rule | examples | gate clauses at that commit | what the commit did |')
  lines.push('| --- | --- | --- | --- | --- | --- | --- | --- | --- |')
  for (const row of rows) {
    lines.push(
      `| \`${row.commit}\` | ${row.date} | ${row.subject} | ${bytesCell(row)} | ${rulesCell(row)} | ${topicsCell(row)} | ${examplesCell(row)} | ${gatesCell(row)} | ${row.delta} |`,
    )
  }
  lines.push('')
  lines.push('## What the series shows')
  lines.push('')
  const first = rows[0]
  const last = rows[rows.length - 1]
  const bullets = (row) => Object.values(row.bulletsByFile).reduce((a, b) => a + b, 0)
  const exampleArrivals = rows.filter((row, index) => row.examples.total > 0 && (index === 0 || rows[index - 1].examples.total === 0))
  const failingGates = rows.flatMap((row) =>
    row.gates.filter((gate) => gate.present && gate.exitCode !== 0).map((gate) => `\`${row.commit}\` ${gate.gate}`),
  )
  lines.push(`- The corpus grew from ${group(first.corpusBytes)} B to ${group(last.corpusBytes)} B (${(last.corpusBytes / first.corpusBytes).toFixed(1)}×) over ${rows.length} commits; the five language files carry ${group(last.languageBytes)} B of the last row.`)
  lines.push(`- The rule bullets went from ${bullets(first)} to ${bullets(last)}.`)
  lines.push(`- The examples arrived in one commit — ${exampleArrivals.map((row) => `\`${row.commit}\``).join(', ') || 'none'} — and the last row carries ${last.examples.total}.`)
  lines.push(`- The gates went from ${first.gates.filter((gate) => gate.present).length} gate running ${first.gateClauses} clauses to ${last.gates.filter((gate) => gate.present).length} gates running ${last.gateClauses} clauses.`)
  lines.push(
    `- Every gate that exists at a commit exits 0: ${failingGates.length === 0 ? 'no gate failed at any of the ten commits' : `these did not: ${failingGates.join(', ')}`}.`,
  )
  lines.push('')
  lines.push('Ten rows are a record, not a trend. The series carries no correlation, no significance and no claim that a')
  lines.push('lane’s work improved; what it carries is the size of the corpus and the strength of the gates at each point')
  lines.push('in the corpus’s history, so a later reader can see what changed, and when.')
  lines.push('')
  lines.push('## The HEAD row and the instrument')
  lines.push('')
  if (instrument && working) {
    lines.push('The requirement: the HEAD row must equal the instrument’s numbers for the same day — the series and')
    lines.push('the instrument are two measurements of one tree and must agree. The instrument prints the five language')
    lines.push('files; the corpus’s other files — the shared craft, the three role methods and the skill’s own file —')
    lines.push('are not among them, so the rows below cover what the instrument measures.')
    lines.push('')
    const head = rows[rows.length - 1]
    const headFiles = Object.fromEntries(head.files.map((file) => [path.basename(file.path, '.md'), file]))
    lines.push(`| Measurement | The series’ HEAD row (\`${head.commit}\`) | \`node tools/health.mjs\` | Agree |`)
    lines.push('| --- | --- | --- | --- |')
    const names = Object.keys(instrument.corpus ?? {})
    for (const name of names) {
      const theirs = instrument.corpus[name]
      const mine = headFiles[name]
      lines.push(
        `| bytes — ${name} | ${mine ? mine.bytes : 'not measured'} | ${theirs.bytes} | ${mine && mine.bytes === theirs.bytes ? 'yes' : 'NO'} |`,
      )
    }
    lines.push(
      `| corpus total (the five language files) | ${head.languageBytes} | ${instrument.corpusTotal ?? 'not printed'} | ${instrument.corpusTotal === head.languageBytes ? 'yes' : 'NO'} |`,
    )
    for (const name of names) {
      const theirs = instrument.sections?.[name]
      const mine = headFiles[name]
      lines.push(
        `| rule bullets — ${name} | ${mine ? mine.bullets : 'not measured'} | ${theirs ? theirs.bullets : 'not printed'} | ${theirs && theirs.bullets === mine?.bullets ? 'yes' : 'NO'} |`,
      )
      const theirThin = instrument.thinnest?.[name]
      const myThin = mine?.thinnest
      lines.push(
        `| the thinnest rule section — ${name} | ${myThin ? `§${myThin.number} ${myThin.title} (${myThin.rules} rules)` : 'not measured'} | ${theirThin ? `§${theirThin.number} ${theirThin.title} (${theirThin.rules} rules)` : 'not printed'} | ${theirThin && myThin && theirThin.number === myThin.number && theirThin.rules === myThin.rules ? 'yes' : 'NO'} |`,
      )
    }
    for (const name of names) {
      const theirs = instrument.corpus[name]
      const mine = headFiles[name]
      lines.push(
        `| examples — ${name} | ${mine ? mine.examples : 'not measured'} | ${theirs.examples} | ${mine && mine.examples === theirs.examples ? 'yes' : 'NO'} |`,
      )
      lines.push(
        `| example chars — ${name} | ${mine ? mine.exampleChars : 'not measured'} | ${theirs.exampleChars} | ${mine && mine.exampleChars === theirs.exampleChars ? 'yes' : 'NO'} |`,
      )
      lines.push(
        `| longest example (chars) — ${name} | ${mine ? mine.longestExampleChars : 'not measured'} | ${theirs.longestExampleChars} | ${mine && mine.longestExampleChars === theirs.longestExampleChars ? 'yes' : 'NO'} |`,
      )
    }
    const instrumentExamples = Object.values(instrument.corpus ?? {}).reduce((n, file) => n + file.examples, 0)
    lines.push(
      `| examples (total) | ${head.examples.total} | ${instrumentExamples} | ${instrumentExamples === head.examples.total ? 'yes' : 'NO'} |`,
    )
    lines.push(
      `| topics without an addressable rule | ${head.topics.without.length} of ${head.topics.total} | ${instrument.topics ? `${instrument.topics.without} of ${instrument.topics.total}` : 'not printed'} | ${instrument.topics && instrument.topics.without === head.topics.without.length && instrument.topics.total === head.topics.total ? 'yes' : 'NO'} |`,
    )
    lines.push('')
    const same = head.corpusBytes === working.corpusBytes && head.languageBytes === working.languageBytes
    lines.push(
      `The instrument measures the tree as it is; the HEAD row measures the commit. The working tree and the commit ${same ? 'agree on the corpus bytes, so the two columns above are one tree measured twice' : 'differ: the working tree carries changes the commit does not'}.`,
    )
    lines.push('')
  } else {
    lines.push('The instrument did not run, so no cross-check was made.')
    lines.push('')
  }
  lines.push('## The gates, commit by commit')
  lines.push('')
  lines.push('Each gate is run in the commit’s throwaway tree. The clause count is the gate’s own count when it prints one')
  lines.push('(`SUITE CHECKS: N`), and otherwise the number of clause lines it prints (`ok …`). The exit code is the gate’s.')
  lines.push('')
  lines.push('| commit | gate | clauses | how the count was taken | exit code |')
  lines.push('| --- | --- | --- | --- | --- |')
  for (const row of rows) {
    for (const gate of row.gates) {
      lines.push(
        `| \`${row.commit}\` | ${gate.gate} | ${gate.present ? (gate.clauses ?? 'no count') : 'not present at this commit'} | ${gate.method} | ${gate.present ? gate.exitCode : '—'} |`,
      )
    }
  }
  lines.push('')
  lines.push('## The per-file detail, commit by commit')
  lines.push('')
  lines.push('| commit | file | bytes | rule bullets | labelled rules | rules | examples | example chars | longest example |')
  lines.push('| --- | --- | --- | --- | --- | --- | --- | --- | --- |')
  for (const row of rows) {
    for (const file of row.files) {
      lines.push(
        `| \`${row.commit}\` | ${file.path} | ${file.bytes} | ${file.bullets} | ${file.labelled} | ${file.rules} | ${file.examples} | ${file.exampleChars} | ${file.longestExampleChars} |`,
      )
    }
  }
  lines.push('')
  lines.push('## The sections of each file, commit by commit')
  lines.push('')
  lines.push('The rules per section, the way the instrument reports them: how many sections a file carries, how many of')
  lines.push('them carry a rule, and the thinnest of them. The preamble is excluded, as the instrument excludes it.')
  lines.push('')
  lines.push('| commit | file | sections | rule sections | the thinnest rule section | its rules |')
  lines.push('| --- | --- | --- | --- | --- | --- |')
  for (const row of rows) {
    for (const file of row.files) {
      const thinnest = file.thinnest
      lines.push(
        `| \`${row.commit}\` | ${file.path} | ${file.sections} | ${file.ruleSections} | ${thinnest ? `§${thinnest.number} ${thinnest.title}` : 'none'} | ${thinnest ? thinnest.rules : '—'} |`,
      )
    }
  }
  lines.push('')
  lines.push('## The rows, as the tool measured them')
  lines.push('')
  lines.push('```json series')
  lines.push(rowsAsJson(rows))
  lines.push('```')
  lines.push('')
  lines.push('## What this series does not measure')
  lines.push('')
  lines.push('- Whether a rule is **true**. The series counts rules; it does not check them.')
  lines.push('- Whether the prose is readable, or the examples correct in the languages this host cannot run.')
  lines.push('- Whether a lane does better because of any of it.')
  lines.push('- The **statistical power** of the ten rows: N is small, and the deltas are the record, not a trend.')
  lines.push('- The **clauses of a gate** are counted by running the gate, so a gate that could not run at that commit')
  lines.push('  contributes no clause count; the cell says which gates ran.')
  lines.push('')
  fs.mkdirSync(path.dirname(REPORT_PATH), { recursive: true })
  fs.writeFileSync(REPORT_PATH, `${lines.join('\n')}\n`, 'utf8')
}

// -------------------------------------------------------------------- modes

/**
 * The measured rows and the report.
 * @returns {object} everything the modes need.
 */
function collect() {
  const rows = buildRows()
  const instrument = runInstrument()
  const working = instrument ? summariseWorkingTree() : null
  return { rows, instrument, working }
}

/**
 * The working tree measured the way a commit is measured.
 * @returns {object|null} the measurement.
 */
function summariseWorkingTree() {
  const measured = measureTree(ROOT)
  const filesByName = {}
  const bulletsByName = {}
  const examplesByName = {}
  for (const file of measured.files) {
    const name = path.basename(file.path, '.md')
    filesByName[name] = file.bytes
    bulletsByName[name] = file.bullets
    examplesByName[name] = { count: file.examples, chars: file.exampleChars, longest: file.longestExampleChars }
  }
  return {
    filesByName,
    bulletsByName,
    examplesByName,
    files: Object.fromEntries(measured.files.map((file) => [shortName(file.path), file.bytes])),
    bulletsByFile: bulletsByFile(measured.files),
    corpusBytes: measured.corpusBytes,
    languageBytes: measured.languageBytes,
    topics: measured.topics,
    examples: {
      total: measured.files.reduce((n, file) => n + file.examples, 0),
      byFile: Object.fromEntries(measured.files.map((file) => [shortName(file.path), file.examples])),
    },
  }
}

/**
 * The table the tool prints.
 * @param {object[]} rows the rows.
 * @returns {string} the table.
 */
function renderTable(rows) {
  const out = []
  out.push('| commit | date | corpus bytes | rules per file | topics | examples | gate clauses |')
  out.push('| --- | --- | --- | --- | --- | --- | --- |')
  for (const row of rows) {
    out.push(
      `| \`${row.commit}\` | ${row.date} | ${bytesCell(row)} | ${rulesCell(row)} | ${topicsCell(row)} | ${examplesCell(row)} | ${gatesCell(row)} |`,
    )
  }
  return out.join('\n')
}

/**
 * Re-measure every commit and compare the result with the report.
 * @returns {number} the exit code.
 */
function verify() {
  if (!fs.existsSync(REPORT_PATH)) {
    console.error(`VERIFY FAIL: ${REPORT_PATH} does not exist; run the tool without --verify first`)
    return 1
  }
  const report = fs.readFileSync(REPORT_PATH, 'utf8')
  const block = /```json series\n([\s\S]*?)\n```/.exec(report)
  if (!block) {
    console.error('VERIFY FAIL: the report carries no machine-readable rows')
    return 1
  }
  let recorded
  try {
    recorded = JSON.parse(block[1])
  } catch (err) {
    console.error(`VERIFY FAIL: the report's rows do not parse: ${err.message}`)
    return 1
  }
  const fresh = buildRows()
  let failures = 0
  if (recorded.rows.length !== fresh.length) {
    console.error(`VERIFY FAIL: the report records ${recorded.rows.length} rows, the measurement finds ${fresh.length}`)
    failures += 1
  }
  for (const [index, row] of fresh.entries()) {
    const was = recorded.rows[index]
    if (!was) {
      console.error(`VERIFY FAIL: ${row.commit} is not in the report`)
      failures += 1
      continue
    }
    const differences = []
    if (was.commit !== row.commit) differences.push(`commit ${was.commit} → ${row.commit}`)
    if (was.date !== row.date) differences.push(`date ${was.date} → ${row.date}`)
    if (was.subject !== row.subject) differences.push(`subject changed`)
    if (was.corpusBytes !== row.corpusBytes) differences.push(`corpus bytes ${was.corpusBytes} → ${row.corpusBytes}`)
    if (was.languageBytes !== row.languageBytes) differences.push(`language bytes ${was.languageBytes} → ${row.languageBytes}`)
    if (JSON.stringify(was.rulesPerFile) !== JSON.stringify(row.bulletsByFile)) {
      differences.push(`rules per file ${JSON.stringify(was.rulesPerFile)} → ${JSON.stringify(row.bulletsByFile)}`)
    }
    if (JSON.stringify(was.topicsWithoutAnAddressableRule) !== JSON.stringify({
      available: row.topics.available,
      total: row.topics.total,
      without: row.topics.without,
    })) {
      differences.push('the topics without an addressable rule changed')
    }
    if (JSON.stringify(was.examples) !== JSON.stringify(row.examples)) differences.push('the examples changed')
    if (JSON.stringify(was.gates) !== JSON.stringify(row.gates.map((gate) => ({ gate: gate.gate, present: gate.present, clauses: gate.clauses, exitCode: gate.exitCode })))) {
      differences.push('the gate clauses changed')
    }
    if (differences.length === 0) {
      console.log(`PASS ${row.commit} ${row.date} ${row.subject}`)
    } else {
      failures += 1
      console.error(`FAIL ${row.commit}: ${differences.join('; ')}`)
    }
  }
  if (failures === 0) {
    console.log(`VERIFY PASS: ${fresh.length} rows reproduced`)
    return 0
  }
  console.error(`VERIFY FAIL: ${failures} row(s) did not reproduce`)
  return 1
}

// ---------------------------------------------------------------------- main

const mode = process.argv[2] ?? 'write'
if (mode === '--verify') {
  process.exit(verify())
} else if (mode === '--json') {
  const { rows } = collect()
  console.log(rowsAsJson(rows))
  process.exit(0)
} else if (mode !== 'write' && mode !== undefined) {
  console.error('usage: node .swarm/tools/corpus-series.mjs [--verify|--json]')
  process.exit(2)
} else {
  const { rows, instrument, working } = collect()
  writeReport(rows, instrument, working)
  console.log(renderTable(rows))
  console.log('')
  console.log(`the report: ${path.relative(ROOT, REPORT_PATH)}`)
  process.exit(0)
}
