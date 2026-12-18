// What may be compressed, and what may not.
//
// Three outputs under .agents/must-keep/:
//   mirror-sentences.md  the sentences the policy and its method mirror share,
//                        byte for byte. They must stay identical in both files,
//                        or be dropped from both in the same edit.
//   craft-shared.md      the sentences the craft files share. They must stay
//                        identical in every file that carries them.
//   fat-report.md        where the bytes actually are: the near-duplicate runs
//                        across files, the sentences repeated inside one file,
//                        and the corpus statistics that appear more than once.
//
// The sentence logic here is the same as the suite's: a paragraph is the unit,
// a heading is a label and not a statement, a sentence that runs over a line
// break is one sentence, and a long sentence is one of at least 55 characters.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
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
const CRAFT = ['developer', 'reviewer', 'tester', 'shared']

const raw = {}
const lines = {}
for (const [key, rel] of Object.entries(SHIPPED)) {
  raw[key] = readFileSync(join(ROOT, rel), 'utf8')
  lines[key] = raw[key].split('\n')
}

const norm = (text) => text.replace(/\s+/g, ' ').trim()

function regionOf(text, heading) {
  const start = text.indexOf(heading)
  if (start < 0) return ''
  const rest = text.slice(start)
  const next = rest.search(/\n### /)
  return next < 0 ? rest : rest.slice(0, next)
}

/** The long sentences of a file, each with the line it starts on. */
function longSentences(key) {
  const out = []
  let body = []
  let startLine = 0
  const flush = () => {
    if (body.length === 0) return
    const flat = norm(body.join(' '))
    for (const sentence of flat.split(/(?<=[.:;!?])\s+(?=[A-Z*`#-])/)) {
      if (sentence.length >= 55) out.push({ sentence, line: startLine })
    }
    body = []
  }
  lines[key].forEach((line, i) => {
    if (line.trim() === '') {
      flush()
      return
    }
    if (/^#{1,6}\s/.test(line)) {
      flush()
      return
    }
    if (body.length === 0) startLine = i + 1
    body.push(line)
  })
  flush()
  return out
}

const sentences = {}
for (const key of Object.keys(SHIPPED)) sentences[key] = longSentences(key)

const where = new Map()
for (const key of Object.keys(SHIPPED)) {
  for (const { sentence } of sentences[key]) {
    if (!where.has(sentence)) where.set(sentence, new Map())
    where.get(sentence).set(key, true)
  }
}

const policyRegion = norm(regionOf(raw.overlay, '### 2.2 '))
const methodRegion = norm(regionOf(raw.skill, '### 2.3 '))

const mirrorSentences = []
const craftShared = []
const stray = []
for (const [sentence, files] of where) {
  const keys = [...files.keys()]
  if (keys.length < 2) continue
  if (keys.every((key) => CRAFT.includes(key))) {
    craftShared.push({ sentence, keys })
    continue
  }
  if (keys.length === 2 && keys.includes('overlay') && keys.includes('skill')) {
    const inPolicy = policyRegion.includes(sentence)
    const inMethod = methodRegion.includes(sentence)
    mirrorSentences.push({ sentence, inPolicy, inMethod })
    continue
  }
  stray.push({ sentence, keys })
}

mkdirSync(OUT, { recursive: true })

writeFileSync(
  join(OUT, 'mirror-sentences.md'),
  [
    '# The sentences the policy and its method mirror share',
    '',
    'Each sentence below appears, word for word, in `prompt-overlay.md` and in',
    '`skills/swarm-engineering/swarm-engineering.md`. The suite requires such a',
    'sentence to sit inside the two mirror regions, and it requires at least one',
    'such sentence to exist.',
    '',
    '**A sentence on this list must stay in both files, word for word.** The two',
    'files are the two voices of the same rule: the policy states it for the',
    'Coordinator, the method states it for the worker. Rewriting one side breaks',
    'the mirror the suite checks.',
    '',
    'If a sentence here is worth cutting, cut it from both files — and then cut',
    'another sentence from this list in the same edit, because the suite requires',
    'the mirror to survive with at least one shared sentence.',
    '',
    ...mirrorSentences.map(
      (entry) =>
        `- \`${entry.sentence}\`\n  - overlay: ${entry.inPolicy ? 'inside §2.2' : 'OUTSIDE §2.2'} · skill: ${entry.inMethod ? 'inside §2.3' : 'OUTSIDE §2.3'}`,
    ),
    '',
  ].join('\n'),
  'utf8',
)

writeFileSync(
  join(OUT, 'craft-shared.md'),
  [
    '# The sentences the craft files share',
    '',
    'Each sentence below appears, word for word, in two or more of the craft',
    'files. The suite requires the shared core to exist.',
    '',
    '**A sentence on this list must stay in every file that carries it, word for',
    'word.** A craft file may drop the sentence entirely — and then every craft',
    'file that carries it must drop it too, or the shared core shrinks.',
    '',
    ...craftShared.map((entry) => `- \`${entry.sentence}\`\n  - carried by: ${entry.keys.join(', ')}`),
    '',
  ].join('\n'),
  'utf8',
)

// --- where the bytes are ---------------------------------------------------------
const fat = []
fat.push('# Where the bytes are')
fat.push('')
fat.push('## The near-duplicate runs across files')
fat.push('')
fat.push('Two files that say the same rule in different words pay for it twice.')
fat.push('Each run below is eight or more words in a row that both files carry.')
fat.push('')
for (const [key] of Object.entries(SHIPPED)) {
  const hits = []
  for (const [other, otherRaw] of Object.entries(SHIPPED)) {
    if (other === key) continue
    const otherSentences = sentences[other].map((entry) => entry.sentence)
    for (const entry of sentences[key]) {
      for (const otherSentence of otherSentences) {
        const words = entry.sentence.split(' ')
        for (let i = 0; i + 8 <= words.length; i += 1) {
          const run = words.slice(i, i + 8).join(' ')
          if (!otherSentence.includes(run)) continue
          hits.push({ line: entry.line, other, run, bytes: run.length })
          break
        }
      }
    }
  }
  if (hits.length === 0) continue
  fat.push(`### ${key} (${SHIPPED[key]})`)
  fat.push('')
  const seen = new Set()
  for (const hit of hits) {
    const key2 = `${hit.line}:${hit.run}`
    if (seen.has(key2)) continue
    seen.add(key2)
    fat.push(`- line ${hit.line} ↔ ${hit.other} — \`${hit.run}\``)
  }
  fat.push('')
}

fat.push('## The sentences repeated inside one file')
fat.push('')
for (const key of Object.keys(SHIPPED)) {
  const counts = new Map()
  for (const { sentence, line } of sentences[key]) {
    if (!counts.has(sentence)) counts.set(sentence, [])
    counts.get(sentence).push(line)
  }
  const repeated = [...counts.entries()].filter(([, where2]) => where2.length > 1)
  if (repeated.length === 0) continue
  fat.push(`### ${key} (${SHIPPED[key]})`)
  fat.push('')
  for (const [sentence, where2] of repeated) fat.push(`- lines ${where2.join(', ')} — \`${sentence}\``)
  fat.push('')
}

fat.push('## The corpus statistics, and where they appear')
fat.push('')
fat.push('The statistics are evidence for a rule, not the rule. A rule that says')
fat.push('"a budget bounds deliberation" stands on its own. State the evidence once,')
fat.push('where it supports the most rule, and let the other place carry the rule.')
fat.push('')
const STATS = ['334 sessions', '774 tool calls', '14 tool calls', '78%', '77%', '43%', '7,269', '168 coordinator-spawned lanes', 'median 70']
for (const key of Object.keys(SHIPPED)) {
  const hits = []
  lines[key].forEach((line, i) => {
    for (const stat of STATS) if (line.includes(stat)) hits.push({ line: i + 1, stat, text: line.trim() })
  })
  if (hits.length === 0) continue
  fat.push(`### ${key} (${SHIPPED[key]})`)
  fat.push('')
  for (const hit of hits) fat.push(`- line ${hit.line} (\`${hit.stat}\`) — ${hit.text}`)
  fat.push('')
}

writeFileSync(join(OUT, 'fat-report.md'), `${fat.join('\n')}\n`, 'utf8')

console.log(`mirror sentences: ${mirrorSentences.length}`)
console.log(`craft shared sentences: ${craftShared.length}`)
console.log(`sentences stated in a non-mirror, non-craft pair: ${stray.length}`)
for (const entry of stray) console.log(`  ${entry.keys.join(' + ')}: ${entry.sentence.slice(0, 90)}`)
console.log('wrote .agents/must-keep/mirror-sentences.md, craft-shared.md, fat-report.md')
