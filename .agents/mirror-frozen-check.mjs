// Coordinator probe: the eight frozen mirror sentences, presence per file and
// line, and whether the rule each one carried still lives somewhere in the
// shipped prompt (the sentence may have been reworded, which the suite allows
// only if the wording still states the rule).
//
// A sentence lost outright is a rule loss: R-33-3 says no rule is lost.
import { readFileSync } from 'node:fs'

const FROZEN = [
  'Target exhausted means every item in the target set has a verdict.',
  'Verdict established means every acceptance criterion has a conclusion that names its source: a file and a line, or a command and its output.',
  'A **new** question does not reopen a closed investigation unless it could change a verdict already reported, contradict evidence already collected, or cover a required acceptance criterion not yet checked at all.',
  'Reopening is one logged target-set change, and it counts against the budget.',
  '**Broadening the target set after the verdict is established, beyond that one logged change, is a reportable failure, not diligence.**',
  'The failure is measured: in a corpus of 334 sessions, 1,953 sufficiency declarations were followed by a tool call, 78% in root rather than delegated lanes, and 77% by another read, search, or browse; one session ran 774 tool calls *after* its last file write.',
  'A second request for another look is an escalation, not a read.',
  '- **The budget reached.** Report what was verified, mark the rest unverified, and stop.',
]

// The keywords each frozen sentence carries, so a reworded rule can be found.
const SUBSTANCE = [
  ['target exhausted', ['Target exhausted', 'target exhausted']],
  ['verdict established', ['Verdict established', 'verdict established']],
  ['a new question does not reopen', ['does not reopen', 'reopen a closed investigation']],
  ['reopening counts against the budget', ['Reopening is one logged', 'counts against the budget', 'counts against the budget']],
  ['broadening is a reportable failure', ['reportable failure', 'Broadening the target set']],
  ['the corpus measurement', ['334 sessions', '1,953', '774 tool calls']],
  ['a second look is an escalation', ['escalation, not a read', 'a second request for another look', 'another look is an escalation']],
  ['the budget reached ends the verification', ['The budget reached', 'budget reached']],
]

const FILES = {
  overlay: 'prompt-overlay.md',
  skill: 'skills/swarm-engineering/swarm-engineering.md',
  brief: 'swarm-prompt.md',
  developer: 'skills/swarm-engineering/developer.md',
  reviewer: 'skills/swarm-engineering/reviewer.md',
  tester: 'skills/swarm-engineering/tester.md',
  shared: 'skills/swarm-engineering/shared.md',
}

const norm = (t) => t.replace(/\s+/g, ' ').trim()

const text = {}
const flat = {}
for (const [key, path] of Object.entries(FILES)) {
  text[key] = readFileSync(path, 'utf8')
  flat[key] = norm(text[key])
}

const lineOf = (t, needle) => (t.indexOf(needle) < 0 ? -1 : t.slice(0, t.indexOf(needle)).split('\n').length)

for (const [i, sentence] of FROZEN.entries()) {
  const [label, needles] = SUBSTANCE[i]
  const present = Object.entries(flat)
    .filter(([, t]) => t.includes(norm(sentence)))
    .map(([k]) => k)
  const substance = Object.entries(flat)
    .filter(([, t]) => needles.some((n) => t.includes(n)))
    .map(([k, t]) => `${k}:${lineOf(t, needles.find((n) => t.includes(n)))}`)
  const verdict = present.length === 2 && present.includes('overlay') && present.includes('skill')
    ? 'BOTH-EXACT'
    : present.length === 0
      ? 'LOST'
      : `ONE-SIDE(${present.join(',')})`
  console.log(`${verdict.padEnd(18)} ${label}`)
  console.log(`  exact in: ${present.length ? present.join(', ') : '(none)'}`)
  console.log(`  substance still at: ${substance.length ? substance.join(' ') : '(none)'}`)
}
