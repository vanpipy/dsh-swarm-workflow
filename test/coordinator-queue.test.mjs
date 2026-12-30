// The C-3 round's own checks: the Coordinator's prompt states the review queue
// and the board-closure policy, the README's corrected statements say what the
// code does, the shipped severity vocabulary is the three the queue accepts,
// and the pinned-literal corpus is its generator's current output.
//
// Every check reads the tree relative to this file, so a COPY of the repository
// outside the working tree can be mutated and this suite run against it. A
// failure names the check; a check that cannot fail would prove nothing.
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')

const checks = []
let failures = 0

/**
 * Record one check.
 *
 * @param {string} name - what the check is about.
 * @param {boolean} ok - whether the check holds.
 * @param {string} [detail] - what the check saw.
 * @returns {void}
 */
function check(name, ok, detail = '') {
  checks.push({ name, ok, detail })
  if (!ok) failures += 1
}

/**
 * One file of the tree with its line endings normalised.
 *
 * @param {string} relative - path relative to the repository root.
 * @returns {string} the text.
 */
function read(relative) {
  return readFileSync(join(root, relative), 'utf8').replace(/\r\n/g, '\n')
}

/**
 * Collapse every run of whitespace to one space, so a sentence reads the same
 * whichever way the file wraps it.
 *
 * @param {string} text - the text.
 * @returns {string} the collapsed text.
 */
function collapse(text) {
  return text.replace(/\s+/g, ' ').trim()
}

/**
 * The bytes of a normalised text.
 *
 * @param {string} text - the normalised text.
 * @returns {number} the byte count.
 */
function bytes(text) {
  return Buffer.byteLength(text, 'utf8')
}

/**
 * One section of a markdown file: the heading and everything up to the next
 * second-level heading.
 *
 * @param {string} text - the markdown.
 * @param {string} heading - the heading line, without its newline.
 * @returns {string} the section, or '' when the heading is absent.
 */
function section(text, heading) {
  const start = text.indexOf(`${heading}\n`)
  if (start === -1) return ''
  const rest = text.slice(start + heading.length + 1)
  const next = rest.search(/^## /m)
  return next === -1 ? text.slice(start) : text.slice(start, start + heading.length + 1 + next)
}

// C31-1: the queue is named once, and the prompt says what the Coordinator
// does with each operation and who may pass `accepted`.
const coordinator = read('swarm-prompt.md')
const queueCommands = ['swarm_review_open', 'swarm_review_record', 'swarm_review_attest', 'swarm_review_accept', 'swarm_review_integrate']
check('C31-1 the Coordinator prompt states the ordered review protocol and exact integration requirement',
  queueCommands.every(name => coordinator.includes(`\`${name}\``))
  && collapse(coordinator).includes('do not bypass the gate with cherry-pick')
  && collapse(coordinator).includes('only after every required role has demonstrated every assigned criterion'), coordinator)

// C31-2: the board-closure policy and the lane's read path.
const boardClause = collapse("A delegated lane is not a team member, so its board write is refused. The Coordinator closes every row it opened. Label any assigned Board task ID separately in the brief, using the ID returned by the Board. Timeline tasks track progress only. A bound review needs no Board row. Only for an explicit Board assignment does the Reviewer read the row with `swarm_task` (`list` or `get`) and report its ID. If unavailable, ask the Coordinator for the task text.")
check('C31-2 the Coordinator prompt states who closes the board row and how a lane reads it',
  collapse(coordinator).includes(boardClause),
  `board clause present: ${collapse(coordinator).includes(boardClause)}`)

// C31-4: the README's three corrected statements.
const readme = collapse(read('README.md'))
const gatingSentences = [
  'Swarm role prompts, and the roles they grant, load only in sessions that opt into a Swarm preset.',
  "The `swarm_*` primitives register globally in every session, and the plugin's skills synchronise on every prompt render.",
]
const gatingOld = collapse('Roles, tools, prompt text, and skills are loaded only in sessions that opt into a Swarm preset.')
const gatingMissing = gatingSentences.filter((sentence) => !readme.includes(sentence))
check("C31-4 the README says what is preset-gated and that the primitives and skills load globally",
  gatingMissing.length === 0 && !readme.includes(gatingOld),
  `missing: ${gatingMissing.length}; old claim still present: ${readme.includes(gatingOld)}`)

const reviewerSentences = [
  'The Coordinator may call every bundle primitive.',
  "The Reviewer may read and search (`read`, `grep`, `glob`), load guidance (`skill`), list skills (`swarm_skills`), read the graph (`swarm_graph`), read the board (`swarm_task`), read the queue (`swarm_review`), and submit bound evidence (`swarm_review_record`), whose one write is a single item file under `.agents/reviews/`.",
  "Its board writes (`claim`, `complete`, `release`, `set_dependencies`) are refused, and write tools are also disabled in its preset.",
  'The Developer may only use `swarm_skills` among bundle primitives.',
  'Tester can also submit its own structured claims with `swarm_review_attest` when bound; it cannot read the queue or change a review or its state.',
  'Nested worker Agents under those two presets are also denied the fixed specialist dispatch tools.',
]
const reviewerOld = collapse('The Reviewer is restricted to read, search, skill loading, and the skill catalog it reads before it plans')
const reviewerOldDeny = collapse('The Developer and Tester presets are denied `swarm_review`, `swarm_graph`, and `swarm_task`.')
const reviewerMissing = reviewerSentences.filter((sentence) => !readme.includes(sentence))
check("C31-4 the README lists the Reviewer's real tools, its one queue write and its refused board writes",
  reviewerMissing.length === 0 && !readme.includes(reviewerOld) && !readme.includes(reviewerOldDeny),
  `missing sentences: ${reviewerMissing.length}; old claims present: ${readme.includes(reviewerOld) || readme.includes(reviewerOldDeny)}`)

const taskRow = collapse('| `swarm_task` | read and update the shared board: the Coordinator owns the writes and closes every row it opened; the Reviewer reads and reports an explicitly assigned Board ID only, never a Timeline ID | `agentTeams` |')
const reviewRow = collapse("| `swarm_review` | read-only queue queries: scan, list and show | tool registry |")
const taskRowOld = collapse('| `swarm_task` | read and update the shared board | `agentTeams` |')
const reviewRowOld = collapse('| `swarm_review` | read and update review queues under `.agents/reviews` | tool registry |')
check("C31-4 the README primitives table says who updates the board and the review queue",
  readme.includes(taskRow) && readme.includes(reviewRow) && !readme.includes(taskRowOld) && !readme.includes(reviewRowOld),
  `swarm_task row present: ${readme.includes(taskRow)}; swarm_review row present: ${readme.includes(reviewRow)}; old rows present: ${readme.includes(taskRowOld) || readme.includes(reviewRowOld)}`)

const worktreeRow = collapse('| `swarm_worktree` | create or enter a lane worktree; the Coordinator preset may call it, and Developer, Tester and Reviewer presets are refused | `worktrees` |')
const childRow = collapse('| `swarm_child` | list, steer, or stop delegated children; the Coordinator preset controls lanes, and Developer, Tester and Reviewer presets are refused | `subagents` |')
const worktreeRowOld = collapse('| `swarm_worktree` | create or enter a lane worktree | `worktrees` |')
const childRowOld = collapse('| `swarm_child` | list, steer, or stop delegated children | `subagents` |')
check('C31-4 the README names which presets may use child-lane control and lane worktrees',
  readme.includes(worktreeRow) && readme.includes(childRow) && !readme.includes(worktreeRowOld) && !readme.includes(childRowOld),
  `swarm_worktree row present: ${readme.includes(worktreeRow)}; swarm_child row present: ${readme.includes(childRow)}; old rows present: ${readme.includes(worktreeRowOld) || readme.includes(childRowOld)}`)

// C31-7: one severity vocabulary, the three the queue accepts. "Out of scope"
// stays as a scope statement and is not listed as a severity.
const overlay = read('prompt-overlay.md')
const overlayParagraph = overlay.split(/\n[ \t]*\n/).find((paragraph) => paragraph.includes('Classify findings by impact:')) ?? ''
const overlayLabels = [...overlayParagraph.matchAll(/\*\*([^*]+)\*\*/g)].map((match) => match[1].trim().toLowerCase())
const overlayScope = collapse('Out of scope is not a severity: it is unrelated to the change.')
check('C31-7 the overlay classifies findings with exactly the three queue severities and scopes out-of-scope as scope',
  overlayLabels.join('|') === 'blocking|material|non-blocking'
  && collapse(overlayParagraph).includes(overlayScope)
  && !/\*\*out of scope\*\*/i.test(overlayParagraph),
  `labels: ${overlayLabels.join(', ') || '(none)'}; scope statement present: ${collapse(overlayParagraph).includes(overlayScope)}`)

const craft = read('skills/swarm-engineering/reviewer.md')
const craftSection = section(craft, '## 7. The severity vocabulary')
const craftLabels = [...craftSection.matchAll(/\*\*([^*]+)\*\*/g)].map((match) => match[1].trim().toLowerCase())
const craftScope = collapse('Out of scope is unrelated work, not a severity.')
check('C31-7 the craft reviewer classifies findings with exactly the three queue severities and scopes out-of-scope as scope',
  craftLabels.join('|') === 'blocking|material|non-blocking'
  && collapse(craftSection).includes('Use these three only.')
  && collapse(craftSection).includes(craftScope)
  && !/\*\*out of scope\*\*/i.test(craftSection),
  `labels: ${craftLabels.join(', ') || '(none)'}; three-only sentence: ${collapse(craftSection).includes('Use these three only.')}; scope statement present: ${collapse(craftSection).includes(craftScope)}`)

check('C31-7 the overlay and craft reviewer stay within recorded budgets',
  bytes(overlay) <= 4990 && bytes(craft) <= 5388,
  `prompt-overlay.md ${bytes(overlay)} B (ceiling 4990); skills/swarm-engineering/reviewer.md ${bytes(craft)} B (ceiling 5388)`)
check('the shared prompt does not prescribe the failed empty-reason retry',
  !collapse(overlay).includes('On an empty-justification error retry'), overlay)

// C31-8: the pinned-literal corpus is its generator's output. The generator is
// run against this copy of the tree, so a mutated copy measures only itself.
const HEADER = /^pinned literals found in the suites: (\d+) \((\d+) present in the shipped prompt and skill files, (\d+) not found\)$/

/**
 * Parse the generator's header line.
 *
 * @param {string} text - a generator report.
 * @returns {{line: string, total: number, present: number, notFound: number} | null} the counts.
 */
function parseHeader(text) {
  const line = text.split('\n').map((entry) => entry.trim()).find((entry) => entry.length > 0) ?? ''
  const match = HEADER.exec(line)
  if (match === null) return null
  return { line, total: Number(match[1]), present: Number(match[2]), notFound: Number(match[3]) }
}

/**
 * Count the rows the corpus actually holds under its two row sections.
 *
 * @param {string} text - the corpus report.
 * @returns {{total: number, present: number, notFound: number}} the row counts.
 */
function countRows(text) {
  let mode = ''
  let present = 0
  let notFound = 0
  for (const line of text.replace(/^\uFEFF/, '').split('\n').slice(1)) {
    if (line.startsWith('--- ')) {
      if (line.startsWith('--- the pinned literals that live')) mode = 'present'
      else if (line.startsWith('--- literals the suites assert')) mode = 'missing'
      else mode = 'other'
      continue
    }
    if (line.trim() === '') {
      if (mode === 'present' || mode === 'missing') mode = ''
      continue
    }
    if (mode === 'present') present += 1
    else if (mode === 'missing') notFound += 1
  }
  return { total: present + notFound, present, notFound }
}

const generated = spawnSync(process.execPath, [join(root, '.agents', 'pinned-literals.mjs')], {
  cwd: root,
  encoding: 'utf8',
  maxBuffer: 64 * 1024 * 1024,
})
const generatorOutput = (generated.stdout ?? '').replace(/\r\n/g, '\n').replace(/^\uFEFF/, '')
const corpusText = readFileSync(join(root, '.agents', 'pinned-literals.txt'), 'utf16le')
  .replace(/^\uFEFF/, '')
  .replace(/\r\n/g, '\n')
const generatorHeader = parseHeader(generatorOutput)
const corpusHeader = parseHeader(corpusText)
const rows = countRows(corpusText)

check("C31-8 the pinned-literal corpus is the generator's current output",
  generated.status === 0 && generatorOutput.trimEnd().length > 0 && generatorOutput.trimEnd() === corpusText.trimEnd(),
  `generator exit ${generated.status}; file header: ${corpusHeader?.line ?? '(unreadable)'}; generator header: ${generatorHeader?.line ?? '(unreadable)'}`)

check('C31-8 the pinned-literal header agrees with the generator counts and the rows the file holds',
  generated.status === 0
  && generatorHeader !== null
  && corpusHeader !== null
  && corpusHeader.total === generatorHeader.total
  && corpusHeader.present === generatorHeader.present
  && corpusHeader.notFound === generatorHeader.notFound
  && corpusHeader.total === rows.total
  && corpusHeader.present === rows.present
  && corpusHeader.notFound === rows.notFound,
  `header: ${corpusHeader === null ? '(unreadable)' : `${corpusHeader.total} total / ${corpusHeader.present} present / ${corpusHeader.notFound} not found`}; rows: ${rows.total} / ${rows.present} / ${rows.notFound}; generator: ${generatorHeader === null ? '(unreadable)' : `${generatorHeader.total} / ${generatorHeader.present} / ${generatorHeader.notFound}`}`)

console.log(`SUITE CHECKS: ${checks.length}`)
console.log(failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`)
for (const entry of checks.filter((entry) => !entry.ok)) {
  console.log(`FAILED: ${entry.name}${entry.detail === '' ? '' : ` (${entry.detail})`}`)
}
process.exit(failures === 0 ? 0 : 1)
