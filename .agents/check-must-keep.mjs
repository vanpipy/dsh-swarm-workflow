/**
 * The must-keep lists against the suites' own literals.
 *
 * .agents/must-keep/<file>.md holds, in its section B, every literal a suite
 * asserts that lives in that file. This probe reads the suites, finds those
 * literals itself, and reports any the list missed — a literal the list does
 * not name is a byte a lane may not know about.
 *
 * Usage: node .agents/check-must-keep.mjs
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs'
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

const rows = []
for (const name of readdirSync(join(REPO, 'test')).filter((n) => n.endsWith('.test.mjs'))) {
  const source = readFileSync(join(REPO, 'test', name), 'utf8')
  const pattern = /\.includes\(\s*(['"`])((?:[^'"`\\]|\\.)*)\1\s*\)/g
  let match
  while ((match = pattern.exec(source)) !== null) {
    const literal = match[2].replace(/\\(['"`])/g, '$1')
    if (literal.length < 8) continue
    if (!all.includes(literal)) continue
    // a NEGATED assertion (!x.includes(literal)) forbids the literal in a
    // REGISTERED body; it does not pin the literal in the shipped file.
    const before = source.slice(Math.max(0, match.index - 40), match.index)
    if (/!\s*[\w$?]*\s*$/.test(before)) continue
    const owner = Object.keys(raw).find((key) => raw[key].includes(literal))
    rows.push({ owner, literal })
  }
}

let missed = 0
for (const [key, path] of Object.entries(PROMPT_FILES)) {
  const listPath = join(REPO, '.agents', 'must-keep', `${key}.md`)
  if (!existsSync(listPath)) {
    console.log(`${key}: NO LIST at .agents/must-keep/${key}.md`)
    missed += 1
    continue
  }
  const list = readFileSync(listPath, 'utf8')
  const mine = rows.filter((row) => row.owner === key)
  const absent = mine.filter((row) => !list.includes(row.literal))
  console.log(`${path}: ${mine.length} pinned literal(s), ${absent.length} not named in the list`)
  for (const row of absent) {
    console.log(`    MISSING FROM THE LIST: ${row.literal.replace(/\n/g, '\\n').slice(0, 100)}`)
    missed += 1
  }
}
console.log('')
console.log(missed === 0 ? 'every pinned literal is named in its list' : `${missed} gap(s)`)
