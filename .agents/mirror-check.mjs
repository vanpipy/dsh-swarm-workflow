// Coordinator probe: which sentences are shared by overlay and skill, and does
// each shared sentence sit inside the two mirror regions the suite requires?
//
// The suite (test/prompt-dedup.test.mjs:343-366) fails a sentence that lives in
// both files but outside `overlay: '### 2.2 '` and `skill: '### 2.3 '`.
// This probe prints every shared sentence with its location, so the coordinator
// can tell an in-flight edit artifact from a real regression.
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const norm = (t) => t.replace(/\s+/g, ' ').trim()

const regionOf = (text, heading) => {
  const start = text.indexOf(heading)
  if (start < 0) return ''
  const rest = text.slice(start)
  const next = rest.search(/\n### /)
  return next < 0 ? rest : rest.slice(0, next)
}

function longSentences(text) {
  const sentences = []
  let body = []
  const flush = () => {
    if (body.length === 0) return
    const flat = norm(body.join(' '))
    body = []
    for (const s of flat.split(/(?<=[.:;!?])\s+(?=[A-Z*`#-])/)) {
      if (s.length >= 55) sentences.push(s)
    }
  }
  for (const line of text.split(/\r?\n/)) {
    if (line.trim() === '') { flush(); continue }
    if (/^#{1,6}\s/.test(line)) { flush(); continue }
    body.push(line)
  }
  flush()
  return sentences
}

const lineOf = (text, needle) => text.slice(0, text.indexOf(needle)).split('\n').length

const FILES = {
  overlay: 'prompt-overlay.md',
  skill: 'skills/swarm-engineering/swarm-engineering.md',
  developer: 'skills/swarm-engineering/developer.md',
  reviewer: 'skills/swarm-engineering/reviewer.md',
  tester: 'skills/swarm-engineering/tester.md',
  shared: 'skills/swarm-engineering/shared.md',
}

const mode = process.argv[2] === 'head' ? 'head' : 'worktree'

const text = {}
for (const [key, path] of Object.entries(FILES)) {
  text[key] = mode === 'head'
    ? execFileSync('git', ['cat-file', 'blob', `HEAD:${path}`], { maxBuffer: 1e8 }).toString('utf8')
    : readFileSync(path, 'utf8')
}

const where = new Map()
for (const [key, t] of Object.entries(text)) {
  for (const s of longSentences(t)) {
    if (!where.has(s)) where.set(s, new Set())
    where.get(s).add(key)
  }
}

const policyRegion = norm(regionOf(text.overlay, '### 2.2 '))
const methodRegion = norm(regionOf(text.skill, '### 2.3 '))

console.log(`mode=${mode}`)
console.log(`overlay '### 2.2 ' region: ${policyRegion.length} chars, starts "${policyRegion.slice(0, 70)}…"`)
console.log(`skill   '### 2.3 ' region: ${methodRegion.length} chars, starts "${methodRegion.slice(0, 70)}…"`)
console.log('')

let mirrored = 0
let shared = 0
for (const [sentence, files] of where) {
  if (files.size < 2) continue
  const keys = [...files]
  const where_ = keys.map((k) => `${k}:${lineOf(text[k], sentence)}`).join(' ')
  if (keys.every((k) => ['developer', 'reviewer', 'tester', 'shared'].includes(k))) {
    shared += 1
    console.log(`CRAFT  ${where_} :: ${sentence.slice(0, 90)}`)
    continue
  }
  if (keys.length === 2 && keys.includes('overlay') && keys.includes('skill')) {
    mirrored += 1
    const inPolicy = policyRegion.includes(sentence)
    const inMethod = methodRegion.includes(sentence)
    console.log(`MIRROR ${inPolicy ? 'policy-ok ' : 'POLICY-BAD'} ${inMethod ? 'method-ok ' : 'METHOD-BAD'} ${where_} :: ${sentence.slice(0, 90)}`)
    continue
  }
  console.log(`OUTSIDE ${where_} :: ${sentence.slice(0, 90)}`)
}
console.log(`\nmirrored=${mirrored} shared=${shared}`)
