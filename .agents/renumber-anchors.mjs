// Re-point the code-style tool's shared anchors at the corpus's new ordinals.
//
// The compression round removed three bullets from `shared.md` section 3, so
// every bullet after them moved down by three. The tool identifies a shared
// rule by its ordinal in that section (`shared#3#<ordinal>`), so the five
// anchors it pins now name the wrong bullets and `verifyAnchors` reports
// drift. The rule TEXTS did not change; only their positions did.
//
// The mapping is simultaneous, not sequential: replacing 63 with 60 first and
// 66 with 63 second would move the 66 twice.
import { readFileSync, writeFileSync } from 'node:fs'

const MAP = new Map([
  ['shared#3#63', 'shared#3#60'],
  ['shared#3#64', 'shared#3#61'],
  ['shared#3#65', 'shared#3#62'],
  ['shared#3#66', 'shared#3#63'],
  ['shared#3#67', 'shared#3#64'],
])

const files = process.argv.slice(2)
for (const file of files) {
  const before = readFileSync(file, 'utf8')
  const after = before.replace(/shared#3#6[3-7]/g, (id) => MAP.get(id) ?? id)
  if (before === after) {
    console.log(`unchanged  ${file}`)
    continue
  }
  const crlf = before.includes('\r\n')
  writeFileSync(file, crlf ? after.replace(/\n/g, '\r\n') : after, 'utf8')
  const changed = [...before.matchAll(/shared#3#6[3-7]/g)].length
  console.log(`rewrote ${changed} anchors in ${file} (line endings: ${crlf ? 'CRLF' : 'LF'})`)
}
