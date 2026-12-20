/**
 * Behavioural suite for tools/lane/activity.mjs — the lane's own activity,
 * measured off the host's session record.
 *
 * The suite drives the tool as a child process, the way a coordinator runs it,
 * over a fixture store of synthetic transcripts it writes itself. Nothing here
 * reads the machine's real session store, so the suite passes on a machine
 * that has never run a lane.
 *
 * The checks cover the things the tool exists for:
 *
 *   1. the three ways a coordinator names a lane — by session id, by a
 *      substring of its label, by its parent session — all find the lane;
 *   2. a lane that re-reads one path, compacts, and never edits is reported
 *      THRASHING, with the evidence that carries the verdict;
 *   3. a lane that edits is reported WORKING, and a lane that only read is
 *      reported READING;
 *   4. a lane that has been silent is reported IDLE, and the verdict of its
 *      last turn is named beside it — "it stopped" and "it stopped because it
 *      was looping" are different facts, and only the second one says what to
 *      do about it;
 *   5. one file read by two spellings (absolute and relative to the lane's
 *      cwd) is one file: the re-read count is not split in two;
 *   6. the distance from the last edit is reported, in steps;
 *   7. the failures are refusals: a lane that is not there is named, a
 *      transcript that cannot be decoded is named, both on stderr with a
 *      non-zero exit;
 *   8. the store is read and never written: the fixture's files come out
 *      byte for byte as they went in, and no file appears that was not there.
 *   9. a lane that navigates with the host's own `lsp` tool has read the file
 *      it named: the read count and the path both count that call, because the
 *      navigation moved from this plugin's own tool to the host's. The fixture
 *      names the path the way the host names it, `file_path`, and keeps one
 *      lane in the camelCase spelling, which is the fallback and not the host's
 *      own spelling.
 *
 * LANE_ACTIVITY points the suite at another copy of the tool. That is how the
 * fault-injection run proves these checks discriminate: the same suite and the
 * same fixture, against the tool that mis-reads the verdict.
 *
 * Run it with the host's own binary as Node:
 *   $env:ELECTRON_RUN_AS_NODE="1"
 *   & "D:\software\dsh\DeepSeek Harness.exe" test/lane-activity.test.mjs
 * or with any Node: npm test
 */
import { spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import zlib from 'node:zlib'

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

/** the tool under test */
const TOOL_PATH = fileURLToPath(new URL('../tools/lane/activity.mjs', import.meta.url))

/** the tool the suite drives: the copy under test, or the one in the tree */
const TOOL = process.env.LANE_ACTIVITY !== undefined && process.env.LANE_ACTIVITY !== ''
  ? process.env.LANE_ACTIVITY
  : TOOL_PATH

/**
 * Run the tool as a child process, the way a coordinator runs it.
 * @param {string[]} args - the arguments after the script name.
 * @returns {{ status: number, stdout: string, stderr: string, answer: object|null }}
 *   the exit status, both streams, and the answer when stdout held one JSON
 *   document.
 */
function run(args) {
  const env = { ...process.env }
  // Under Electron-as-node the child is the host binary; without this it would
  // open the app instead of running the script.
  if (process.versions.electron !== undefined) env.ELECTRON_RUN_AS_NODE = '1'
  const result = spawnSync(process.execPath, [TOOL, ...args], { encoding: 'utf8', env })
  const stdout = result.stdout ?? ''
  let answer = null
  try {
    answer = JSON.parse(stdout)
  } catch {
    answer = null
  }
  return { status: result.status === null ? 1 : result.status, stdout, stderr: result.stderr ?? '', answer }
}

// --- the fixture -------------------------------------------------------------------

/** the store the fixture lives in */
const store = mkdtempSync(join(tmpdir(), 'lane-activity-'))
/** the workspace the fixture lanes claim to work in */
const workspace = join(store, 'workspace')
mkdirSync(workspace, { recursive: true })

/** the file the thrashing lane keeps re-reading */
const HOT_FILE = join(workspace, 'hot.go')
writeFileSync(HOT_FILE, 'package hot\n')

/** the file the working lane edits */
const EDITED_FILE = join(workspace, 'edited.go')
writeFileSync(EDITED_FILE, 'package edited\n')

/** the file the fallback lane names in the camelCase spelling */
const FALLBACK_FILE = join(workspace, 'fallback.go')
writeFileSync(FALLBACK_FILE, 'package fallback\n')

/** the clock the fixture speaks in */
const NOW = Date.parse('2026-12-12T12:00:00.000Z')
/** how old the idle lane's last activity is: three hours */
const IDLE_BY = NOW - 3 * 60 * 60 * 1000

/**
 * Build a transcript's records.
 *
 * The shapes are the host's own: a session record carries the cwd and the
 * parent, a descriptor carries the label, a turn carries its number, a tool
 * call carries its name and its arguments as a JSON string, and a compaction
 * carries nothing but its type.
 *
 * @param {object} spec - the lane to write down.
 * @returns {object[]} the records, in the order the host writes them.
 */
function records(spec) {
  const out = []
  const push = (type, time, data) => out.push({ type, time, ...(data === undefined ? {} : { data }) })
  // The host writes the session's own fields at the top level of the record.
  out.push({
    type: 'session',
    version: 4,
    id: spec.id,
    createdAt: spec.startedAt,
    cwd: spec.cwd ?? workspace,
    parentSession: spec.parent ?? null,
    isSeeded: false,
    origin: 'subagent',
    delegationDepth: 1,
  })
  if (spec.label !== null) push('subagent/descriptor', spec.startedAt, { label: spec.label })
  push('turn/start', spec.startedAt, { turn: 1 })
  let step = 0
  for (const action of spec.actions) {
    step += 1
    push('step/start', action.time, { turn: 1, step })
    if (action.kind === 'tool') {
      push('tool/call', action.time, {
        turn: 1,
        step,
        callId: `call-${step}`,
        name: action.name,
        arguments: JSON.stringify(action.args ?? {}),
      })
    } else if (action.kind === 'compaction') {
      push('compaction/start', action.time, { turn: 1, step })
    } else if (action.kind === 'end') {
      push('turn/end', action.time, { turn: 1 })
    }
    push('step/end', action.time, { turn: 1, step })
  }
  push('turn/end', spec.lastTime, { turn: 1 })
  return out
}

/**
 * Write one lane's transcript into the fixture store.
 *
 * Half the lanes are written as the host writes them (zstd compressed), half
 * as plain JSON lines, so both shapes the tool reads are exercised.
 *
 * @param {object} spec - the lane to write down.
 * @returns {string} the session id.
 */
function writeLane(spec) {
  const dir = join(store, 'store', 'ws', spec.id)
  mkdirSync(dir, { recursive: true })
  const text = records(spec).map((record) => JSON.stringify(record)).join('\n')
  const compressed = spec.compressed === true
  const file = join(dir, compressed ? 'session.v4.jsonl.zstd' : 'session.v4.jsonl')
  writeFileSync(file, compressed ? zlib.zstdCompressSync(Buffer.from(text, 'utf8')) : text, 'utf8')
  return spec.id
}

const tool = (name, args, time) => ({ kind: 'tool', name, args, time })

// 1 — the lane that loops: six reads of one path, two compactions, no edit
const thrashId = writeLane({
  id: 'aaaa-1111-2222-3333-444444444444',
  label: 'the thrashing lane',
  parent: 'parent-1111',
  startedAt: NOW - 60 * 60 * 1000,
  lastTime: NOW - 30 * 60 * 1000,
  compressed: true,
  actions: [
    tool('read', { file_path: HOT_FILE }, NOW - 60 * 60 * 1000 + 1000),
    tool('read', { file_path: HOT_FILE }, NOW - 60 * 60 * 1000 + 2000),
    tool('read', { file_path: HOT_FILE }, NOW - 60 * 60 * 1000 + 3000),
    tool('read', { file_path: 'hot.go' }, NOW - 60 * 60 * 1000 + 4000),
    tool('read', { file_path: HOT_FILE }, NOW - 60 * 60 * 1000 + 5000),
    { kind: 'compaction', time: NOW - 60 * 60 * 1000 + 6000 },
    tool('read', { file_path: HOT_FILE }, NOW - 60 * 60 * 1000 + 7000),
    { kind: 'compaction', time: NOW - 60 * 60 * 1000 + 8000 },
    tool('read', { file_path: HOT_FILE }, NOW - 60 * 60 * 1000 + 9000),
  ],
})

// 2 — the lane that works: it reads and it edits
const workingId = writeLane({
  id: 'bbbb-1111-2222-3333-444444444444',
  label: 'the working lane',
  parent: 'parent-1111',
  startedAt: NOW - 60 * 60 * 1000,
  lastTime: NOW - 20 * 60 * 1000,
  compressed: false,
  actions: [
    tool('read', { file_path: EDITED_FILE }, NOW - 60 * 60 * 1000 + 1000),
    tool('edit', { file_path: EDITED_FILE, old_string: 'a', new_string: 'b' }, NOW - 60 * 60 * 1000 + 2000),
    tool('edit', { file_path: EDITED_FILE, old_string: 'b', new_string: 'c' }, NOW - 60 * 60 * 1000 + 3000),
    tool('read', { file_path: EDITED_FILE }, NOW - 60 * 60 * 1000 + 4000),
    tool('read', { file_path: EDITED_FILE }, NOW - 60 * 60 * 1000 + 5000),
  ],
})

// 3 — the lane that only read, and that stopped three hours ago
const idleId = writeLane({
  id: 'cccc-1111-2222-3333-444444444444',
  label: 'the idle lane',
  parent: 'parent-2222',
  startedAt: IDLE_BY - 60 * 60 * 1000,
  lastTime: IDLE_BY,
  compressed: true,
  actions: [
    tool('read', { file_path: EDITED_FILE }, IDLE_BY - 2000),
    tool('read', { file_path: EDITED_FILE }, IDLE_BY - 1000),
  ],
})

// 4 — the lane with no descriptor: it has no label to be found by
const namelessId = writeLane({
  id: 'dddd-1111-2222-3333-444444444444',
  label: null,
  parent: 'parent-2222',
  startedAt: NOW - 60 * 60 * 1000,
  lastTime: NOW - 10 * 60 * 1000,
  compressed: false,
  actions: [tool('read', { file_path: EDITED_FILE }, NOW - 60 * 60 * 1000 + 1000)],
})

// 5 — the lane that navigates with the host's own lsp tool: the navigation
// moved from this plugin's own tool to the host's, and the read accounting
// follows it. The host's own tool sends `file_path`, so the fixture sends
// `file_path` too: a spelling the host never sends would prove nothing.
const navigatingId = writeLane({
  id: '9999-1111-2222-3333-444444444444',
  label: 'the navigating lane',
  parent: 'parent-3333',
  startedAt: NOW - 60 * 60 * 1000,
  lastTime: NOW - 10 * 60 * 1000,
  compressed: false,
  actions: [
    tool('lsp', { operation: 'documentSymbols', file_path: HOT_FILE }, NOW - 60 * 60 * 1000 + 1000),
  ],
})

// 6 — a transcript that cannot be decoded
const brokenDir = join(store, 'store', 'ws', 'eeee-1111-2222-3333-444444444444')
mkdirSync(brokenDir, { recursive: true })
writeFileSync(join(brokenDir, 'session.v4.jsonl.zstd'), 'this is not a zstd frame\n', 'utf8')

// 7 - the same call in the camelCase spelling: the fallback the reader keeps,
// and not the spelling the host sends
const fallbackId = writeLane({
  id: '8888-1111-2222-3333-444444444444',
  label: 'the fallback lane',
  parent: 'parent-3333',
  startedAt: NOW - 60 * 60 * 1000,
  lastTime: NOW - 10 * 60 * 1000,
  compressed: false,
  actions: [
    tool('lsp', { operation: 'documentSymbols', filePath: FALLBACK_FILE }, NOW - 60 * 60 * 1000 + 1000),
  ],
})

const storeDir = join(store, 'store')

// --- 1: the three ways to name a lane ---------------------------------------------

const bySession = run(['--store', storeDir, '--session', thrashId])
check('a lane is found by its session id', bySession.status === 0 && bySession.stdout.includes(thrashId), `exit ${bySession.status}: ${bySession.stderr}`)

const byLabel = run(['--store', storeDir, '--lane', 'thrashing'])
check('a lane is found by a substring of its label', byLabel.status === 0 && byLabel.stdout.includes(thrashId), `exit ${byLabel.status}: ${byLabel.stderr}`)

const byParent = run(['--store', storeDir, '--parent', 'parent-1111'])
check('a lane is found by its parent session', byParent.status === 0 && byParent.stdout.includes(thrashId), `exit ${byParent.status}: ${byParent.stderr}`)

const nameless = run(['--store', storeDir, '--session', namelessId])
check('a lane with no descriptor is reported without a label', nameless.status === 0 && nameless.stdout.includes('(none)'), `exit ${nameless.status}: ${nameless.stderr}`)

// --- 2: the verdicts ---------------------------------------------------------------

const thrash = run(['--store', storeDir, '--session', thrashId, '--idle-minutes', '99999'])
check('a lane that loops is reported thrashing', thrash.status === 0 && thrash.stdout.includes('verdict          thrashing'), thrash.stdout.slice(0, 400))
check('the thrashing verdict names the path it re-read', thrash.stdout.includes('hot.go'), thrash.stdout.slice(0, 400))
check('the thrashing verdict names the compactions', thrash.stdout.includes('compaction'), thrash.stdout.slice(0, 400))
check('the thrashing verdict names the absence of an edit', thrash.stdout.includes('no edit'), thrash.stdout.slice(0, 400))
check('the timeline names the thrashing turn', /^ {6}\s*1\s{2}.*\bthrashing$/m.test(thrash.stdout), thrash.stdout.slice(-400))

const working = run(['--store', storeDir, '--session', workingId, '--idle-minutes', '99999'])
check('a lane that edits is reported working', working.status === 0 && working.stdout.includes('verdict          working'), working.stdout.slice(0, 400))
check('the working lane is counted as editing', /edits\s+2/.test(working.stdout), working.stdout.slice(0, 400))

const idle = run(['--store', storeDir, '--session', idleId])
check('a lane that has been silent is reported idle', idle.status === 0 && idle.stdout.includes('verdict          idle'), idle.stdout.slice(0, 400))
check('the idle verdict names the verdict of the last turn', idle.stdout.includes('the last turn (1) was reading'), idle.stdout.slice(0, 400))

// --- 3: the counts -----------------------------------------------------------------

const thrashJson = run(['--store', storeDir, '--session', thrashId, '--idle-minutes', '99999', '--json'])
check('the json answer is one document', thrashJson.status === 0 && thrashJson.answer !== null, `exit ${thrashJson.status}: ${thrashJson.stderr}`)
const thrashProfile = Array.isArray(thrashJson.answer) ? thrashJson.answer[0] : thrashJson.answer
check('the json answer carries the verdict', thrashProfile?.verdict === 'thrashing', JSON.stringify(thrashProfile?.verdict))
check('the json answer carries the evidence', Array.isArray(thrashProfile?.evidence) && thrashProfile.evidence.length > 0, JSON.stringify(thrashProfile?.evidence))
const hotReads = thrashProfile?.readsByPath?.[HOT_FILE]
check('one file read by two spellings is one file', hotReads === 7, `the hot file was read ${hotReads} times; the fixture read it seven times`)
check('the read count is reported', thrashProfile?.reads === 7, `the lane made ${thrashProfile?.reads} reads; the fixture made seven`)

const workingJson = run(['--store', storeDir, '--session', workingId, '--idle-minutes', '99999', '--json'])
const workingProfile = Array.isArray(workingJson.answer) ? workingJson.answer[0] : workingJson.answer
check('the distance from the last edit is reported', workingProfile?.stepsSinceLastEdit === 2, `the last edit was ${workingProfile?.stepsSinceLastEdit} steps back; the fixture has two steps after it`)
check('the edited path is reported', Array.isArray(workingProfile?.editedPaths) && workingProfile.editedPaths.length === 2, JSON.stringify(workingProfile?.editedPaths))
check('the lane reports its own label', workingProfile?.label === 'the working lane', JSON.stringify(workingProfile?.label))
check('the lane reports its parent', workingProfile?.parent === 'parent-1111', JSON.stringify(workingProfile?.parent))

const navigatingJson = run(['--store', storeDir, '--session', navigatingId, '--idle-minutes', '99999', '--json'])
const navigatingProfile = Array.isArray(navigatingJson.answer) ? navigatingJson.answer[0] : navigatingJson.answer
check("the host's own lsp tool counts as a read", navigatingProfile?.reads === 1, `the lane made ${navigatingProfile?.reads} reads; the fixture made one lsp call`)
check('the path the lsp tool named is the path that was read', navigatingProfile?.readsByPath?.[HOT_FILE] === 1, JSON.stringify(navigatingProfile?.readsByPath))

const fallbackJson = run(['--store', storeDir, '--session', fallbackId, '--idle-minutes', '99999', '--json'])
const fallbackProfile = Array.isArray(fallbackJson.answer) ? fallbackJson.answer[0] : fallbackJson.answer
check('the camelCase spelling of the path is a fallback and counts as a read too', fallbackProfile?.reads === 1, `the lane made ${fallbackProfile?.reads} reads; the fixture made one lsp call`)
check('the path the fallback named is the path that was read', fallbackProfile?.readsByPath?.[FALLBACK_FILE] === 1, JSON.stringify(fallbackProfile?.readsByPath))

// --- 4: the refusals ---------------------------------------------------------------

const missing = run(['--store', storeDir, '--session', 'ffff-0000-0000-0000-000000000000'])
check('a lane that is not there is refused by name', missing.status !== 0 && missing.stderr.includes('ffff-0000-0000-0000-000000000000'), `exit ${missing.status}: ${missing.stderr}`)

const noLane = run(['--store', storeDir, '--lane', 'no such lane anywhere'])
check('a lane name that matches nothing is refused by name', noLane.status !== 0 && noLane.stderr.includes('no such lane anywhere'), `exit ${noLane.status}: ${noLane.stderr}`)

const broken = run(['--store', storeDir, '--session', 'eeee-1111-2222-3333-444444444444'])
check('a transcript that cannot be decoded is refused', broken.status !== 0 && broken.stderr.length > 0, `exit ${broken.status}: ${broken.stderr}`)

const noStore = run(['--store', join(store, 'there-is-no-store-here'), '--session', thrashId])
check('a store that is not there is refused by path', noStore.status !== 0 && noStore.stderr.includes('there-is-no-store-here'), `exit ${noStore.status}: ${noStore.stderr}`)

const noArgs = run(['--store', storeDir])
check('a run with nothing to look for exits non-zero', noArgs.status !== 0, `exit ${noArgs.status}`)

const help = run(['--help'])
check('the usage names the ways to name a lane', help.stdout.includes('--session') && help.stdout.includes('--lane') && help.stdout.includes('--parent'), help.stdout)

// --- 5: the store is read and never written ----------------------------------------

const before = readdirSync(storeDir, { recursive: true })
  .map((name) => join(storeDir, String(name)))
  .sort()
  .map((file) => `${file}:${statSync(file).size}:${statSync(file).mtimeMs}`)
run(['--store', storeDir, '--session', thrashId])
run(['--store', storeDir, '--lane', 'lane'])
const after = readdirSync(storeDir, { recursive: true })
  .map((name) => join(storeDir, String(name)))
  .sort()
  .map((file) => `${file}:${statSync(file).size}:${statSync(file).mtimeMs}`)
check('the tool writes nothing into the store', before.join('\n') === after.join('\n'), 'the store changed under the tool')

// --- 6: the fixture holds still ------------------------------------------------------

check(
  'the thrashing lane reads the file it loops on',
  readFileSync(HOT_FILE, 'utf8') === 'package hot\n',
  'the tool changed a file in the lane\'s workspace',
)

rmSync(store, { recursive: true, force: true })

console.log(`SUITE CHECKS: ${checks.length}`)
console.log(failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`)
for (const entry of checks.filter((entry) => !entry.ok)) {
  console.log(`FAILED: ${entry.name}${entry.detail === '' ? '' : ` (${entry.detail})`}`)
}
process.exit(failures === 0 ? 0 : 1)
