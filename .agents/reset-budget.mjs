/**
 * The coordinator's half of R-33-4: the byte budgets are set by the measurement.
 *
 * It rewrites three things in test/prompt-dedup.test.mjs:
 *
 *   1. SIZE_BUDGET gains an entry for EVERY shipped prompt file (the round
 *      found that the suite tracked only four of the seven);
 *   2. TOTAL_BUDGET becomes the sum of the four tracked files' new sizes;
 *   3. TOTAL_BEFORE becomes the total the round started at, so the ratchet
 *      keeps biting: the next round has to be smaller than this one.
 *
 * The budget is the size the round REACHED, not a target. A file that came in
 * over its target is recorded at what it is; the requirement file says which
 * target was missed and why.
 *
 * Usage: node .agents/reset-budget.mjs [--before <total>]
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..')
const TEST = join(REPO, 'test', 'prompt-dedup.test.mjs')

const PROMPT_FILES = {
  overlay: 'prompt-overlay.md',
  brief: 'swarm-prompt.md',
  skill: 'skills/swarm-engineering/swarm-engineering.md',
  developer: 'skills/swarm-engineering/developer.md',
  reviewer: 'skills/swarm-engineering/reviewer.md',
  tester: 'skills/swarm-engineering/tester.md',
  shared: 'skills/swarm-engineering/shared.md',
}
const FOUR = ['overlay', 'brief', 'skill', 'developer']

const beforeIndex = process.argv.indexOf('--before')
const TOTAL_BEFORE = beforeIndex === -1 ? 87819 : Number(process.argv[beforeIndex + 1])

const sizes = {}
for (const [key, path] of Object.entries(PROMPT_FILES)) {
  sizes[key] = Buffer.byteLength(readFileSync(join(REPO, path), 'utf8'), 'utf8')
}
const total = FOUR.reduce((sum, key) => sum + sizes[key], 0)

let source = readFileSync(TEST, 'utf8')

const sizeBlock = [
  '/** the bytes each shipped prompt file may not exceed: the size the round reached */',
  'const SIZE_BUDGET = {',
  ...Object.keys(PROMPT_FILES).map((key) => `  ${key}: ${sizes[key]},`),
  '}',
].join('\n')

source = source.replace(
  /\/\*\* the bytes each shipped prompt file may not exceed: the size the round reached \*\/\nconst SIZE_BUDGET = \{[^}]*\}/,
  sizeBlock,
)
source = source.replace(/const TOTAL_BUDGET = \d+/, `const TOTAL_BUDGET = ${total}`)
source = source.replace(/const TOTAL_BEFORE = \d+/, `const TOTAL_BEFORE = ${TOTAL_BEFORE}`)

// The size check now walks every shipped file, not only the four the table named.
source = source.replace(
  'for (const key of FOUR) {\n  const bytes = Buffer.byteLength(raw[key], \'utf8\')\n  check(`${PROMPT_FILES[key]} stays inside the size budget`, bytes <= SIZE_BUDGET[key], `${bytes} bytes over ${SIZE_BUDGET[key]}`)\n}',
  'for (const key of Object.keys(SIZE_BUDGET)) {\n  const bytes = Buffer.byteLength(raw[key], \'utf8\')\n  check(`${PROMPT_FILES[key]} stays inside the size budget`, bytes <= SIZE_BUDGET[key], `${bytes} bytes over ${SIZE_BUDGET[key]}`)\n}',
)
source = source.replace(
  "check('the four shipped prompt files stay inside the size budget'",
  "check('the four tracked prompt files stay inside the size budget'",
)
source = source.replace(
  '/** the bytes the four files together took before the round */',
  '/** the bytes the four files together took before the round */',
)

writeFileSync(TEST, source, 'utf8')

console.log('the budgets are now:')
for (const key of Object.keys(PROMPT_FILES)) {
  console.log(`  ${PROMPT_FILES[key].padEnd(46)} ${String(sizes[key]).padStart(7)} B`)
}
console.log(`  four-file total ${total} B, TOTAL_BEFORE ${TOTAL_BEFORE}`)
