// Where does the shipped prompt repeat itself?
//
// The shipped prompt is four always-measured files plus the craft set. The
// dedup gate proves no sentence is stated twice inside one file, but a rule
// restated in different words in two files still costs bytes twice.
//
// This script finds near-duplicate sentences ACROSS files: two sentences that
// share a long run of the same words. It prints the candidate pairs, the run
// they share, and the bytes the duplication costs.
//
// It writes nothing; it only reports.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = process.cwd()

const FILES = {
  overlay: 'prompt-overlay.md',
  brief: 'swarm-prompt.md',
  skill: 'skills/swarm-engineering/swarm-engineering.md',
  developer: 'skills/swarm-engineering/developer.md',
  reviewer: 'skills/swarm-engineering/reviewer.md',
  tester: 'skills/swarm-engineering/tester.md',
  shared: 'skills/swarm-engineering/shared.md',
}

function norm(text) {
  return text.replace(/\s+/g, ' ').trim()
}

// The long sentences, split the way the dedup gate splits them: a heading is
// a label, so the text under it is the unit.
function longSentences(text) {
  const out = []
  let body = []
  const flush = () => {
    if (body.length === 0) return
    const flat = norm(body.join(' '))
    body = []
    for (const s of flat.split(/(?<=[.:;!?])\s+(?=[A-Z*`#-])/)) {
      if (s.length >= 45) out.push(s)
    }
  }
  for (const line of text.split(/\r?\n/)) {
    if (line.trim() === '') { flush(); continue }
    if (/^#{1,6}\s/.test(line)) { flush(); continue }
    body.push(line)
  }
  flush()
  return out
}

const words = (s) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(Boolean)

// The longest run of shared consecutive words, as a cheap similarity score.
function sharedRun(a, b) {
  const aw = words(a)
  const bw = words(b)
  const map = new Map()
  for (let i = 0; i < bw.length; i++) {
    const key = bw[i]
    if (!map.has(key)) map.set(key, [])
    map.get(key).push(i)
  }
  let best = 0
  for (let i = 0; i < aw.length; i++) {
    for (const j of map.get(aw[i]) ?? []) {
      let k = 0
      while (i + k < aw.length && j + k < bw.length && aw[i + k] === bw[j + k]) k += 1
      if (k > best) best = k
    }
  }
  return best
}

const data = {}
for (const [key, rel] of Object.entries(FILES)) {
  const text = readFileSync(join(ROOT, rel), 'utf8')
  data[key] = { bytes: Buffer.byteLength(text, 'utf8'), sentences: longSentences(text) }
}

console.log('--- sizes ---')
for (const [key, d] of Object.entries(data)) console.log(`${key.padEnd(10)} ${String(d.bytes).padStart(6)} B`)

const keys = Object.keys(data)
const pairs = []
for (let i = 0; i < keys.length; i += 1) {
  for (let j = i + 1; j < keys.length; j += 1) {
    const a = keys[i]
    const b = keys[j]
    for (const sa of data[a].sentences) {
      for (const sb of data[b].sentences) {
        if (sa === sb) continue
        const run = sharedRun(sa, sb)
        if (run >= 8) {
          pairs.push({ a, b, run, cost: Math.min(sa.length, sb.length), sa, sb })
        }
      }
    }
  }
}
pairs.sort((x, y) => y.run - x.run || y.cost - x.cost)
console.log(`\n--- ${pairs.length} near-duplicate sentence pairs (>= 8 shared consecutive words) ---`)
for (const p of pairs.slice(0, 60)) {
  console.log(`\n[${p.a} x ${p.b}] shared run ${p.run} words, ~${p.cost} B`)
  console.log(`  ${p.a}: ${p.sa.slice(0, 150)}`)
  console.log(`  ${p.b}: ${p.sb.slice(0, 150)}`)
}
