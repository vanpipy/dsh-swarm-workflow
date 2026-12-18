// Which parts of the shipped prompt do the gates actually pin?
//
// The compression round may rewrite prose freely, but not one of these: a
// string a test asserts with `.includes` is a promise the suite keeps.
//
// It also prints the section map of every shipped file, so a lane knows where
// the bytes are before it starts cutting.
//
// It writes nothing; it only reports.
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = process.cwd()

const SHIPPED = {
  overlay: 'prompt-overlay.md',
  brief: 'swarm-prompt.md',
  skill: 'skills/swarm-engineering/swarm-engineering.md',
  developer: 'skills/swarm-engineering/developer.md',
  reviewer: 'skills/swarm-engineering/reviewer.md',
  tester: 'skills/swarm-engineering/tester.md',
  shared: 'skills/swarm-engineering/shared.md',
}

const raw = {}
for (const [key, rel] of Object.entries(SHIPPED)) raw[key] = readFileSync(join(ROOT, rel), 'utf8')

// --- the pinned strings -------------------------------------------------------
const literals = new Map()
for (const name of readdirSync(join(ROOT, 'test'))) {
  if (!name.endsWith('.test.mjs')) continue
  const text = readFileSync(join(ROOT, 'test', name), 'utf8')
  // Every quoted literal of a useful length, whatever the quoting style.
  for (const match of text.matchAll(/(['"`])((?:\\.|(?!\1)[^\\\n]){6,})\1/gs)) {
    const value = match[2].replace(/\\(['"`\\])/g, '$1')
    if (!literals.has(value)) literals.set(value, new Set())
    literals.get(value).add(name)
  }
}

console.log('--- pinned strings found in the shipped prompt ---')
let pinned = 0
for (const [value, files] of [...literals].sort((a, b) => b[0].length - a[0].length)) {
  const where = Object.entries(raw).filter(([, text]) => text.includes(value)).map(([key]) => key)
  if (where.length === 0) continue
  pinned += 1
  console.log(`[${where.join(', ')}] (${[...files].join(' ')}) ${JSON.stringify(value.slice(0, 160))}`)
}
console.log(`\n${pinned} pinned literals\n`)

// --- the section map ----------------------------------------------------------
for (const [key, text] of Object.entries(raw)) {
  const lines = text.split('\n')
  const sections = []
  let current = { heading: '(preamble)', start: 0, bytes: 0 }
  lines.forEach((line, index) => {
    if (/^#{1,6}\s/.test(line)) {
      sections.push(current)
      current = { heading: line.trim(), start: index, bytes: 0 }
    }
    current.bytes += Buffer.byteLength(line, 'utf8') + 1
  })
  sections.push(current)
  console.log(`--- ${key} (${Buffer.byteLength(text, 'utf8')} B, ${lines.length} lines) ---`)
  for (const section of sections) {
    console.log(`${String(section.bytes).padStart(6)}  L${String(section.start + 1).padStart(4)}  ${section.heading.slice(0, 90)}`)
  }
  console.log('')
}
