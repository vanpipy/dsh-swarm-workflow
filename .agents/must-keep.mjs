// The must-keep list for every shipped prompt file.
//
// A compression lane may rewrite prose freely, but three things are frozen:
//   1. the RULES registry: a rule's marker must stay in the file that owns it,
//      must stay OUT of every other file, and every pointer must stay;
//   2. the literals the test suite asserts with `.includes`;
//   3. the heading list, because a heading is a promise about the structure.
//
// This writes one file per shipped prompt file under .agents/must-keep/.
// It writes those files and prints what it wrote.
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = process.cwd()
const OUT = join(ROOT, '.agents', 'must-keep')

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

// --- the RULES registry, read out of the suite that owns it -------------------
const dedup = readFileSync(join(ROOT, 'test', 'prompt-dedup.test.mjs'), 'utf8')
const rulesBlock = dedup.slice(dedup.indexOf('const RULES = ['), dedup.indexOf('\n]\n', dedup.indexOf('const RULES = [')))
const rules = []
for (const entry of rulesBlock.split(/\n  \{\n/).slice(1)) {
  const id = /id: (?:'([^']*)'|"([^"]*)")/.exec(entry)
  const marker = /marker: (?:'([^']*)'|"([^"]*)")/.exec(entry)
  const home = /home: \[([^\]]*)\]/.exec(entry)
  const pointers = [...entry.matchAll(/\['(\w+)', (?:'([^']*)'|"([^"]*)")\]/g)]
  if (!id || !marker || !home) continue
  rules.push({
    id: id[1] ?? id[2],
    marker: marker[1] ?? marker[2],
    home: home[1].split(',').map((s) => s.trim().replace(/'/g, '')).filter(Boolean),
    pointers: pointers.map((p) => ({ key: p[1], text: p[2] ?? p[3] })),
  })
}

// --- the literals the suites assert -------------------------------------------
const pinned = new Map()
for (const name of readdirSync(join(ROOT, 'test'))) {
  if (!name.endsWith('.test.mjs')) continue
  const text = readFileSync(join(ROOT, 'test', name), 'utf8')
  for (const match of text.matchAll(/(['"`])((?:\\.|(?!\1)[^\\\n]){6,})\1/gs)) {
    const value = match[2].replace(/\\(['"`\\])/g, '$1')
    if (!pinned.has(value)) pinned.set(value, new Set())
    pinned.get(value).add(name)
  }
}

mkdirSync(OUT, { recursive: true })

for (const [key, rel] of Object.entries(SHIPPED)) {
  const text = raw[key]
  const lines = []
  lines.push(`# Must-keep list for \`${rel}\``)
  lines.push('')
  lines.push(`Current size: ${Buffer.byteLength(text, 'utf8')} bytes.`)
  lines.push('')
  lines.push('## A rule you must keep, stated here')
  lines.push('')
  lines.push('Each line is a rule the suite owns. Keep the marker text as it is,')
  lines.push('or keep a wording that contains it byte for byte. Do not drop the rule.')
  lines.push('')
  for (const rule of rules) {
    const owns = rule.home.includes(key)
    const points = rule.pointers.filter((p) => p.key === key)
    if (!owns && points.length === 0) continue
    lines.push(`- **${rule.id}**`)
    if (owns) lines.push(`  - keep this text here: \`${rule.marker}\``)
    for (const p of points) lines.push(`  - keep this pointer here: \`${p.text}\``)
    if (!owns) {
      const others = rule.home.filter((k) => k !== key)
      lines.push(`  - this text belongs to ${others.join(' and ')}: do NOT restate it here, and do not copy it here`)
    }
  }
  lines.push('')
  lines.push('## Text the test suite asserts')
  lines.push('')
  lines.push('Each line is a literal a suite checks with `includes`. It must survive.')
  lines.push('')
  let any = false
  for (const [value, files] of pinned) {
    if (!text.includes(value)) continue
    any = true
    lines.push(`- \`${value.replace(/\n/g, '\\n')}\`  — asserted by ${[...files].join(', ')}`)
  }
  if (!any) lines.push('(none)')
  lines.push('')
  lines.push('## Headings')
  lines.push('')
  lines.push('The heading list stays as it is, in the same order:')
  lines.push('')
  for (const line of text.split('\n')) {
    if (/^#{1,6}\s/.test(line)) lines.push(`- \`${line.trim()}\``)
  }
  lines.push('')
  writeFileSync(join(OUT, `${key}.md`), `${lines.join('\n')}\n`, 'utf8')
  console.log(`wrote .agents/must-keep/${key}.md (${Buffer.byteLength(lines.join('\n'), 'utf8')} B)`)
}

// The mirror rule, which a lane cannot discover from its own file alone.
const mirror = [
  '# The mirror, and what it costs',
  '',
  'The policy (`prompt-overlay.md` §2.2) and the method (`skills/swarm-engineering/swarm-engineering.md` §2.3)',
  'say the same five rules to two different readers: the coordinator and the worker.',
  'That duplication is deliberate, and the suite allows it — but only where the sentence is',
  'word for word the same in both files, and only inside the two mirror regions:',
  '',
  '- the overlay region that starts at the heading `### 2.2 ` and ends at the next `### ` heading,',
  '- the skill region that starts at the heading `### 2.3 ` and ends at the next `### ` heading.',
  '',
  'A sentence that appears in both files but outside those two regions fails the suite.',
  'A sentence that appears twice in ONE file fails the suite, whatever the file.',
  '',
  '## What this round is for',
  '',
  'The two regions restate each rule in different words as well as the same words.',
  'That is where the bytes are: the same rule, told twice, in two voices.',
  '',
  'The rule that decides the cut: **a rule is stated once; the other place carries a pointer.**',
  'The pointer names the home and says what the reader gets there. The home keeps the full rule.',
  'So a lane that finds a rule stated in two voices may shorten one of them into a pointer,',
  'as long as the rule survives in one place and the reader is sent there.',
  '',
  '## The one thing you may not do',
  '',
  'Do not delete the mirror. The suite requires that at least one sentence is still',
  'word for word the same in the policy and in its method mirror, and that the craft files',
  'still share a core. If your cut leaves the mirror with no identical sentence left,',
  'keep one sentence identical on purpose.',
  '',
  '## Corpus statistics',
  '',
  'The numbers that come from a corpus (`334 sessions`, `774 tool calls`, `43% of 7,269`,',
  '`14 tool calls`, `78%`, `77%`, `2 to 202`, `median 70`) are EVIDENCE for a rule, not the rule.',
  'A rule that says "a budget bounds deliberation" stands on its own. The corpus line says',
  'why the default is what it is. State it once, where it supports the most rule, and let the',
  'other place carry the rule without the arithmetic.',
  '',
].join('\n')
writeFileSync(join(OUT, 'mirror.md'), mirror, 'utf8')
console.log('wrote .agents/must-keep/mirror.md')
