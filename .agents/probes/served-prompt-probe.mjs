// The probe the F1 finding needed.
//
// It renders the prompts the bundle would serve to a Coordinator and to a
// worker, with a registry that mirrors this session, and reports what survives
// into the text an agent actually reads.
//
// The registry is derived from the bundle's own text: every tool the runtime
// note names in a `swarm:requires` marker is a tool the composition cares
// about, so the probe registers exactly those, minus the two the live
// capability block names as absent in this session (`list_subagent_models` and
// `swarm_worktree`). The gating question - what happens to a line whose
// marker names a surface this session does not have - does not depend on the
// rest of the registry.
//
// Usage: node .agents/probes/served-prompt-probe.mjs
// Exit code 0 when every check below holds, 1 when one does not.

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const bundleRoot = path.resolve(here, '..', '..')
const bundle = await import(pathToFileURL(path.join(bundleRoot, 'index.js')).href)

const read = (relative) => fs.readFileSync(path.join(bundleRoot, relative), 'utf8')

const note = read('runtime-note.md')
const overlay = read('prompt-overlay.md')
const brief = read('swarm-prompt.md')
const skill = read('skills/swarm-engineering/swarm-engineering.md')

const ABSENT_HERE = ['list_subagent_models', 'swarm_worktree']

// Every tool the note names in a marker, and the lines that carry them.
const markerLines = note
  .split('\n')
  .map((text, at) => ({ at: at + 1, text }))
  .filter((line) => line.text.includes('<!-- swarm:requires'))

const markerNames = new Set()
for (const line of markerLines) {
  for (const match of line.text.matchAll(/<!--\s*swarm:requires\s+([^>]+?)\s*-->/gu)) {
    for (const name of match[1].split(/[,|]/u)) {
      const trimmed = name.trim()
      if (trimmed.length > 0) markerNames.add(trimmed)
    }
  }
}

const names = [...markerNames].filter((name) => !ABSENT_HERE.includes(name))

const options = { command: true, referenced: [...markerNames] }

const coordinator = bundle.composeCoordinatorPrompt({ note, overlay, brief, names, options })
const worker = bundle.composeWorkerPrompt({ note, overlay, skill, names, options })

const countOf = (text, needle) => text.split(needle).length - 1
const linesWith = (text, needle) =>
  text.split('\n').map((line, at) => ({ at: at + 1, line })).filter((entry) => entry.line.includes(needle))

let failures = 0
const check = (label, ok, detail = '') => {
  if (!ok) failures += 1
  console.log(`${ok ? 'ok  ' : 'FAIL'}  ${label}${detail.length > 0 ? ` -> ${detail}` : ''}`)
}

console.log('=== the source ===')
console.log(`runtime-note.md: ${markerLines.length} marker-bearing line(s)`)
for (const line of markerLines) console.log(`  ${String(line.at).padStart(4)}: ${line.text.trim()}`)
console.log(`marker-named tools: ${[...markerNames].sort().join(', ')}`)
console.log(`registry for the probe: ${names.length} tool(s), without ${ABSENT_HERE.join(', ')}`)

console.log('')
console.log('=== the served coordinator prompt ===')
console.log(`characters: ${coordinator.length}   lines: ${coordinator.split('\n').length}`)
console.log(`raw markers surviving: ${countOf(coordinator, '<!-- swarm:')}`)
for (const name of ABSENT_HERE) {
  const hits = linesWith(coordinator, name)
  console.log(`"${name}" appears ${hits.length} time(s):`)
  for (const hit of hits) console.log(`  ${String(hit.at).padStart(4)}: ${hit.line.trim()}`)
}
console.log('')
console.log('the live-capability region the agent reads:')
const liveStart = coordinator.split('\n').findIndex((line) => line.startsWith('## Live capabilities of this session'))
if (liveStart >= 0) {
  for (const line of coordinator.split('\n').slice(liveStart, liveStart + 22)) console.log(`  ${line}`)
}

console.log('')
console.log('=== the served worker prompt ===')
console.log(`characters: ${worker.length}   lines: ${worker.split('\n').length}`)
console.log(`raw markers surviving: ${countOf(worker, '<!-- swarm:')}`)
console.log('the headings the worker reads:')
for (const line of worker.split('\n')) {
  if (/^#{1,3}\s+/u.test(line)) console.log(`  ${line}`)
}
console.log('the numbering note:')
for (const line of worker.split('\n')) {
  if (line.startsWith('> The sections below')) console.log(`  ${line}`)
}

console.log('')
check('the source note carries markers', markerLines.length > 0, `${markerLines.length} line(s)`)
check('no raw marker survives in the served coordinator prompt', !coordinator.includes('<!-- swarm:'))
check('no raw marker survives in the served worker prompt', !worker.includes('<!-- swarm:'))
// The source promises the surface in a bullet; the served prompt must not
// carry that bullet, and must say on the absent line that the surface is not
// here. A prose mention of the name is not a promise: the mapping table and
// the delegation briefing name it and defer to the live capability block.
const bulletOf = (name, text) =>
  text.split('\n').filter((line) => line.trimStart().startsWith(`- \`${name}\``))
const absentLine = coordinator.split('\n').find((line) => line.includes('Absent in this session')) ?? ''
check(
  'the source note promises each absent surface in a bullet',
  ABSENT_HERE.every((name) => markerLines.some((line) => line.text.trimStart().startsWith(`- \`${name}\``))),
)
check(
  'the bullet of an absent surface does not survive in the served prompt',
  ABSENT_HERE.every((name) => bulletOf(name, coordinator).length === 0),
  ABSENT_HERE.map((name) => `${name}: ${bulletOf(name, coordinator).length} bullet/bullets`).join(', '),
)
check(
  'the absent line names the surfaces the session does not have',
  ABSENT_HERE.every((name) => absentLine.includes(name)),
)
check('the worker prompt labels the skill headings', worker.includes('## Skill §8. Assignment and Reporting Contract'))
check('the worker prompt names both documents', worker.includes('Verification and Review Discipline'))
check(
  'the worker prompt does not carry the coordinator manual',
  !worker.includes('## 12. Swarm Orchestration'),
)

console.log('')
console.log(failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`)
process.exit(failures === 0 ? 0 : 1)
