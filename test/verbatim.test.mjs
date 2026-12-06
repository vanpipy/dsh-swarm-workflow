// The user's text stays the user's text.
//
// The bundle ships three files that belong to the user: prompt-overlay.md
// (the global execution policy), swarm-prompt.md (the delegation briefing) and
// skills/swarm-engineering/swarm-engineering.md (the role methods). They are
// the user's own text, adapted to this host's surfaces and carriers: every
// adapted passage is a row of the surface map, which the bundle's repository
// keeps in .swarm/decisions/.
//
// This suite holds that boundary. It fails when
//   - a plugin marker (`<!-- swarm:... -->`) or a gating fragment
//     (`swarm:requires`) leaks into one of the shipped files,
//   - host prose (the host's own name) leaks into one of the shipped files,
//   - a shipped file names another file of the bundle that the bundle does
//     not ship,
//   - a shipped file loses one of the anchors the plugin composes from.
//   - the delegation briefing loses one of the fields of the brief contract
//     it states.
//
// The scope is the files the plugin ships to a reader: the three files it
// composes from and the nine craft files it registers. README.md is the
// bundle's documentation and shows the marker syntax on purpose, so it is not
// a shipped prompt file and is not checked here.
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join, resolve } from 'node:path'

const root = fileURLToPath(new URL('..', import.meta.url))

/**
 * Read one file of the bundle.
 * @param {string} relative - path relative to the bundle root.
 * @returns {string} the file content.
 */
const read = (relative) => readFileSync(join(root, relative), 'utf8')

const OVERLAY = 'prompt-overlay.md'
const BRIEF = 'swarm-prompt.md'
const SKILL = 'skills/swarm-engineering/swarm-engineering.md'
/** The files the user owns; the plugin only reads them. */
const USER_FILES = [OVERLAY, BRIEF, SKILL]
/**
 * The craft files the bundle registers as skills of their own. They are
 * shipped to a reader as well, so the neutrality of the user's text holds for
 * them too.
 */
const CRAFT_FILES = [
  'skills/swarm-engineering/shared.md',
  'skills/swarm-engineering/developer.md',
  'skills/swarm-engineering/tester.md',
  'skills/swarm-engineering/reviewer.md',
  'skills/swarm-engineering/languages/python.md',
  'skills/swarm-engineering/languages/java.md',
  'skills/swarm-engineering/languages/go.md',
  'skills/swarm-engineering/languages/typescript.md',
  'skills/swarm-engineering/languages/rust.md',
]
/** Every file the bundle ships to a reader. */
const SHIPPED_FILES = [...USER_FILES, ...CRAFT_FILES]

const overlay = read(OVERLAY)
const brief = read(BRIEF)
const skill = read(SKILL)
const texts = { [OVERLAY]: overlay, [BRIEF]: brief, [SKILL]: skill }

let failures = 0
let checks = 0
/**
 * Record one check.
 * @param {string} label - what the check proves.
 * @param {boolean} ok - whether the check holds.
 */
const check = (label, ok) => {
  checks += 1
  if (!ok) { failures += 1; console.log(`FAIL  ${label}`) } else { console.log(`ok    ${label}`) }
}

// --- 1. The shipped files carry no plugin mechanics -------------------------
for (const name of USER_FILES) {
  check(`${name}: no plugin marker`, !/<!--\s*swarm:/i.test(texts[name]))
  check(`${name}: no gating fragment`, !/swarm:requires/i.test(texts[name]))
}

// --- 2. The shipped files carry no host prose -------------------------------
for (const name of USER_FILES) {
  check(`${name}: no host name`, !/deepseek harness/i.test(texts[name]))
}

// A file name in the user's text is a promise: it points a reader at a file.
// A template (`.swarm/requirements/<work-item>.md`) is a shape rather than a
// file, and every other name has to be a file the bundle ships — a name that
// opens nothing sends the reader after prose that is not there.
for (const name of USER_FILES) {
  const named = [...new Set([...texts[name].matchAll(/`([^`\n]*?\.md)`/gu)].map((match) => match[1]))]
  const missing = named.filter((mention) => !mention.includes('<') && !existsSync(resolve(root, mention)))
  check(`${name}: it names no file the bundle does not ship`, missing.length === 0)
}

// --- 3. No shipped file carries a plugin marker ------------------------------
// The markers were the plugin's own syntax, and no shipped file carries one any
// more: a marker in a shipped file would be the fragment of a mechanism that
// no longer exists, and the reader of a prompt would see it.
for (const name of CRAFT_FILES) {
  check(`${name}: carries no plugin marker`, !/<!--\s*swarm:/i.test(read(name)))
  check(`${name}: carries no gating fragment`, !/swarm:requires/i.test(read(name)))
}

// --- 4. The shipped files still carry the user's own anchors ----------------
check(`${OVERLAY}: keeps the orchestration section`, overlay.includes('## 12. Swarm Orchestration'))
check(`${OVERLAY}: keeps the policy boundaries section`, overlay.includes('## 11. Policy and Tool Boundaries'))
check(`${BRIEF}: keeps the requirement rule`, brief.includes('Requirements belong to a task on the shared board'))
check(`${BRIEF}: keeps the brief contract`, brief.includes('What every brief must carry'))
check(`${SKILL}: keeps the requirement handover section`, skill.includes('## 13. Requirement Handover'))
check(`${SKILL}: keeps the requirement matching section`, skill.includes('## 12. Requirement Matching'))
check(`${SKILL}: keeps the assignment contract section`, skill.includes('## 8. Assignment and Reporting Contract'))
check(`${SKILL}: keeps the handover citation rule`, skill.includes('A worker cites the requirement as'))
check(`${SKILL}: keeps the handover carrier rule`, skill.includes('.swarm/requirements/<work-item>.md'))

// The anchors the canonical text gained in its last re-sync: the decidable
// sufficiency mechanism, the bounded read and verification phases, and the
// ladder that stops a lane that overran its brief. The bundle ships that text
// byte for byte, so these headings are anchors like the ones above: a re-sync
// that dropped them would still be a bundle shipping the older text.
const NEW_ANCHORS = [
  [OVERLAY, /#### 2\.2\.1 Evidence Thresholds/, 'keeps the evidence thresholds'],
  [OVERLAY, /#### 2\.2\.2 Tool-Call Budgets/, 'keeps the tool-call budgets'],
  [OVERLAY, /#### 2\.2\.3 The End Event Binds the Next Action/, 'keeps the end event'],
  [OVERLAY, /#### 2\.2\.4 Bounding the Read Phase of a Direct Task/, 'keeps the bounded read phase'],
  [OVERLAY, /#### 2\.2\.5 Bounding the Verification Phase/, 'keeps the bounded verification phase'],
  [OVERLAY, /### 12\.8 Enforcing a Lane.s Bound/, 'keeps the lane-bound ladder'],
  [SKILL, /#### 2\.3\.1 Evidence Thresholds/, 'keeps the evidence thresholds'],
  [SKILL, /#### 2\.3\.2 Tool-Call Budgets/, 'keeps the tool-call budgets'],
  [SKILL, /#### 2\.3\.3 The End Event Binds the Next Action/, 'keeps the end event'],
  [SKILL, /#### 2\.3\.4 No Third Read of the Same Path/, 'keeps the no-third-read rule'],
  [SKILL, /#### 2\.3\.5 Bounding the Verification Phase/, 'keeps the bounded verification phase'],
  [SKILL, /### 11\.1 Stopping a Lane That Overran Its Brief/, 'keeps the overrun ladder'],
  [BRIEF, /A brief without a target list, an evidence budget, or a stop condition is not/, 'keeps the three new brief fields'],
]
for (const [name, anchor, what] of NEW_ANCHORS) {
  check(`${name}: ${what}`, anchor.test(texts[name]))
}

// The two headings under §14 are adapted titles. The canonical text named a
// native review surface and a mode-dependent end-of-turn trigger, neither of
// which this host has; the bodies of both sections say so. The adaptation is
// a row of the surface map, which the bundle's repository keeps in
// .swarm/decisions/, and pinning the adapted titles here makes a revert to
// the canonical titles fail this suite instead of passing silently.
const ADAPTED_SKILL_HEADINGS = [
  [/^## 14\. The Verification Paths This Host Offers$/m, 'keeps the adapted §14 heading'],
  [/^### 14\.1 No End-of-Turn Trigger Exists on This Host$/m, 'keeps the adapted §14.1 heading'],
]
for (const [anchor, what] of ADAPTED_SKILL_HEADINGS) {
  check(`${SKILL}: ${what}`, anchor.test(skill))
}

// --- 5. The skill still starts with its frontmatter -------------------------
{
  const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---/.exec(skill)
  check(`${SKILL}: it starts with a frontmatter block`, skill.startsWith('---') && frontmatter !== null)
  const fields = frontmatter === null ? '' : frontmatter[1]
  check(`${SKILL}: the frontmatter names the skill`, /^name:\s*swarm-engineering\s*$/m.test(fields))
  check(`${SKILL}: the frontmatter carries a description`, /^description:\s*\S/m.test(fields))
}

// --- 6. The shipped policy names no Jcode surface ----------------------------
// The canonical text names the `swarm` tool, the settings around it and the
// Jcode CLI. The adapted text names this host's surfaces instead, so a Jcode
// token left in the shipped policy is a passage that was never adapted. The
// surface map is where every replacement is recorded, and it lives with the
// bundle's repository under .swarm/decisions/.
const JCODE_TOKENS = [
  /\bJcode\b/,
  /\bjcode\b/,
  /`swarm (?:await_members|list_models|list|message|stop|summary|spawn|launch)`/,
  /\/(?:auto)?(?:review|judge)\b/,
  /`\[agents\]/,
  /~?\/\.jcode\//,
  /scratch\//,
  /\btodo lane\b/,
  /`details`/,
  /\broot session\b/,
  /\bforce\b/,
]
for (const name of USER_FILES) {
  const hit = JCODE_TOKENS.find((pattern) => pattern.test(texts[name]))
  check(`${name}: names no Jcode surface`, hit === undefined)
}

// --- 7. The briefing keeps every field of the brief contract it states -------
// The briefing states the brief contract as a list: the paragraph "What every
// brief must carry." is followed by one bullet per field, each label bolded
// ("- **Target list.** ..."). The check reads that list and requires the eleven
// labels, in the order the briefing lists them.
//
// The list is the scope on purpose. A check that grepped the whole file for the
// words "target list", "evidence budget" and "stop condition" would be
// satisfied by the closing sentence under the list ("A brief without a target
// list, an evidence budget, or a stop condition is not ready to dispatch."),
// which names three of the fields in prose and is pinned by its own anchor
// above. A briefing that dropped a field would pass such a grep. This check
// reads the bold labels of the contract's own bullets, so a missing bullet is a
// missing label and the closing sentence cannot stand in for one.
const BRIEF_CONTRACT_FIELDS = [
  'Role and objective',
  'Scope and out of scope',
  'Context and known evidence',
  'Acceptance criteria',
  'Validation',
  'Ownership',
  'Dependencies',
  'Report contract',
  'Target list',
  'Evidence budget',
  'Stop condition',
]
{
  const lines = brief.split(/\r?\n/)
  const contractAt = lines.findIndex((line) => line.startsWith('What every brief must carry.'))
  const fields = []
  if (contractAt !== -1) {
    for (const line of lines.slice(contractAt + 1)) {
      if (line.trim() === '') continue
      const bullet = /^-\s+\*\*([^*]+?)\.\*\*/.exec(line)
      if (bullet !== null) { fields.push(bullet[1]); continue }
      if (/^\s/.test(line)) continue // a continuation line of the bullet above
      // The contract paragraph wraps over two lines, so the scan may only stop
      // once the list has started: the line that ends it is the closing
      // sentence under the last bullet.
      if (fields.length > 0) break
    }
  }
  const missing = BRIEF_CONTRACT_FIELDS.filter((field) => !fields.includes(field))
  const unexpected = fields.filter((field) => !BRIEF_CONTRACT_FIELDS.includes(field))
  const inOrder = fields.length === BRIEF_CONTRACT_FIELDS.length &&
    fields.every((field, index) => field === BRIEF_CONTRACT_FIELDS[index])
  const why = contractAt === -1
    ? 'the contract paragraph is gone'
    : [
      missing.length > 0 ? `missing ${missing.join(', ')}` : '',
      unexpected.length > 0 ? `unexpected ${unexpected.join(', ')}` : '',
      !inOrder && missing.length === 0 && unexpected.length === 0 ? 'the fields are out of order' : '',
    ].filter((part) => part !== '').join('; ')
  check(`${BRIEF}: keeps every field of the brief contract${why === '' ? '' : ` (${why})`}`,
    contractAt !== -1 && missing.length === 0 && unexpected.length === 0 && inOrder)
}

console.log(`SUITE CHECKS: ${checks}`)
console.log(failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`)
process.exit(failures === 0 ? 0 : 1)
