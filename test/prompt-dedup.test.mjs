/**
 * The shipped prompt says each rule once.
 *
 * The bundle ships three prompt documents and a method skill, and every one of
 * them used to restate rules that another file already stated: the rules the
 * r26 round added (one front end per lane, the design outside the window, the
 * lane's liveness) appeared three to five times, the coordinator's own read,
 * tail and coordination bounds twice, and the escalation ladder three times.
 * That round gave each rule one home and left a pointer everywhere else.
 *
 * This suite holds that arrangement in place:
 *
 *   1. every rule is PRESENT, in the file that owns it;
 *   2. no rule's canonical statement appears in a file that does not own it;
 *   3. every file that lost a rule carries the pointer that names its home;
 *   4. no long sentence of the shipped prompt is stated twice, except the two
 *      documented mirrors: the policy and its method mirror, and the craft
 *      files' shared core;
 *   5. the shipped prompt stays inside the size budget the round reached.
 *
 * What this does NOT prove: that no rule is paraphrased twice. It proves that
 * no rule is stated twice verbatim, and that the rule behind every paraphrase
 * has one owner and a pointer everywhere else. The two mirrors it allows are
 * named in the source, so a reader can see which repetition is a decision.
 *
 * PROMPT_DEDUP_DIR points the suite at another copy of the bundle. That is how
 * the fault-injection run proves these checks discriminate: the same suite and
 * the same rules, against a copy that states a rule twice.
 *
 * Run it with the host's own binary as Node:
 *   $env:ELECTRON_RUN_AS_NODE="1"
 *   & "D:\software\dsh\DeepSeek Harness.exe" test/prompt-dedup.test.mjs
 * or with any Node: npm test
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

/** the bundle root, or the copy the fault-injection run points at */
const ROOT = process.env.PROMPT_DEDUP_DIR
  ? process.env.PROMPT_DEDUP_DIR
  : fileURLToPath(new URL('..', import.meta.url))

/** the shipped prompt files, keyed the way the rule table names them */
const PROMPT_FILES = {
  overlay: 'prompt-overlay.md',
  brief: 'swarm-prompt.md',
  skill: 'skills/swarm-engineering/swarm-engineering.md',
  developer: 'skills/swarm-engineering/developer.md',
  reviewer: 'skills/swarm-engineering/reviewer.md',
  tester: 'skills/swarm-engineering/tester.md',
  shared: 'skills/swarm-engineering/shared.md',
}

/** the four files the rule table names */
const FOUR = ['overlay', 'brief', 'skill', 'developer']

/** the craft files, each of which carries the shared core on its own */
const CRAFT = ['developer', 'reviewer', 'tester', 'shared']

/** the bytes each shipped prompt file may not exceed: the size the round reached */
const SIZE_BUDGET = {
  overlay: 29323,
  brief: 7377,
  skill: 34490,
  developer: 7264,
  reviewer: 5376,
  tester: 6419,
  shared: 13787,
}

/** the bytes the four files together may not exceed */
const TOTAL_BUDGET = 78454

/** the bytes the four files together took before the round */
const TOTAL_BEFORE = 87873

/**
 * The rules that used to be stated in more than one file: the marker that
 * states each one, the file that owns it now, and the pointer every file that
 * lost it carries. The policy's §2.2 and the method skill's §2.3 mirror each
 * other by design, so a rule those two share is owned by both of them.
 */
const RULES = [
  {
    id: 'one front end per lane',
    marker: 'A lane owns one front end, one module, one file set.',
    home: ['brief'],
    pointers: [
      ['overlay', 'One front end per lane, and the design outside the window: the delegation briefing carries both rules.'],
      ['skill', '**Give every lane one front end.**'],
    ],
  },
  {
    id: 'the design outside the window',
    marker: 'that re-read is the treadmill',
    home: ['brief'],
    pointers: [
      ['overlay', 'One front end per lane, and the design outside the window: the delegation briefing carries both rules.'],
      ['skill', '**Design outside the window.** The delegation briefing carries the rule for the coordinator'],
    ],
  },
  {
    id: "the lane's liveness is measured",
    marker: "**Measure the lane's liveness; do not guess it.**",
    home: ['brief'],
    pointers: [
      ['overlay', 'Measure the lane before you stop it: the delegation briefing carries the instrument and what each of its verdicts means.'],
      ['skill', "**The lane's liveness is measured, not guessed.**"],
    ],
  },
  {
    id: 'the escalation ladder',
    marker: '**Stop the lane when it has overrun its brief.**',
    home: ['brief'],
    pointers: [
      ['overlay', 'The fixed escalation order is in the delegation briefing'],
      ['skill', "The ladder is the delegation briefing's"],
    ],
  },
  {
    id: "the brief's field gate",
    marker: 'A brief without a target list, an evidence budget, or a stop condition is not ready to dispatch.',
    home: ['brief'],
    pointers: [
      ['overlay', 'The delegation briefing carries the fields a brief must name, and the gate that keeps a lane finite.'],
    ],
  },
  {
    id: "the coordinator's read budget",
    marker: 'The read phase of a direct task has a soft default of 45 tool calls',
    home: ['overlay'],
    pointers: [
      ['brief', "the policy's sections 2.2.2 to 2.2.4 carry the budget"],
      ['skill', "the policy's sections 2.2.2 to 2.2.4"],
    ],
  },
  {
    id: 'the end event',
    marker: '**The end event happens when a threshold is met. It does not wait for an',
    home: ['overlay', 'skill'],
    pointers: [
      ['brief', 'the end event binds the next call'],
    ],
  },
  {
    id: 'the verification tail',
    marker: '2 tool calls per acceptance criterion',
    home: ['overlay', 'skill'],
    pointers: [
      ['brief', "the policy's section 2.2.5 carries the verification phase's target set"],
    ],
  },
  {
    id: 'the coordination exemption',
    marker: 'Spawning a lane, messaging a lane, waiting on a lane',
    home: ['overlay'],
    pointers: [
      ['brief', "Coordination calls are not reads: the policy's section 2.2.2 lists the calls"],
    ],
  },
  {
    id: 'independent verification',
    marker: 'This host has no native review or judge command',
    home: ['overlay'],
    pointers: [
      ['brief', 'policy section 12.4 says how to review it yourself and when to spend a Reviewer worker instead'],
    ],
  },
  {
    id: 'never poll with sleeps',
    marker: 'Never poll with sleeps. The host notifies the coordinator when a child finishes;',
    home: ['overlay'],
    pointers: [
      ['skill', "**Never poll with sleeps or wait loops.** Wait on the condition instead; the policy's section 12.7 names the surfaces that wait for you."],
    ],
  },
  {
    id: 'a failed read is not a read',
    marker: '**A failed read is not a read.**',
    home: ['skill'],
    pointers: [
      ['developer', 'a read that fails is not a read you repeat'],
    ],
  },
  {
    id: 'the first obligation is a write',
    marker: '**The first obligation is a write, not a re-read.**',
    home: ['skill'],
    pointers: [
      ['developer', 'The design travels in writing'],
    ],
  },
  {
    id: 'file ownership',
    marker: 'Give every parallel lane its own file set.',
    home: ['overlay'],
    pointers: [
      ['skill', '**File ownership is advisory, not a lock.**'],
    ],
  },
  {
    id: 'the goal lifecycle',
    marker: '**Close the goal.**',
    home: ['brief'],
    pointers: [
      ['skill', 'The delegation briefing carries the goal lifecycle.'],
    ],
  },
  {
    id: 'how a requirement leaves the board',
    marker: 'A verdict is a report; the board, where the session has one, is where the requirement is closed',
    home: ['skill'],
    pointers: [
      ['brief', "the method skill's section 12.1"],
    ],
  },
]

const checks = []
let failures = 0

/**
 * Record one check.
 * @param {string} name - what the check proves.
 * @param {boolean} ok - whether it held.
 * @param {string} [detail] - the evidence when it did not hold.
 * @returns {void}
 */
function check(name, ok, detail = '') {
  checks.push({ name, ok, detail })
  if (!ok) failures += 1
}

/**
 * Read one shipped prompt file.
 * @param {string} key - the key the rule table names the file by.
 * @returns {string} the file's text.
 */
function readPrompt(key) {
  return readFileSync(join(ROOT, PROMPT_FILES[key]), 'utf8')
}

/**
 * Collapse the whitespace, so a marker can span a line break.
 * @param {string} text - the text to normalise.
 * @returns {string} the normalised text.
 */
function norm(text) {
  return text.replace(/\s+/g, ' ').trim()
}

/**
 * The section of a file that runs from a heading to the next one of the same
 * level: the region a mirror is allowed to live in.
 * @param {string} text - the file's text.
 * @param {string} heading - the heading the region starts at.
 * @returns {string} the region's text.
 */
function regionOf(text, heading) {
  const start = text.indexOf(heading)
  if (start < 0) return ''
  const rest = text.slice(start)
  const next = rest.search(/\n### /)
  return next < 0 ? rest : rest.slice(0, next)
}

/**
 * The long sentences a text states: the units the duplication check compares.
 *
 * A paragraph is the unit the split starts from, and a heading is a label
 * rather than a statement: it is dropped, and the text under it is the
 * paragraph (welded to the heading, the heading hides the sentence it hides
 * from the comparison, and a repetition goes unseen). A sentence that runs over
 * a line break is still one sentence, because the line break collapses before
 * the sentence is measured.
 *
 * @param {string} text - the file's text.
 * @returns {string[]} the sentences of at least 55 characters.
 */
function longSentences(text) {
  const sentences = []
  let body = []
  const flush = () => {
    if (body.length === 0) return
    const flat = norm(body.join(' '))
    body = []
    for (const sentence of flat.split(/(?<=[.:;!?])\s+(?=[A-Z*`#-])/)) {
      if (sentence.length >= 55) sentences.push(sentence)
    }
  }
  for (const line of text.split(/\r?\n/)) {
    if (line.trim() === '') {
      flush()
      continue
    }
    if (/^#{1,6}\s/.test(line)) {
      flush()
      continue
    }
    body.push(line)
  }
  flush()
  return sentences
}

const raw = {}
const flat = {}
for (const key of Object.keys(PROMPT_FILES)) {
  raw[key] = readPrompt(key)
  flat[key] = norm(raw[key])
}

// --- 1: every rule is present, in the file that owns it ----------------------------

for (const rule of RULES) {
  const missing = rule.home.filter((key) => !flat[key].includes(rule.marker))
  check(`${rule.id} is stated in the file that owns it`, missing.length === 0, `${missing.join(', ')} does not state it`)
  const elsewhere = Object.keys(flat).filter((key) => !rule.home.includes(key) && flat[key].includes(rule.marker))
  check(`${rule.id} is stated nowhere else`, elsewhere.length === 0, `${elsewhere.join(', ')} states it too`)
  for (const [key, pointer] of rule.pointers) {
    check(`${rule.id}: ${key} points at the rule`, flat[key].includes(pointer), 'the pointer is gone')
  }
}

// --- 2: no long sentence is stated twice -------------------------------------------

const sentences = {}
for (const key of Object.keys(PROMPT_FILES)) sentences[key] = longSentences(raw[key])

for (const key of Object.keys(sentences)) {
  const counts = new Map()
  for (const sentence of sentences[key]) counts.set(sentence, (counts.get(sentence) ?? 0) + 1)
  const repeated = [...counts.entries()].filter(([, count]) => count > 1).map(([sentence]) => sentence)
  check(`${PROMPT_FILES[key]} states no sentence twice`, repeated.length === 0, repeated.join(' | '))
}

const where = new Map()
for (const key of Object.keys(sentences)) {
  for (const sentence of sentences[key]) {
    if (!where.has(sentence)) where.set(sentence, new Set())
    where.get(sentence).add(key)
  }
}

const policyRegion = norm(regionOf(raw.overlay, '### 2.2 '))
const methodRegion = norm(regionOf(raw.skill, '### 2.3 '))
let mirrored = 0
let shared = 0

for (const [sentence, files] of where) {
  if (files.size < 2) continue
  const keys = [...files]
  if (keys.every((key) => CRAFT.includes(key))) {
    shared += 1
    check(`the craft files' shared core is the only thing they repeat: "${sentence.slice(0, 40)}"`, true)
    continue
  }
  if (files.size === 2 && files.has('overlay') && files.has('skill')) {
    mirrored += 1
    check(
      `the mirrored sentence lives in the policy and in its method mirror: "${sentence.slice(0, 40)}"`,
      policyRegion.includes(sentence) && methodRegion.includes(sentence),
      'a mirrored sentence sits outside the mirror region',
    )
    continue
  }
  check(`no sentence is stated twice outside the mirrors: "${sentence.slice(0, 40)}"`, false, `${keys.join(', ')} state it`)
}

check('the two mirrors are the only repetitions the shipped prompt carries', mirrored > 0 && shared > 0, `mirrored=${mirrored} shared=${shared}`)

// --- 3: the size budget ------------------------------------------------------------

for (const key of Object.keys(SIZE_BUDGET)) {
  const bytes = Buffer.byteLength(raw[key], 'utf8')
  check(`${PROMPT_FILES[key]} stays inside the size budget`, bytes <= SIZE_BUDGET[key], `${bytes} bytes over ${SIZE_BUDGET[key]}`)
}
const total = FOUR.reduce((sum, key) => sum + Buffer.byteLength(raw[key], 'utf8'), 0)
check('the four tracked prompt files stay inside the size budget', total <= TOTAL_BUDGET, `${total} bytes over ${TOTAL_BUDGET}`)
check('the shipped prompt is smaller than it was before the round', total < TOTAL_BEFORE, `${total} bytes, the round started at ${TOTAL_BEFORE}`)

console.log(`SUITE CHECKS: ${checks.length}`)
console.log(failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`)
for (const entry of checks.filter((entry) => !entry.ok)) {
  console.log(`FAILED: ${entry.name}${entry.detail === '' ? '' : ` (${entry.detail})`}`)
}
process.exit(failures === 0 ? 0 : 1)
