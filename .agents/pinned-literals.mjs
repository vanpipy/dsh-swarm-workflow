/**
 * The pinned literals, checked by the suites themselves.
 *
 * Every suite in test/ asserts things about the shipped prompt and the skill
 * files with `.includes('...')`. This probe collects those literals and checks
 * each one against the prompt and skill files the plugin ships, so a
 * compression round knows exactly which bytes it may not touch — without
 * anybody hand-copying the list.
 *
 * The corpus (`.agents/pinned-literals.txt`) is this probe's own output: run
 * it with `--write` and the file is written from the measurement, never by
 * hand. The encoding stays UTF-16LE with CRLF endings, so a diff of the
 * corpus stays one line per row.
 *
 * Usage: node .agents/pinned-literals.mjs [--write]
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..')
const CORPUS = join(REPO, '.agents', 'pinned-literals.txt')

/**
 * The prompt and skill files the suites assert against: the three the plugin
 * renders, the four role skills, the four workflow skills and the nine craft
 * files it registers.
 *
 * A file that is not in the tree any more is skipped, not raised: the probe
 * measures the tree as it is, and a renamed file must not stop the measurement.
 */
const PROMPT_FILES = {
  overlay: 'prompt-overlay.md',
  brief: 'swarm-prompt.md',
  worker: 'worker-prompt.md',
  coordinator: 'skills/roles/coordinator.md',
  developer: 'skills/roles/developer.md',
  reviewer: 'skills/roles/reviewer.md',
  tester: 'skills/roles/tester.md',
  'wf-author': 'skills/workflow/swarm-author-skill.md',
  'wf-correct': 'skills/workflow/swarm-correct.md',
  'wf-verify': 'skills/workflow/swarm-create-verification-skill.md',
  'wf-eval': 'skills/workflow/swarm-eval.md',
  'eng-shared': 'skills/swarm-engineering/shared.md',
  'eng-dev': 'skills/swarm-engineering/developer.md',
  'eng-test': 'skills/swarm-engineering/tester.md',
  'eng-review': 'skills/swarm-engineering/reviewer.md',
  'lang-py': 'skills/swarm-engineering/languages/python.md',
  'lang-java': 'skills/swarm-engineering/languages/java.md',
  'lang-go': 'skills/swarm-engineering/languages/go.md',
  'lang-ts': 'skills/swarm-engineering/languages/typescript.md',
  'lang-rust': 'skills/swarm-engineering/languages/rust.md',
}
const raw = {}
const skipped = []
for (const [key, path] of Object.entries(PROMPT_FILES)) {
  const absolute = join(REPO, path)
  if (!existsSync(absolute)) {
    skipped.push(path)
    continue
  }
  raw[key] = readFileSync(absolute, 'utf8')
}
const all = Object.values(raw).join('\n')

const files = readdirSync(join(REPO, 'test')).filter((name) => name.endsWith('.test.mjs'))
const rows = []
for (const name of files) {
  const source = readFileSync(join(REPO, 'test', name), 'utf8')
  // every .includes('...') and .includes(`...`) with no interpolation
  const pattern = /\.includes\(\s*(['"`])((?:[^'"`\\]|\\.)*)\1\s*\)/g
  let match
  while ((match = pattern.exec(source)) !== null) {
    const literal = match[2].replace(/\\(['"`])/g, '$1')
    if (literal.length < 8) continue
    const line = source.slice(0, match.index).split('\n').length
    rows.push({ suite: name, line, literal })
  }
}

const seen = new Set()
const unique = []
for (const row of rows) {
  const key = `${row.suite}:${row.line}:${row.literal}`
  if (seen.has(key)) continue
  seen.add(key)
  unique.push(row)
}

const presentRows = []
const missingRows = []
for (const row of unique) {
  if (all.includes(row.literal)) presentRows.push(row)
  else missingRows.push(row)
}
const present = presentRows.length
const missing = missingRows.length

/**
 * The prompt or skill file a literal lives in.
 * @param {object} row - the row: the suite, the line and the literal.
 * @returns {string} the key of the file, or '' when the literal lives in none.
 */
function ownerOf(row) {
  return Object.keys(raw).find((key) => raw[key].includes(row.literal)) ?? ''
}

const lines = []
lines.push(`pinned literals found in the suites: ${unique.length} (${present} present in the shipped prompt and skill files, ${missing} not found)`)
lines.push('')
lines.push('--- the pinned literals that live in the shipped prompt and skill files, with their owner')
for (const row of presentRows) {
  lines.push(`${ownerOf(row).padEnd(9)} ${row.suite}:${row.line}  ${row.literal.replace(/\n/g, '\\n').slice(0, 100)}`)
}
lines.push('')

if (missingRows.length > 0) {
  lines.push('--- literals the suites assert that are NOT in the shipped prompt and skill files (check these: they may name a file the suite reads directly)')
  for (const row of missingRows) {
    lines.push(`  ${row.suite}:${row.line}  ${row.literal.slice(0, 110)}`)
  }
  lines.push('')
}

lines.push('--- per shipped prompt and skill file, the literals that live in it')
for (const [key, path] of Object.entries(PROMPT_FILES)) {
  if (raw[key] === undefined) continue
  const hits = unique.filter((row) => raw[key].includes(row.literal)).length
  lines.push(`${path}: ${hits}`)
}
if (skipped.length > 0) {
  lines.push(`--- skipped, not in the tree: ${skipped.join(', ')}`)
}

const report = lines.join('\r\n')
console.log(report)

if (process.argv.includes('--write')) {
  writeFileSync(CORPUS, report, 'utf16le')
  console.log('')
  console.log(`written: .agents/pinned-literals.txt (${unique.length} rows, ${present} present, ${missing} not found)`)
}
