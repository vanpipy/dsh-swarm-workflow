#!/usr/bin/env node
/**
 * activity.mjs — measure one lane's activity from the host's own session record.
 *
 *   node tools/lane/activity.mjs --lane "graph-reviewer"
 *   node tools/lane/activity.mjs --session 1799d83d-ed97-4451-af2f-a6eb1f00cddf
 *   node tools/lane/activity.mjs --parent 842c08b8-f859-4d80-b381-afac48af6eb4
 *   node tools/lane/activity.mjs --lane "go-semantics" --json
 *
 * Why this file exists. A lane in a compaction loop and a lane that is thinking
 * look the same from the outside: both write nothing. The difference is in the
 * record. The loop re-reads the same path turn after turn, compacts again, and
 * never gets as far as an edit; the thinker reads once, then edits. A
 * coordinator that cannot see that difference waits for a lane that is not
 * coming back, and a "no file written" signal cannot tell the two apart.
 *
 * The host writes every session as
 * `<store>/<workspace>/<session id>/session.v4.jsonl.zstd`: one JSON record per
 * line, zstd compressed. This file reads that record and reports what the lane
 * did:
 *
 *   - identity: the session id, the label (the description the lane was
 *     spawned with), the cwd, the parent session, the age, the last activity;
 *   - shape: the turns, the steps, the tool calls in total and by tool;
 *   - reads: every path the lane read, and how many times it read each;
 *   - changes: every file the lane wrote or edited, and the turn each
 *     happened in;
 *   - compactions: the ones the lane asked for and the ones the proxy made;
 *   - distance from a change: the steps since the lane's last edit;
 *   - the per-turn timeline: the calls, the distinct paths read, the edits,
 *     the compactions and the seconds each turn took;
 *   - a verdict, with the evidence that carries it.
 *
 * The verdict is one of four, and it is decided turn by turn, because a lane's
 * last turn is the state it is in and its earlier turns are its history:
 *
 *   thrashing  the turn made at least five reads, and either compacted or
 *              read one path three times, and edited nothing;
 *   working    the turn edited something;
 *   reading    the turn read, and edited nothing;
 *   idle       the lane has not been active for `--idle-minutes` minutes; the
 *              verdict of its last turn is reported beside it, because "it
 *              stopped" and "it stopped because it was looping" are different
 *              facts.
 *
 * The lane's own verdict is the verdict of its last turn, unless the lane has
 * been idle for longer than the threshold.
 *
 * The store is read, never written. A lane that is not in the store is named
 * as missing: this file never prints a lane it did not read. Every failure is
 * a refusal that names what went wrong, on stderr, with a non-zero exit.
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'

/** the tools whose call names a file the lane read */
const READ_TOOLS = new Set(['read', 'read_image', 'swarm_lsp'])
/** the tools whose call names a file the lane changed */
const EDIT_TOOLS = new Set(['write', 'edit'])
/** the tools that search without naming a single file */
const SEARCH_TOOLS = new Set(['grep', 'glob'])
/** the tools that run a command rather than touch a named file */
const COMMAND_TOOLS = new Set(['pwsh'])

/** the flags that take a value, and what the value is */
const VALUE_FLAGS = {
  session: 'a session id',
  lane: 'a substring of the lane label',
  parent: 'a parent session id',
  store: 'the session store directory',
  limit: 'how many sessions to scan',
  'idle-minutes': 'the idle threshold in minutes',
}

/**
 * Split argv into flags and positional arguments.
 *
 * A value-taking flag takes its value after the `=` or as the next token, and
 * a value-taking flag without a value is an error the caller reports, never a
 * boolean: the value must not drift into the positional list.
 *
 * @param {string[]} argv the arguments after the script name
 * @returns {{ flags: object, positional: string[], error: string|null }} the
 *   flags and the positional arguments, and the message for a flag that was
 *   given without its value
 */
export function parseArgs(argv) {
  const flags = {}
  const positional = []
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (!arg.startsWith('--')) {
      positional.push(arg)
      continue
    }
    const body = arg.slice(2)
    const eq = body.indexOf('=')
    if (eq !== -1) {
      const name = body.slice(0, eq)
      const value = body.slice(eq + 1)
      if (value === '' && VALUE_FLAGS[name] !== undefined) {
        return { flags, positional, error: `--${name} needs a value` }
      }
      flags[name] = value
      continue
    }
    if (VALUE_FLAGS[body] === undefined) {
      flags[body] = true
      continue
    }
    const next = argv[index + 1]
    if (next === undefined || next.startsWith('--')) {
      return { flags, positional, error: `--${body} needs a value` }
    }
    flags[body] = next
    index += 1
  }
  return { flags, positional, error: null }
}

/**
 * The session store: the directory the host writes its sessions under.
 *
 * `DSH_SESSION_DIR` wins, so the suite can point the tool at a fixture.
 *
 * @param {object} flags the parsed flags.
 * @returns {string} the store directory.
 */
export function storeRoot(flags) {
  if (typeof flags.store === 'string') return path.resolve(flags.store)
  if (typeof process.env.DSH_SESSION_DIR === 'string' && process.env.DSH_SESSION_DIR !== '') {
    return path.resolve(process.env.DSH_SESSION_DIR)
  }
  return path.join(os.homedir(), '.dsh', 'sessions')
}

/**
 * Every session in the store, newest first.
 *
 * The store holds one directory per workspace and one per session inside it;
 * a session that has no transcript file is not a session this tool can read,
 * so it is left out rather than reported as empty.
 *
 * @param {string} root the store directory.
 * @returns {Array<{ id: string, dir: string, file: string, mtime: number, size: number }>}
 *   the sessions, newest first.
 */
export function listSessions(root) {
  const sessions = []
  let workspaces
  try {
    workspaces = fs.readdirSync(root, { withFileTypes: true })
  } catch {
    return sessions
  }
  for (const workspace of workspaces) {
    if (!workspace.isDirectory()) continue
    const workspacePath = path.join(root, workspace.name)
    let entries
    try {
      entries = fs.readdirSync(workspacePath, { withFileTypes: true })
    } catch {
      continue
    }
    for (const entry of entries) {
      if (!entry.isDirectory()) continue
      const dir = path.join(workspacePath, entry.name)
      const file = ['session.v4.jsonl.zstd', 'session.v4.jsonl']
        .map((name) => path.join(dir, name))
        .find((candidate) => fs.existsSync(candidate))
      if (file === undefined) continue
      let stat
      try {
        stat = fs.statSync(file)
      } catch {
        continue
      }
      sessions.push({ id: entry.name, dir, file, mtime: stat.mtimeMs, size: stat.size })
    }
  }
  sessions.sort((a, b) => b.mtime - a.mtime)
  return sessions
}

/**
 * Read a transcript into records.
 *
 * @param {string} file the transcript file.
 * @returns {{ records: object[], text: string }} the records and the raw text.
 * @throws {Error} when the file cannot be decoded: the caller turns that into
 *   a refusal that names the file.
 */
export function readRecords(file) {
  const raw = fs.readFileSync(file)
  let text
  if (file.endsWith('.zstd')) {
    if (typeof zlib.zstdDecompressSync !== 'function') {
      throw new Error(
        'this runtime cannot decode the session store: zlib.zstdDecompressSync is missing ' +
          '(Node 22.15 or newer)',
      )
    }
    text = zlib.zstdDecompressSync(raw).toString('utf8')
  } else {
    text = raw.toString('utf8')
  }
  const records = []
  for (const line of text.split('\n')) {
    if (line.trim() === '') continue
    try {
      records.push(JSON.parse(line))
    } catch {
      // A truncated tail line is not a record: the store is appended to while
      // it is read, and the last line may be half written.
    }
  }
  return { records, text }
}

/**
 * The file a tool call names.
 *
 * @param {object} args the parsed arguments of the call.
 * @returns {string|null} the path, or null when the call names no file.
 */
function pathOf(args) {
  if (args === null || typeof args !== 'object') return null
  for (const key of ['file_path', 'filePath', 'path']) {
    const value = args[key]
    if (typeof value === 'string' && value !== '') return value
  }
  return null
}

/**
 * The arguments of a tool call.
 *
 * @param {string|object} raw the recorded arguments.
 * @returns {object} the parsed arguments, empty when they do not parse.
 */
function argsOf(raw) {
  if (raw === null || raw === undefined) return {}
  if (typeof raw === 'object') return raw
  try {
    const parsed = JSON.parse(raw)
    return parsed !== null && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

/**
 * Everything a lane did, read off one transcript.
 *
 * @param {object} entry the session entry from `listSessions`.
 * @returns {object} the profile of the lane.
 */
export function profileOf(entry) {
  const { records } = readRecords(entry.file)
  const header = records.find((record) => record.type === 'session') ?? {}
  const descriptor = records.find((record) => record.type === 'subagent/descriptor') ?? {}
  const title = records.find((record) => record.type === 'session/title') ?? {}

  /**
   * One field of the session record.
   *
   * The host writes the session's own fields at the top level of the record
   * (`id`, `cwd`, `parentSession`, `createdAt`); a record that nests them
   * under `data` is read the same way, so the tool does not depend on one
   * spelling of the header.
   */
  const headerField = (name) => {
    const own = header[name]
    if (typeof own === 'string' || typeof own === 'number') return own
    const nested = header.data?.[name]
    return typeof nested === 'string' || typeof nested === 'number' ? nested : undefined
  }
  const cwd = typeof headerField('cwd') === 'string' ? headerField('cwd') : null

  /**
   * One path, one key: a lane that reads the same file by two spellings (an
   * absolute path and a path relative to its cwd) has read it once, not twice,
   * and the re-read count has to say so.
   */
  const resolve = (file) => {
    if (file === null) return null
    if (path.isAbsolute(file)) return path.normalize(file)
    return path.resolve(cwd ?? process.cwd(), file)
  }

  const toolsByName = {}
  const readsByPath = new Map()
  const editedPaths = []
  const timelineByTurn = new Map()
  let toolCalls = 0
  let reads = 0
  let searches = 0
  let commands = 0
  let compressCalls = 0
  let proxyCompactions = 0
  let steps = 0
  let lastEditSeq = null
  let lastEditStep = null
  let lastEditTurn = null
  let lastEditIndex = null
  let stepsSinceLastEdit = null
  let callsSinceLastEdit = null
  let currentTurn = 0
  let lastActivity = 0
  let ended = false

  const turnEntry = (turn) => {
    const key = turn > 0 ? turn : 0
    let entry = timelineByTurn.get(key)
    if (entry === undefined) {
      entry = {
        turn: key,
        calls: 0,
        reads: 0,
        paths: new Set(),
        pathCounts: new Map(),
        edits: 0,
        compactions: 0,
        first: null,
        last: null,
      }
      timelineByTurn.set(key, entry)
    }
    return entry
  }

  for (const [recordIndex, record] of records.entries()) {
    const time = typeof record.time === 'number' ? record.time : 0
    if (time > lastActivity) lastActivity = time
    if (record.type === 'session/end' || record.type === 'session/end-seed') ended = true
    if (record.type === 'turn/start' && typeof record.data?.turn === 'number') {
      currentTurn = record.data.turn
      turnEntry(currentTurn).first = time
    }
    if (record.type === 'turn/end' && typeof record.data?.turn === 'number') {
      turnEntry(record.data.turn).last = time
    }
    if (record.type === 'step/end') {
      steps += 1
      // A step counts as "since the edit" when it comes after the edit in the
      // record order: the step the change was made in is not distance from it,
      // so the edit's own step is excluded by its turn and its step number.
      const stepNumber = typeof record.data?.step === 'number' ? record.data.step : null
      const stepTurn = typeof record.data?.turn === 'number' ? record.data.turn : currentTurn
      const isTheEditsOwnStep = lastEditTurn !== null && stepTurn === lastEditTurn && stepNumber !== null && stepNumber === lastEditStep
      if (lastEditIndex !== null && recordIndex > lastEditIndex && !isTheEditsOwnStep) {
        stepsSinceLastEdit = (stepsSinceLastEdit ?? 0) + 1
      }
    }
    if (record.type === 'compaction/start') {
      proxyCompactions += 1
      turnEntry(currentTurn).compactions += 1
    }
    if (record.type !== 'tool/call') continue

    const data = record.data ?? {}
    const name = typeof data.name === 'string' ? data.name : '(unnamed)'
    const turn = typeof data.turn === 'number' ? data.turn : currentTurn
    const args = argsOf(data.arguments)
    toolCalls += 1
    toolsByName[name] = (toolsByName[name] ?? 0) + 1
    const entry = turnEntry(turn)
    entry.calls += 1
    if (entry.first === null) entry.first = time
    entry.last = time

    if (READ_TOOLS.has(name)) {
      const file = resolve(pathOf(args))
      reads += 1
      entry.reads += 1
      if (file !== null) {
        readsByPath.set(file, (readsByPath.get(file) ?? 0) + 1)
        entry.paths.add(file)
        entry.pathCounts.set(file, (entry.pathCounts.get(file) ?? 0) + 1)
      }
    } else if (EDIT_TOOLS.has(name)) {
      const file = resolve(pathOf(args))
      entry.edits += 1
      editedPaths.push({ path: file, turn })
      lastEditSeq = record.seq ?? null
      lastEditStep = typeof data.step === 'number' ? data.step : null
      lastEditTurn = typeof data.turn === 'number' ? data.turn : currentTurn
      lastEditIndex = recordIndex
      stepsSinceLastEdit = 0
      callsSinceLastEdit = 0
    } else if (SEARCH_TOOLS.has(name)) {
      searches += 1
    } else if (COMMAND_TOOLS.has(name)) {
      commands += 1
    } else if (name === 'compress') {
      compressCalls += 1
      entry.compactions += 1
    }
    if (lastEditSeq !== null && callsSinceLastEdit !== null) callsSinceLastEdit += 1
  }

  const topPaths = [...readsByPath.entries()]
    .map(([file, count]) => ({ path: file, count }))
    .sort((a, b) => b.count - a.count)

  const startedAt = typeof headerField('createdAt') === 'number' ? headerField('createdAt') : 0
  const now = Date.now()
  const timeline = [...timelineByTurn.values()]
    .sort((a, b) => a.turn - b.turn)
    .map((entry) => ({
      turn: entry.turn,
      calls: entry.calls,
      reads: entry.reads,
      paths: entry.paths.size,
      topPath: [...entry.pathCounts.entries()].sort((a, b) => b[1] - a[1])[0] ?? null,
      edits: entry.edits,
      compactions: entry.compactions,
      seconds:
        entry.first === null || entry.last === null ? null : Math.round((entry.last - entry.first) / 100) / 10,
    }))
  for (const entry of timeline) entry.verdict = turnVerdictOf(entry).verdict

  return {
    id: entry.id,
    label:
      typeof descriptor.data?.label === 'string'
        ? descriptor.data.label
        : typeof title.data?.title === 'string'
          ? title.data.title
          : null,
    cwd,
    parent: typeof headerField('parentSession') === 'string' ? headerField('parentSession') : null,
    origin: typeof headerField('origin') === 'string' ? headerField('origin') : null,
    delegationDepth:
      typeof headerField('delegationDepth') === 'number' ? headerField('delegationDepth') : null,
    startedAt,
    ageMinutes: startedAt === 0 ? null : Math.round((now - startedAt) / 60000),
    lastActivityAt: lastActivity,
    idleMinutes: lastActivity === 0 ? null : Math.round((now - lastActivity) / 60000),
    ended,
    turns: timeline.length,
    steps,
    toolCalls,
    toolsByName,
    reads,
    readsByPath: Object.fromEntries(readsByPath),
    searches,
    commands,
    edits: editedPaths.length,
    editedPaths,
    compressCalls,
    proxyCompactions,
    compactions: compressCalls + proxyCompactions,
    stepsSinceLastEdit,
    callsSinceLastEdit,
    topPaths,
    timeline,
  }
}

/**
 * The verdict for one turn, with the evidence that carries it.
 *
 * A turn is thrashing when it re-read a path it had already read, and produced
 * no change: five reads or more, and either a compaction or three reads of one
 * path, with nothing edited in the turn.
 *
 * @param {object} entry the turn's entry in the timeline.
 * @returns {{ verdict: string, evidence: string[] }} the verdict and its
 *   evidence.
 */
export function turnVerdictOf(entry) {
  const evidence = []
  const top = entry.topPath ?? null
  const repeated = entry.reads >= 5 && (entry.compactions >= 1 || (top !== null && top[1] >= 3))
  if (repeated && entry.edits === 0) {
    if (top !== null) evidence.push(`${top[1]} reads of ${top[0]}`)
    evidence.push(`${entry.compactions} compaction(s)`)
    evidence.push('no edit')
    return { verdict: 'thrashing', evidence }
  }
  if (entry.edits > 0) {
    evidence.push(`${entry.edits} edit(s)`)
    return { verdict: 'working', evidence }
  }
  evidence.push(`${entry.reads} read(s) and no edit`)
  return { verdict: 'reading', evidence }
}

/**
 * The lane's verdict now, with the evidence that carries it.
 *
 * The lane's verdict is the verdict of its last turn: a lane that worked for
 * hours and is now looping has to be reported as looping, and the turns that
 * came before it are the lane's history, not its state. A lane that has been
 * silent for the idle threshold is idle, and the verdict of its last turn is
 * reported beside it, because "it stopped" and "it stopped because it was
 * looping" are different facts.
 *
 * @param {object} profile the profile of the lane.
 * @param {number} idleMinutes the idle threshold in minutes.
 * @returns {{ verdict: string, evidence: string[] }} the verdict and its
 *   evidence.
 */
export function verdictOf(profile, idleMinutes) {
  const last = profile.timeline.length > 0 ? profile.timeline[profile.timeline.length - 1] : null
  const lastVerdict = last === null ? { verdict: 'unknown', evidence: [] } : turnVerdictOf(last)
  if (profile.idleMinutes !== null && profile.idleMinutes >= idleMinutes) {
    const evidence = [`no activity for ${profile.idleMinutes} minutes`]
    if (profile.ended) evidence.push('the lane session has ended')
    evidence.push(`the last turn (${last === null ? '-' : last.turn}) was ${lastVerdict.verdict}`)
    return { verdict: 'idle', evidence }
  }
  return lastVerdict
}

/**
 * The text report for one lane.
 *
 * @param {object} profile the profile of the lane.
 * @param {{ verdict: string, evidence: string[] }} verdict the verdict.
 * @returns {string} the report.
 */
export function renderLane(profile, verdict) {
  const lines = []
  lines.push(`lane  ${profile.id}`)
  lines.push(`  label            ${profile.label ?? '(none)'}`)
  lines.push(`  cwd              ${profile.cwd ?? '(none)'}`)
  lines.push(`  parent           ${profile.parent ?? '(none)'}`)
  lines.push(`  age              ${profile.ageMinutes === null ? '(unknown)' : `${profile.ageMinutes} min`}`)
  lines.push(`  idle             ${profile.idleMinutes === null ? '(unknown)' : `${profile.idleMinutes} min`}`)
  lines.push(`  verdict          ${verdict.verdict}`)
  for (const line of verdict.evidence) lines.push(`                     - ${line}`)
  lines.push('')
  lines.push(`  turns            ${profile.turns}`)
  lines.push(`  steps            ${profile.steps}`)
  lines.push(`  tool calls       ${profile.toolCalls}`)
  lines.push(`  reads            ${profile.reads} over ${profile.topPaths.length} path(s)`)
  lines.push(`  searches         ${profile.searches}`)
  lines.push(`  commands         ${profile.commands}`)
  lines.push(`  edits            ${profile.edits}`)
  lines.push(`  compactions      ${profile.compactions} (proxy ${profile.proxyCompactions}, lane ${profile.compressCalls})`)
  lines.push(
    `  since last edit  ${profile.stepsSinceLastEdit === null ? '(no edit yet)' : `${profile.stepsSinceLastEdit} steps`}`,
  )
  lines.push('')
  lines.push('  tools')
  for (const [name, count] of Object.entries(profile.toolsByName).sort((a, b) => b[1] - a[1])) {
    lines.push(`      ${String(count).padStart(5)}  ${name}`)
  }
  lines.push('')
  lines.push('  paths read')
  const cwd = profile.cwd
  for (const entry of profile.topPaths.slice(0, 15)) {
    const shown =
      cwd !== null && entry.path.startsWith(cwd + path.sep) ? entry.path.slice(cwd.length + 1) : entry.path
    lines.push(`      ${String(entry.count).padStart(5)}  ${shown}`)
  }
  if (profile.topPaths.length > 15) lines.push(`      ... ${profile.topPaths.length - 15} more`)
  lines.push('')
  lines.push('  timeline (turn / calls / paths / edits / compactions / seconds / verdict)')
  for (const entry of profile.timeline) {
    lines.push(
      `      ${String(entry.turn).padStart(3)}  ${String(entry.calls).padStart(4)}  ${String(entry.paths).padStart(4)}  ` +
        `${String(entry.edits).padStart(4)}  ${String(entry.compactions).padStart(4)}  ${String(entry.seconds ?? '-').padStart(7)}  ` +
        `${entry.verdict ?? '?'}`,
    )
  }
  return lines.join('\n')
}

/**
 * The usage text.
 *
 * @returns {string} the usage.
 */
function usage() {
  return [
    'usage: node tools/lane/activity.mjs [options]',
    '',
    '  --session <id>       the lane by its session id',
    '  --lane <substring>   every lane whose label carries the substring',
    '  --parent <id>        every lane whose parent session is this one',
    '  --store <dir>        the session store (default: ~/.dsh/sessions)',
    '  --limit <n>          how many sessions to scan (default: 25)',
    '  --idle-minutes <n>   the idle threshold (default: 15)',
    '  --json               the profile as one JSON document',
    '  --help               this text',
  ].join('\n')
}

/**
 * Find the lanes the flags ask for.
 *
 * @param {object} flags the parsed flags.
 * @param {string} root the store directory.
 * @returns {{ lanes: object[], scanned: number, missing: string }} the lanes
 *   found and what the tool did not find.
 */
export function findLanes(flags, root) {
  const sessions = listSessions(root)
  const limit = Number.isFinite(Number(flags.limit)) ? Number(flags.limit) : 25
  const lanes = []
  const missing = []
  let scanned = 0
  for (const session of sessions) {
    if (typeof flags.session === 'string' && session.id === flags.session) {
      lanes.push(profileOf(session))
      scanned += 1
      continue
    }
    if (lanes.length > 0 && typeof flags.session === 'string') continue
    if (scanned >= limit && lanes.length === 0) break
    if (typeof flags.lane === 'string' || typeof flags.parent === 'string') {
      scanned += 1
      let profile
      try {
        profile = profileOf(session)
      } catch {
        continue
      }
      if (typeof flags.lane === 'string') {
        const needle = flags.lane.toLowerCase()
        const label = (profile.label ?? '').toLowerCase()
        if (label.includes(needle)) lanes.push(profile)
        continue
      }
      const parent = profile.parent ?? ''
      if (parent !== '' && (parent === flags.parent || parent.endsWith(flags.parent) || flags.parent.endsWith(parent))) {
        lanes.push(profile)
      }
    }
  }
  if (typeof flags.session === 'string' && lanes.length === 0) missing.push(`session ${flags.session}`)
  if (typeof flags.lane === 'string' && lanes.length === 0) missing.push(`lane "${flags.lane}"`)
  if (typeof flags.parent === 'string' && lanes.length === 0) missing.push(`child of ${flags.parent}`)
  return { lanes, scanned, missing: missing.join(', ') }
}

/**
 * The entry point.
 *
 * @param {string[]} argv the arguments after the script name.
 * @returns {number} the exit code.
 */
export function main(argv) {
  const { flags, error } = parseArgs(argv)
  if (error !== null) {
    process.stderr.write(`${error}\n${usage()}\n`)
    return 1
  }
  if (flags.help === true || (Object.keys(flags).length === 0)) {
    process.stdout.write(`${usage()}\n`)
    return Object.keys(flags).length === 0 ? 1 : 0
  }
  const root = storeRoot(flags)
  if (!fs.existsSync(root)) {
    process.stderr.write(`the session store is not there: ${root}\n`)
    return 1
  }
  const idleMinutes = Number.isFinite(Number(flags['idle-minutes'])) ? Number(flags['idle-minutes']) : 15
  let found
  try {
    found = findLanes(flags, root)
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
    return 1
  }
  if (found.lanes.length === 0) {
    process.stderr.write(`no lane found: ${found.missing === '' ? 'nothing matched' : found.missing}\n`)
    return 1
  }
  if (flags.json === true) {
    const payload = found.lanes.map((profile) => ({
      ...profile,
      verdict: verdictOf(profile, idleMinutes).verdict,
      evidence: verdictOf(profile, idleMinutes).evidence,
    }))
    process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`)
    return 0
  }
  const reports = found.lanes.map((profile) => renderLane(profile, verdictOf(profile, idleMinutes)))
  process.stdout.write(`${reports.join('\n\n')}\n`)
  return 0
}

const invokedDirectly = process.argv[1] !== undefined && process.argv[1].endsWith('activity.mjs')
if (invokedDirectly) process.exit(main(process.argv.slice(2)))
