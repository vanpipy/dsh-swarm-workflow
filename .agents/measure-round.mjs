/**
 * The measurement for the R-33 compression round.
 *
 * It answers five questions with one splitter, on both sides of the round:
 *
 *   1. how many bytes each shipped prompt file weighs;
 *   2. how many headings each file carries, and whether the list is unchanged;
 *   3. how many sentences of 55 characters or more are stated twice inside one
 *      file (the rule the shipped suite enforces);
 *   4. how many times each corpus statistic is stated in each file;
 *   5. how many long sentences two different files share, and whether each
 *      shared sentence sits in a documented mirror region.
 *
 * Usage:
 *   node .agents/measure-round.mjs            # the working tree
 *   node .agents/measure-round.mjs --head     # HEAD's blobs, for the comparison
 */
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..')
const FILES = {
  overlay: 'prompt-overlay.md',
  brief: 'swarm-prompt.md',
  skill: 'skills/swarm-engineering/swarm-engineering.md',
  developer: 'skills/swarm-engineering/developer.md',
  reviewer: 'skills/swarm-engineering/reviewer.md',
  tester: 'skills/swarm-engineering/tester.md',
  shared: 'skills/swarm-engineering/shared.md',
}
const FOUR = ['overlay', 'brief', 'skill', 'developer']
const CRAFT = ['developer', 'reviewer', 'tester', 'shared']
const HEAD = process.argv.includes('--head')

const read = (key) => {
  const path = join(REPO, FILES[key])
  if (HEAD) {
    return execFileSync('git', ['cat-file', 'blob', `HEAD:${FILES[key]}`], {
      cwd: REPO,
      maxBuffer: 1 << 24,
    }).toString('utf8')
  }
  return readFileSync(path, 'utf8')
}

const raw = {}
for (const key of Object.keys(FILES)) raw[key] = read(key)

const bytes = (key) => Buffer.byteLength(raw[key], 'utf8')
const headings = (text) =>
  text.split('\n').filter((line) => /^#{1,6}\s/.test(line)).map((line) => line.trim())

const sentences = (text) => {
  const body = text
    .split('\n\n')
    .map((part) => part.trim())
    .filter((part) => part && !/^#{1,6}\s/.test(part))
    .join('\n')
  return body
    .split(/(?<=[.:;!?])\s+(?=[A-Z*`#-])/)
    .map((sentence) => sentence.replace(/\s+/g, ' ').trim())
    .filter((sentence) => sentence.length >= 55)
}

const STATS = [
  '334 sessions',
  '1,953',
  '774 tool calls',
  '14 tool calls',
  '78%',
  '77%',
  '43%',
  '7,269',
]

const region = (text, heading) => {
  const start = text.indexOf(heading)
  if (start === -1) return ''
  const next = text.indexOf('\n#', start + heading.length)
  return text.slice(start, next === -1 ? text.length : next)
}

const report = []
report.push(`=== the shipped prompt, ${HEAD ? 'HEAD' : 'the working tree'}`)

for (const key of Object.keys(FILES)) {
  report.push(`${FILES[key].padEnd(46)} ${String(bytes(key)).padStart(7)} B  ${headings(raw[key]).length} headings`)
}
const total = FOUR.reduce((sum, key) => sum + bytes(key), 0)
report.push(`four-file total (overlay+brief+skill+developer) ${total} B`)
report.push(`seven-file total ${Object.keys(FILES).reduce((sum, key) => sum + bytes(key), 0)} B`)
report.push('')

report.push('--- sentences of 55+ characters stated twice inside one file')
let duplicates = 0
for (const key of Object.keys(FILES)) {
  const seen = new Map()
  for (const sentence of sentences(raw[key])) {
    seen.set(sentence, (seen.get(sentence) ?? 0) + 1)
  }
  for (const [sentence, count] of seen) {
    if (count > 1) {
      duplicates += 1
      report.push(`${FILES[key]}: ${count} x ${sentence.slice(0, 90)}`)
    }
  }
}
report.push(duplicates === 0 ? 'none' : `${duplicates} repeated sentence(s)`)
report.push('')

report.push('--- corpus statistics, counted per file')
for (const stat of STATS) {
  const row = Object.keys(FILES)
    .map((key) => {
      const count = raw[key].split(stat).length - 1
      return count === 0 ? null : `${key}=${count}`
    })
    .filter(Boolean)
  if (row.length) report.push(`${stat.padEnd(18)} ${row.join('  ')}`)
}
report.push('')

report.push('--- long sentences shared by two files')
const shared = []
for (const a of Object.keys(FILES)) {
  for (const b of Object.keys(FILES)) {
    if (a === b) continue
    const inB = new Set(sentences(raw[b]))
    for (const sentence of sentences(raw[a])) {
      if (!inB.has(sentence)) continue
      const craftPair = CRAFT.includes(a) && CRAFT.includes(b)
      const mirrorPair =
        (a === 'overlay' && b === 'skill') || (a === 'skill' && b === 'overlay')
      let insideMirror = false
      if (mirrorPair) {
        const overlayPart = region(raw.overlay, '### 2.2 ')
        const skillPart = region(raw.skill, '### 2.3 ')
        insideMirror = overlayPart.includes(sentence) && skillPart.includes(sentence)
      }
      shared.push(
        `${a} <-> ${b} ${craftPair ? '(craft pair)' : mirrorPair ? (insideMirror ? '(mirror pair, inside the mirror)' : '(mirror pair, OUTSIDE the mirror)') : '(NOT ALLOWED)'} :: ${sentence.slice(0, 80)}`,
      )
    }
  }
}
report.push(shared.length ? shared.join('\n') : 'none')
report.push('')

report.push('--- headings')
for (const key of Object.keys(FILES)) {
  const list = headings(raw[key])
  report.push(`${FILES[key]}: ${list.length}`)
  list.forEach((heading, index) => report.push(`  ${String(index + 1).padStart(3)} ${heading}`))
}

console.log(report.join('\n'))
