/**
 * The pinned literals, checked by the suites themselves.
 *
 * Every suite in test/ asserts things about the shipped prompt with
 * `.includes('...')`. This probe collects those literals and checks each one
 * against the file it names, so a compression round knows exactly which bytes
 * it may not touch — without anybody hand-copying the list.
 *
 * Usage: node .agents/pinned-literals.mjs
 */
import { readFileSync, readdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..')
const PROMPT_FILES = {
  overlay: 'prompt-overlay.md',
  brief: 'swarm-prompt.md',
  skill: 'skills/swarm-engineering/swarm-engineering.md',
  developer: 'skills/swarm-engineering/developer.md',
  reviewer: 'skills/swarm-engineering/reviewer.md',
  tester: 'skills/swarm-engineering/tester.md',
  shared: 'skills/swarm-engineering/shared.md',
}
const raw = {}
for (const [key, path] of Object.entries(PROMPT_FILES)) raw[key] = readFileSync(join(REPO, path), 'utf8')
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
let present = 0
let missing = 0
const missingRows = []
for (const row of rows) {
  const key = `${row.suite}:${row.line}:${row.literal}`
  if (seen.has(key)) continue
  seen.add(key)
  if (all.includes(row.literal)) present += 1
  else {
    missing += 1
    missingRows.push(row)
  }
}

console.log(`pinned literals found in the suites: ${rows.length} (${present} present in the shipped prompt, ${missing} not found)`)
console.log('')

if (process.argv.includes('--present')) {
  console.log('--- the pinned literals that live in the shipped prompt, with their owner')
  for (const row of rows) {
    if (!all.includes(row.literal)) continue
    const owner = Object.keys(raw).find((key) => raw[key].includes(row.literal))
    console.log(`${owner.padEnd(9)} ${row.suite}:${row.line}  ${row.literal.replace(/\n/g, '\\n').slice(0, 100)}`)
  }
  console.log('')
}

if (missingRows.length) {
  console.log('--- literals the suites assert that are NOT in the shipped prompt (check these: they may name a file the suite reads directly)')
  for (const row of missingRows) {
    console.log(`  ${row.suite}:${row.line}  ${row.literal.slice(0, 110)}`)
  }
  console.log('')
}

// per-file: which literals live in which shipped file
console.log('--- per shipped file, the literals that live in it')
for (const [key, path] of Object.entries(PROMPT_FILES)) {
  const hits = rows.filter((row) => raw[key].includes(row.literal))
  console.log(`${path}: ${hits.length}`)
}
