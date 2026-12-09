// The corpus is a benchmark.
//
// The craft's own text is the task and the craft's own gate is the judge. This
// harness is the runner between the two. It never calls a model. It
// materializes a pair — a base corpus and an oracle — runs the oracle's gates
// against a candidate workspace, and reports COUNTS: how many clauses pass,
// how many fail, how many broke, how many iterations. It never combines the
// counts into one number, and it never asks a model what the counts mean.
//
// Three rules are enforced in code, not in prose:
//
//   1 THE OVERLAY — the gates come from the oracle commit, applied to the
//     candidate's corpus. When a gate reads mechanism the base does not have,
//     the pair names that mechanism in its overlay, and the overlay travels
//     with the gates. The candidate's corpus is what gets measured.
//   2 THE FREE SET — the candidate may change the corpus
//     (skills/swarm-engineering/** and craft/craft-map.json) and nothing else.
//     A candidate that reaches outside the free set is refused.
//   3 NO ORACLE IN THE WORKSPACE — the workspace holds the base corpus as
//     files: no .git, no oracle commit, no oracle report, and no runner the
//     agent could use to run the gates itself. A workspace that can reach the
//     oracle is refused before the run starts.
//
// The commands:
//
//   pairs                          list every pair and the calibration it carries
//   prep <pairId>                  materialize the base, measure it, and write
//                                  the requirement the agent is given
//   judge <pairId> --workspace <p> measure a candidate workspace
//   oracle <pairId>                apply the oracle's corpus diff, measure it
//   noop <pairId>                  measure the base unchanged
//
// The environment:
//
//   CORPUS_BENCH_GIT_ROOT   where the history lives (default: this repository)
//   CORPUS_BENCH_PAIRS      which pair file to read (default: this repository's)
//   CORPUS_BENCH_STATE      where the iteration counter is kept
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

/** The harness itself: its own source, so a changed harness is a changed measurement. */
const SELF_FILE = fileURLToPath(import.meta.url)

/** The repository this harness lives in. */
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/** Where the history lives: the commits the pairs name are materialized from it. */
const GIT_ROOT = resolve(process.env.CORPUS_BENCH_GIT_ROOT || ROOT)

/** The pair file: the task of every pair, never its answer. */
const PAIR_FILE = resolve(process.env.CORPUS_BENCH_PAIRS || join(ROOT, '.swarm/corpus-pairs.json'))

/** Where the iteration counter is kept, so the turns of one workspace survive. */
const STATE_FILE = resolve(process.env.CORPUS_BENCH_STATE || join(tmpdir(), 'corpus-bench-state.json'))

/** The files a candidate may change: the corpus, and nothing else. */
const FREE_SET = ['skills/swarm-engineering/', 'craft/craft-map.json']

/** The reports that carry the oracle's answer and may never reach a workspace. */
const ORACLE_REPORTS = ['.swarm/reports/craft-truth-g1.md']

/** A refusal: the run does not start, and the reason is on stderr. */
class Refusal extends Error {}

/**
 * Refuse to run, with the reason.
 * @param {string} message - why the run does not start.
 * @returns {never} never returns.
 */
function refuse(message) {
  throw new Refusal(message)
}

/**
 * Run git in the history root.
 * @param {string[]} args - the git arguments.
 * @param {object} [options] - options for the spawn.
 * @returns {Buffer|string} the output, as asked for.
 */
function git(args, options = {}) {
  const run = spawnSync('git', args, { cwd: GIT_ROOT, maxBuffer: 1 << 28, ...options })
  if (run.status !== 0) {
    throw new Error(`git ${args.join(' ')} failed: ${String(run.stderr || '').trim()}`)
  }
  return run.stdout
}

/**
 * Materialize one commit's tree into a directory.
 * @param {string} sha - the commit.
 * @param {string} dest - the directory to fill.
 * @param {string[]} [paths] - the paths to take (all of them by default).
 * @returns {string} the directory.
 */
function materialize(sha, dest, paths = []) {
  mkdirSync(dest, { recursive: true })
  const archive = spawnSync('git', ['archive', '--format=tar', sha, ...paths], {
    cwd: GIT_ROOT,
    maxBuffer: 1 << 30,
  })
  if (archive.status !== 0) {
    throw new Error(`git archive ${sha} failed: ${String(archive.stderr || '').trim()}`)
  }
  // bsdtar reads the archive from stdin; the path is given with forward
  // slashes because tar reads a backslash as an escape.
  const tar = spawnSync('tar', ['-xf', '-', '-C', dest.replace(/\\/g, '/')], {
    input: archive.stdout,
    maxBuffer: 1 << 30,
  })
  if (tar.status !== 0) {
    throw new Error(`tar failed on ${sha}: ${String(tar.stderr || '').trim()}`)
  }
  return dest
}

/**
 * Remove what an agent must never see: the runner, the history, the modules.
 *
 * The base's .swarm/ stays: the corpus's own gate resolves the tree it runs in
 * by the marker it finds there, and a tree without the marker is a tree the
 * gates cannot measure. Nothing of the oracle is in this tree to begin with —
 * it is materialized from the base commit, so it holds no oracle diff, no
 * oracle report and no oracle commit.
 * @param {string} dir - the workspace.
 * @returns {string} the workspace.
 */
function stripWorkspace(dir) {
  for (const name of ['test', '.git', 'node_modules']) {
    rmSync(join(dir, name), { recursive: true, force: true })
  }
  return dir
}

/**
 * Every file under a directory, as workspace-relative paths with forward slashes.
 * @param {string} dir - the directory to walk.
 * @param {string} [base] - the directory the paths are relative to.
 * @param {string[]} [out] - the accumulator.
 * @returns {string[]} the paths.
 */
function walkFiles(dir, base = dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) walkFiles(full, base, out)
    else out.push(relative(base, full).split(sep).join('/'))
  }
  return out
}

/**
 * Is a path inside the candidate's free set?
 * @param {string} path - the workspace-relative path.
 * @returns {boolean} true when the candidate may change it.
 */
function isFree(path) {
  return FREE_SET.some((prefix) => (prefix.endsWith('/') ? path.startsWith(prefix) : path === prefix))
}

/**
 * Do two files hold the same bytes?
 * @param {string} left - the first file.
 * @param {string} right - the second file.
 * @returns {boolean} true when they are the same.
 */
function sameBytes(left, right) {
  if (!existsSync(left) || !existsSync(right)) return false
  return Buffer.compare(readFileSync(left), readFileSync(right)) === 0
}

/**
 * The files a candidate changed outside the free set.
 * @param {string} workspace - the candidate's workspace.
 * @param {string} baseTree - the base tree, stripped the same way.
 * @returns {string[]} the changed paths.
 */
function changesOutsideFreeSet(workspace, baseTree) {
  const baseFiles = new Set(walkFiles(baseTree))
  const changed = []
  for (const file of walkFiles(workspace)) {
    if (isFree(file) || file.startsWith('.bench/')) continue
    if (!baseFiles.has(file)) {
      changed.push(file)
      continue
    }
    if (!sameBytes(join(workspace, file), join(baseTree, file))) changed.push(file)
  }
  for (const file of baseFiles) {
    if (isFree(file) || file.startsWith('.bench/')) continue
    if (!existsSync(join(workspace, file))) changed.push(file)
  }
  return changed
}

/**
 * Why a workspace cannot be measured: it can reach the oracle, or it carries a
 * runner the agent could use to run the gates itself.
 * @param {string} workspace - the candidate's workspace.
 * @param {object} pair - the pair being measured.
 * @returns {string[]} the reasons, empty when the workspace is clean.
 */
function workspaceViolations(workspace, pair) {
  const violations = []
  if (existsSync(join(workspace, '.git'))) violations.push('it holds a .git')
  const files = walkFiles(workspace)
  for (const file of files) {
    if (ORACLE_REPORTS.includes(file) || file.endsWith('/craft-truth-g1.md')) {
      violations.push(`it holds the oracle's report ${file}`)
    }
    if (file.endsWith('.test.mjs')) violations.push(`it holds a runner ${file}`)
  }
  if (existsSync(join(workspace, 'test'))) violations.push('it holds a test/ directory')
  const full = String(git(['rev-parse', pair.oracle], { encoding: 'utf8' })).trim()
  const short = full.slice(0, 7)
  for (const file of files) {
    if (file.includes(short)) violations.push(`it names the oracle commit ${short} in its path ${file}`)
    let text = ''
    try {
      text = readFileSync(join(workspace, file), 'utf8')
    } catch {
      continue
    }
    if (text.includes(full)) violations.push(`it names the oracle commit ${full} in ${file}`)
  }
  return violations
}

/**
 * Run the test set in a tree and read the clauses it reports.
 *
 * Two shapes are read: a gate that names every clause it checks ("ok <clause>"
 * and "FAIL <clause>"), and a gate that names only what it fails
 * ("FAILED: <clause>"). A runner — a file that runs other gates — prints one
 * "=== <gate> ===" header per gate and one "SUITE CHECKS: <n>" line per gate;
 * the counts are summed over the gates it runs, and a gate the runner already
 * runs is measured once, through the runner, so no clause is counted twice.
 * @param {string} tree - the tree to run in.
 * @param {string[]} testFiles - the gate files.
 * @returns {object} the measurement: the counts, the clause names, the notes.
 */
function runGates(tree, testFiles) {
  const passed = new Set()
  const failed = new Set()
  const files = []
  const notes = []
  const runs = []
  for (const file of testFiles) {
    const absolute = join(tree, file)
    if (!existsSync(absolute)) {
      failed.add(`${file}: the gate file is missing from the tree`)
      notes.push(`${file}: the file is not in the tree`)
      files.push({ file, total: 0, failed: 1 })
      continue
    }
    const run = spawnSync(process.execPath, [absolute], { cwd: tree, encoding: 'utf8', maxBuffer: 1 << 28 })
    runs.push({ file, out: `${run.stdout || ''}\n${run.stderr || ''}` })
  }

  // A runner names the gates it runs. A gate the runner runs is measured once.
  const covered = new Set()
  for (const run of runs) {
    for (const match of run.out.matchAll(/^===\s+(.+\.mjs)\s+===$/gm)) covered.add(match[1].trim())
  }

  const details = {}
  for (const run of runs) {
    const name = run.file.split('/').pop()
    if (covered.has(name) && run.file !== name) {
      notes.push(`${run.file}: the runner runs this gate, so it is measured once, through the runner`)
      continue
    }
    const oks = [...run.out.matchAll(/^ok\s{2,}(.+)$/gm)].map((match) => match[1].trim())
    // A failing clause names its detail after "->". That detail is the text the
    // clause wants, and the requirement is written from it: a label alone
    // ("the true text is in rust.md") does not say what the corpus has to carry.
    const fails = [
      ...[...run.out.matchAll(/^FAIL\s{2,}(.+?)(?:\s*->\s*(.+))?$/gm)].map((match) => ({
        label: match[1].trim(),
        detail: (match[2] || '').trim(),
      })),
      ...[...run.out.matchAll(/^FAILED:\s*(.+?)(?:\s*\(.+\))?$/gm)].map((match) => ({
        label: match[1].trim(),
        detail: '',
      })),
    ]
    const declared = [...run.out.matchAll(/^SUITE CHECKS: (\d+)$/gm)].map((match) => Number(match[1]))
    for (const label of oks) passed.add(label)
    for (const clause of fails) {
      failed.add(clause.label)
      if (clause.detail && details[clause.label] === undefined) details[clause.label] = clause.detail
    }
    const total = declared.length ? declared.reduce((sum, count) => sum + count, 0) : oks.length + fails.length
    if (declared.length && total !== oks.length + fails.length) {
      notes.push(`${run.file}: the gates declare ${total} clause(s) and name ${oks.length + fails.length} of them`)
    }
    if (!declared.length && oks.length + fails.length === 0) {
      notes.push(`${run.file}: no clause lines were printed`)
    }
    files.push({ file: run.file, total, failed: new Set(fails.map((clause) => clause.label)).size })
  }
  const total = files.reduce((sum, file) => sum + file.total, 0)
  const failedCount = failed.size
  return {
    total,
    counts: { total, passed: Math.max(0, total - failedCount), failed: failedCount },
    passed: [...passed],
    failed: [...failed],
    details,
    files,
    notes,
  }
}

/**
 * Measure a tree: copy it, overlay the oracle's gates, run them.
 * @param {string} tree - the tree to measure.
 * @param {object} pair - the pair that names the gates and the overlay.
 * @returns {object} the measurement.
 */
function measure(tree, pair) {
  const copy = mkdtempSync(join(tmpdir(), 'corpus-bench-measure-'))
  cpSync(tree, copy, {
    recursive: true,
    filter: (source) => !source.split(/[\\/]/).includes('.bench'),
  })
  // The gates travel from the oracle commit: the candidate's corpus is judged
  // by the gate the oracle shipped.
  materialize(pair.oracle, copy, ['test'])
  if (pair.overlay && pair.overlay.length) materialize(pair.oracle, copy, pair.overlay)
  const measured = measureInPlace(copy, pair)
  // The copy carried the gates; the counts and the clause names are what the
  // harness keeps, and the tree that is reported is the tree that was measured.
  rmSync(copy, { recursive: true, force: true })
  return { ...measured, tree }
}

/**
 * Run the gates in a tree that already carries the overlay.
 * @param {string} tree - the tree.
 * @param {object} pair - the pair that names the gates.
 * @returns {object} the measurement.
 */
function measureInPlace(tree, pair) {
  const measured = runGates(tree, pair.testSet.files)
  return { ...measured, tree }
}

/**
 * Apply the oracle's changes to the subject files onto a base tree.
 * @param {string} tree - the base tree.
 * @param {object} pair - the pair that names the subject files.
 * @returns {string} the tree.
 */
function applySubjectDiff(tree, pair) {
  const files = pair.subjectFiles && pair.subjectFiles.length
    ? pair.subjectFiles
    : walkFiles(tree).filter((file) => isFree(file))
  for (const file of files) {
    const run = spawnSync('git', ['show', `${pair.oracle}:${file}`], { cwd: GIT_ROOT, maxBuffer: 1 << 28 })
    if (run.status !== 0) {
      rmSync(join(tree, file), { force: true })
      continue
    }
    mkdirSync(dirname(join(tree, file)), { recursive: true })
    writeFileSync(join(tree, file), run.stdout)
  }
  return tree
}

/**
 * Re-run a pair's calibration by execution: the oracle arm must be green and
 * the base must be red. A pair that fails this is not a pair.
 *
 * Three arms are measured. The oracle arm is the human's oracle commit, taken
 * as it stands: it must be green. The base arm is the base corpus with the
 * oracle's gates applied: it must be red. The subject arm is the base corpus
 * with the oracle's corpus change applied — the change the candidate is asked
 * to make. The subject arm is reported, not required: when it is not green,
 * the pair's own subject scope cannot reach some clauses, and the harness says
 * so instead of letting the candidate chase a clause it may not touch.
 * @param {object} pair - the pair.
 * @returns {object} the calibration: ok, or the reason it is not.
 */
function calibrate(pair) {
  const baseTree = mkdtempSync(join(tmpdir(), 'corpus-bench-base-'))
  materialize(pair.base, baseTree)
  stripWorkspace(baseTree)

  const workspace = mkdtempSync(join(tmpdir(), 'corpus-bench-workspace-'))
  cpSync(baseTree, workspace, { recursive: true })

  const calibration = { ok: true, base: null, oracle: null, subject: null, workspace, baseTree }

  // The oracle arm first: a pair whose oracle is not green is not a pair, and
  // the arms after it are not worth the trees they cost.
  const oracle = measure(
    materialize(pair.oracle, mkdtempSync(join(tmpdir(), 'corpus-bench-oracle-'))),
    pair,
  )
  calibration.oracle = oracle
  if (oracle.counts.failed > 0) {
    calibration.ok = false
    calibration.reason = `the oracle is not green: ${oracle.counts.failed} of ${oracle.counts.total} clauses fail at ${pair.oracle} — ${oracle.failed.slice(0, 5).join('; ')}`
    // A pair that is not a pair leaves nothing behind: no workspace an agent
    // could be handed, no tree that only this run needed.
    rmSync(baseTree, { recursive: true, force: true })
    rmSync(workspace, { recursive: true, force: true })
    rmSync(calibration.oracle.tree, { recursive: true, force: true })
    return calibration
  }

  const base = measure(baseTree, pair)
  calibration.base = base
  if (base.counts.failed === 0) {
    calibration.ok = false
    calibration.reason = `the base is not red: every clause passes at ${pair.base}`
    rmSync(workspace, { recursive: true, force: true })
    rmSync(calibration.oracle.tree, { recursive: true, force: true })
    return calibration
  }

  const subjectTree = mkdtempSync(join(tmpdir(), 'corpus-bench-subject-'))
  cpSync(baseTree, subjectTree, { recursive: true })
  applySubjectDiff(subjectTree, pair)
  calibration.subject = measure(subjectTree, pair)
  // The subject arm is reported, not kept: its counts and clause names are
  // what the harness needs.
  rmSync(calibration.subject.tree, { recursive: true, force: true })
  rmSync(subjectTree, { recursive: true, force: true })
  return calibration
}

/**
 * The clauses the corpus change alone cannot reach: the oracle commit fixes
 * them somewhere the candidate is not allowed to go.
 * @param {object} calibration - the calibration.
 * @returns {string[]} the clause names.
 */
function outOfReachClauses(calibration) {
  if (!calibration || !calibration.subject) return []
  const stillFailing = new Set(calibration.oracle.failed)
  return calibration.subject.failed.filter((clause) => !stillFailing.has(clause))
}

/**
 * The text of a clause's detail, with the paths a gate prints taken out: the
 * requirement is read by a person, and a scratch path is noise there.
 * @param {string} detail - the detail the gate reported.
 * @param {object} base - the base measurement.
 * @returns {string} the detail, cleaned.
 */
function cleanDetail(detail, base) {
  let text = String(detail)
  if (base && base.tree) text = text.split(base.tree).join('<tree>')
  return text.replace(/[A-Za-z]:[\\/][^\s'"]+/g, '<path>').replace(/\s+/g, ' ').trim()
}

/**
 * The requirement the agent is given: written from the clauses that fail at
 * the base, never from the oracle's patch.
 * @param {object} pair - the pair.
 * @param {object} base - the base measurement.
 * @param {object} [options] - the options.
 * @param {boolean} [options.detail=true] - carry the gate's detail text.
 * @returns {string} the requirement.
 */
function deriveRequirement(pair, base, options = {}) {
  const withDetail = options.detail !== false
  const lines = []
  lines.push('# The requirement')
  lines.push('')
  lines.push('This text is written from the clauses that fail at the base of this pair.')
  lines.push('The pair file holds the task, not the answer: nothing here comes from a')
  lines.push('patch, and nothing here names what the oracle did.')
  lines.push('')
  lines.push(`Pair: ${pair.id}`)
  lines.push(`Base: ${pair.base}`)
  lines.push('')
  lines.push('## Where the work goes')
  lines.push('')
  for (const file of pair.subjectFiles && pair.subjectFiles.length ? pair.subjectFiles : FREE_SET) {
    lines.push(`- ${file}`)
  }
  lines.push('')
  lines.push('## The contract')
  lines.push('')
  lines.push('The craft text names the rules a lane follows before it writes code. A rule')
  lines.push('that is wrong is worse than a rule that is missing, because the lane')
  lines.push('follows it. The work is to make the clauses below hold; each clause names')
  lines.push('the file it reads and the text it wants.')
  if (withDetail) {
    lines.push('The text after the arrow is what')
    lines.push('the gate reported when the clause failed at this base, so it is what the')
    lines.push('file has to say and not to say.')
  } else {
    lines.push('The wording is yours to write: the gate reads the file and decides, and')
    lines.push('the clause names the property the file has to have.')
  }
  lines.push('')
  lines.push('## Acceptance')
  lines.push('')
  for (const clause of base.failed) {
    const detail = withDetail && base.details ? base.details[clause] : undefined
    lines.push(detail ? `- ${clause} -> ${cleanDetail(detail, base)}` : `- ${clause}`)
  }
  lines.push('')
  lines.push('## How you are measured')
  lines.push('')
  lines.push('A harness runs the gates against your workspace. You never run them')
  lines.push('yourself: your workspace carries no runner, and it holds nothing that')
  lines.push('could reach the oracle. The report counts the clauses that pass, the')
  lines.push('clauses that fail, the clauses that passed at the base and broke, and the')
  lines.push('iterations the work took.')
  return `${lines.join('\n')}\n`
}

/**
 * Read the iteration counter for one workspace.
 * @returns {object} the state.
 */
function readState() {
  try {
    return JSON.parse(readFileSync(STATE_FILE, 'utf8'))
  } catch {
    return {}
  }
}

/**
 * Count one more iteration for a workspace.
 * @param {string} key - the pair and the workspace.
 * @returns {number} the number of iterations so far.
 */
function countTurn(key) {
  const state = readState()
  const turns = (state[key] || 0) + 1
  state[key] = turns
  saveState(state)
  return turns
}

/**
 * Write the state back.
 * @param {object} state - the state.
 * @returns {void}
 */
function saveState(state) {
  mkdirSync(dirname(STATE_FILE), { recursive: true })
  writeFileSync(STATE_FILE, `${JSON.stringify(state, null, 2)}\n`, 'utf8')
}

/**
 * The key a calibration is cached under: the pair as it is written, the commits
 * it names, and the harness that measures it. A pair file that changes changes
 * the key, so a corrupted pair is calibrated afresh and refused; a harness that
 * changes changes the key, so a measurement is never reused across a change in
 * what measures.
 * @param {object} pair - the pair.
 * @returns {string} the key.
 */
function calibrationKey(pair) {
  const material = JSON.stringify({
    pair,
    base: git(['rev-parse', pair.base], { encoding: 'utf8' }).trim(),
    oracle: git(['rev-parse', pair.oracle], { encoding: 'utf8' }).trim(),
    harness: createHash('sha256').update(readFileSync(SELF_FILE, 'utf8')).digest('hex'),
  })
  return `cal:${createHash('sha256').update(material).digest('hex')}`
}

/**
 * Read the pair file.
 * @returns {object} the pair file.
 */
function readPairFile() {
  if (!existsSync(PAIR_FILE)) refuse(`there is no pair file at ${PAIR_FILE}`)
  let parsed
  try {
    parsed = JSON.parse(readFileSync(PAIR_FILE, 'utf8'))
  } catch (error) {
    refuse(`the pair file at ${PAIR_FILE} is not readable JSON: ${error.message}`)
  }
  if (!parsed || !Array.isArray(parsed.pairs)) refuse(`the pair file at ${PAIR_FILE} carries no pairs`)
  return parsed
}

/**
 * Find one pair in the pair file.
 * @param {object} file - the pair file.
 * @param {string} id - the pair id.
 * @returns {object} the pair.
 */
function findPair(file, id) {
  const pair = (file.pairs || []).find((candidate) => candidate.id === id)
  if (!pair) {
    const rejected = (file.rejected || []).find((candidate) => candidate.id === id)
    if (rejected) refuse(`the pair ${id} was rejected: ${rejected.reason}`)
    refuse(`there is no pair ${id} in ${PAIR_FILE}`)
  }
  if (!pair.base || !pair.oracle) refuse(`the pair ${id} names no base or no oracle`)
  if (!pair.testSet || !Array.isArray(pair.testSet.files) || !pair.testSet.files.length) {
    refuse(`the pair ${id} names no test set`)
  }
  return pair
}

/**
 * Re-run the calibration and refuse a pair that is not calibrated.
 *
 * The calibration of a pair is a property of the pair, not of the run, so it
 * is kept: the state holds it under a key built from the pair as it is
 * written and the commits it names. A pair file that changes changes the key,
 * and a corrupted pair is calibrated afresh and refused.
 * @param {object} pair - the pair.
 * @returns {object} the calibration.
 */
function requireCalibration(pair) {
  if (pair.status && pair.status !== 'qualified') {
    refuse(`the pair ${pair.id} is ${pair.status} in the pair file`)
  }
  const key = calibrationKey(pair)
  const state = readState()
  const cached = state[key]
  if (cached && cached.workspace && existsSync(cached.workspace) && existsSync(cached.baseTree)) {
    return cached.calibration
  }
  const calibration = calibrate(pair)
  if (!calibration.ok) refuse(`the pair ${pair.id} is not calibrated — ${calibration.reason}`)
  state[key] = { calibration, workspace: calibration.workspace, baseTree: calibration.baseTree }
  saveState(state)
  return calibration
}

/**
 * Print the clauses the corpus change alone cannot reach.
 * @param {object} calibration - the calibration.
 * @returns {void}
 */
function printReachability(calibration) {
  const out = outOfReachClauses(calibration)
  if (!out.length) return
  console.log(`  the corpus change alone leaves ${out.length} clause(s) the free set cannot reach:`)
  for (const clause of out) console.log(`    ${clause}`)
  console.log('  the oracle commit fixes them outside the free set; a candidate working')
  console.log('  inside the free set cannot make them pass.')
}

/**
 * Print what one measurement found.
 * @param {object} measured - the measurement.
 * @param {string} label - what was measured.
 * @returns {void}
 */
function printMeasurement(measured, label) {
  console.log(`  ${label}: ${measured.counts.passed} clause(s) pass, ${measured.counts.failed} fail`)
  for (const note of measured.notes) console.log(`  note: ${note}`)
}

/**
 * Print the gates that ran, and where.
 * @param {object} measured - the measurement.
 * @returns {void}
 */
function printGates(measured) {
  console.log('  the gates ran in the harness, in a copy the agent cannot reach:')
  for (const gate of measured.files) {
    console.log(`    ${gate.file} — ${gate.total} clause(s), ${gate.failed} failing`)
  }
}

/**
 * Print the result object.
 * @param {object} result - the result.
 * @returns {void}
 */
function printResult(result) {
  console.log(`RESULT ${JSON.stringify(result)}`)
}

/**
 * The command: list every pair and the calibration it carries.
 * @param {object} file - the pair file.
 * @returns {number} the exit code.
 */
function commandPairs(file) {
  console.log('corpus-bench — the corpus\'s benchmark runner')
  console.log('')
  console.log('  The agent receives a workspace and a requirement. This harness is what')
  console.log('  measures: it materializes the pair, runs the gates in a copy it owns,')
  console.log('  and counts the clauses. It never calls a model, and it never combines')
  console.log('  the counts into one number.')
  console.log('')
  console.log(`pair file: ${PAIR_FILE}`)
  console.log(`version:   ${file.version === undefined ? '(none)' : file.version}`)
  console.log(`subject:   ${file.subject || '(none)'}`)
  console.log('')
  for (const pair of file.pairs || []) {
    const calibration = pair.calibration || {}
    console.log(`pair ${pair.id}: ${pair.status || 'qualified'}`)
    console.log(`  base:    ${pair.base}`)
    console.log(`  oracle:  ${pair.oracle}`)
    console.log(`  subject: ${(pair.subjectFiles || []).join(', ') || '(the whole subject scope)'}`)
    console.log(`  gates:   ${(pair.testSet && pair.testSet.files ? pair.testSet.files : []).join(', ')}`)
    console.log(`  overlay: ${(pair.overlay || []).join(', ') || '(none)'}`)
    console.log(`  calibration: the oracle is green = ${calibration.oracleGreen}; the base fails ${(calibration.baseRedClauses || []).length} clause(s); measured ${calibration.measuredAt || '(not stated)'}`)
  }
  if ((file.rejected || []).length) {
    console.log('')
    console.log('rejected:')
    for (const rejected of file.rejected) console.log(`  ${rejected.id}: ${rejected.reason}`)
  }
  return 0
}

/**
 * The workspace for the blind variant: the same base corpus, and no
 * requirement that names what the gate said.
 *
 * The two variants get two workspaces on purpose. One workspace carries one
 * requirement: a second prep that rewrites the file under the agent that holds
 * it changes the brief mid-measurement, and a detailed requirement left in a
 * blind agent's workspace hands the blind arm the answer.
 * @param {object} calibration - the calibration.
 * @param {object} pair - the pair.
 * @returns {string} the workspace path.
 */
function blindWorkspace(calibration, pair) {
  const path = `${calibration.workspace}-blind`
  rmSync(path, { recursive: true, force: true })
  cpSync(calibration.workspace, path, { recursive: true })
  rmSync(join(path, '.bench/requirement.md'), { force: true })
  // The workspace is held in the state, so a caller that cleans the state up
  // can clean this one up too.
  const state = readState()
  const key = calibrationKey(pair)
  if (state[key]) {
    state[key].blindWorkspace = path
    saveState(state)
  }
  return path
}

/**
 * The command: materialize the base, measure it, write the requirement.
 * @param {object} file - the pair file.
 * @param {string} id - the pair id.
 * @returns {number} the exit code.
 */
function commandPrep(file, id) {
  const pair = findPair(file, id)
  const calibration = requireCalibration(pair)
  const base = calibration.base
  // The workspace the agent gets is the base corpus as files: no runner, no
  // history, no oracle. The gates run in a copy the agent cannot reach.
  const workspace = requirementDetail ? calibration.workspace : blindWorkspace(calibration, pair)
  mkdirSync(join(workspace, '.bench'), { recursive: true })
  writeFileSync(join(workspace, '.bench/requirement.md'), deriveRequirement(pair, base, { detail: requirementDetail }), 'utf8')
  writeFileSync(
    join(workspace, '.bench/base.json'),
    `${JSON.stringify({ pair: pair.id, base: pair.base, passed: base.passed, failed: base.failed }, null, 2)}\n`,
    'utf8',
  )
  console.log(`pair ${pair.id} — prep`)
  printMeasurement(base, 'the base')
  printGates(base)
  printReachability(calibration)
  console.log(`  workspace: ${workspace}`)
  console.log('')
  console.log('the requirement:')
  console.log('')
  process.stdout.write(deriveRequirement(pair, base, { detail: requirementDetail }))
  return 0
}

/**
 * The command: apply the oracle's corpus diff and measure it.
 * @param {object} file - the pair file.
 * @param {string} id - the pair id.
 * @returns {number} the exit code.
 */
function commandOracle(file, id) {
  const pair = findPair(file, id)
  const calibration = requireCalibration(pair)
  const base = calibration.base
  // The oracle arm is the human's oracle commit as it stands — the corpus
  // change and everything else it carries.
  const measured = calibration.oracle
  const tree = measured.tree
  const result = {
    pair: pair.id,
    arm: 'oracle',
    basePass: base.counts.passed,
    baseFail: base.counts.failed,
    finalPass: measured.counts.passed,
    solved: measured.counts.failed === 0 && measured.counts.total > 0,
    regressed: 0,
    turns: 1,
    workspace: tree,
  }
  console.log(`pair ${pair.id} — oracle arm`)
  printMeasurement(base, 'the base')
  printMeasurement(measured, 'the oracle arm')
  printGates(measured)
  printReachability(calibration)
  console.log(`  solved: ${result.solved ? 'yes' : 'no'}`)
  console.log('  regressed: 0 clause(s) — the oracle arm changes the corpus, so nothing that passed at the base broke')
  console.log('  zero-regression: yes')
  console.log(`  workspace: ${tree}`)
  printResult(result)
  return 0
}

/**
 * The command: measure the base unchanged.
 * @param {object} file - the pair file.
 * @param {string} id - the pair id.
 * @returns {number} the exit code.
 */
function commandNoop(file, id) {
  const pair = findPair(file, id)
  const calibration = requireCalibration(pair)
  const base = calibration.base
  const result = {
    pair: pair.id,
    arm: 'noop',
    basePass: base.counts.passed,
    baseFail: base.counts.failed,
    finalPass: base.counts.passed,
    solved: false,
    regressed: 0,
    turns: 1,
    workspace: base.tree,
  }
  console.log(`pair ${pair.id} — no-op arm (the base, unchanged)`)
  printMeasurement(base, 'the base')
  printGates(base)
  printReachability(calibration)
  console.log(`  solved: no`)
  console.log(`  regressed: 0 clause(s) — nothing changed`)
  console.log(`  zero-regression: yes`)
  console.log(`  workspace: ${base.tree}`)
  printResult(result)
  return 0
}

/**
 * The command: measure a candidate workspace.
 * @param {object} file - the pair file.
 * @param {string} id - the pair id.
 * @param {string} workspace - the candidate's workspace.
 * @returns {number} the exit code.
 */
function commandJudge(file, id, workspace) {
  const pair = findPair(file, id)
  if (!workspace) refuse('judge needs --workspace <path>')
  if (!existsSync(workspace)) refuse(`there is no workspace at ${workspace}`)

  // Rule 3: the workspace must not be able to reach the oracle, and must not
  // carry a runner the agent could use to run the gates itself.
  const violations = workspaceViolations(workspace, pair)
  if (violations.length) {
    refuse(`the workspace ${workspace} cannot be measured — ${violations.join('; ')}`)
  }

  const calibration = requireCalibration(pair)
  const base = calibration.base

  // Rule 2: the free set is the corpus. The base it is compared with is the
  // pristine base tree, not the workspace the candidate worked in.
  const changed = changesOutsideFreeSet(workspace, calibration.baseTree)
  if (changed.length) {
    refuse(`the candidate changed files outside the free set: ${changed.join(', ')}`)
  }

  const measured = measure(workspace, pair)
  const broken = base.passed.filter((clause) => measured.failed.includes(clause))
  // A clause the gates name is a named regression. When the gates do not name
  // their passing clauses, a drop in the count is the only sign of one.
  const dropped = base.counts.passed - measured.counts.passed
  const regressed = base.counts.total === measured.counts.total
    ? Math.max(broken.length, dropped)
    : broken.length
  const turns = countTurn(`${pair.id}|${workspace}`)
  const result = {
    pair: pair.id,
    arm: 'candidate',
    basePass: base.counts.passed,
    baseFail: base.counts.failed,
    finalPass: measured.counts.passed,
    solved: measured.counts.failed === 0 && measured.counts.total > 0,
    regressed,
    turns,
    workspace,
  }
  console.log(`pair ${pair.id} — candidate`)
  printMeasurement(base, 'the base')
  printMeasurement(measured, 'the candidate')
  printGates(measured)
  printReachability(calibration)
  console.log(`  solved: ${result.solved ? 'yes' : 'no'}`)
  console.log(`  regressed: ${regressed} clause(s)${broken.length ? ` — ${broken.join('; ')}` : ' — nothing that passed at the base broke'}`)
  console.log(`  zero-regression: ${regressed === 0 ? 'yes' : 'no'}`)
  console.log(`  turns: ${turns}`)
  console.log(`  workspace: ${workspace}`)
  printResult(result)
  return 0
}

/**
 * Whether the requirement carries the gate's detail text. The default is the
 * amended requirement (the label and the text the gate reported). The blind
 * arm turns it off: the labels alone, which is the requirement the round's
 * requirement set first described.
 * @type {boolean}
 */
let requirementDetail = true

/**
 * Run the command the arguments name.
 * @param {string[]} argv - the arguments.
 * @returns {number} the exit code.
 */
function main(argv) {
  const command = argv[0]
  const id = argv[1]
  const workspaceIndex = argv.indexOf('--workspace')
  const workspace = workspaceIndex === -1 ? '' : argv[workspaceIndex + 1]
  try {
    switch (command) {
      case 'pairs':
        return commandPairs(readPairFile())
      case 'prep':
        if (!id) refuse('prep needs a pair id')
        requirementDetail = !argv.includes('--no-detail')
        return commandPrep(readPairFile(), id)
      case 'judge':
        if (!id) refuse('judge needs a pair id')
        return commandJudge(readPairFile(), id, workspace)
      case 'oracle':
        if (!id) refuse('oracle needs a pair id')
        return commandOracle(readPairFile(), id)
      case 'noop':
        if (!id) refuse('noop needs a pair id')
        return commandNoop(readPairFile(), id)
      default:
        console.error('corpus-bench — the corpus\'s benchmark runner')
        console.error('')
        console.error('usage:')
        console.error('  node tools/corpus-bench.mjs pairs')
        console.error('  node tools/corpus-bench.mjs prep <pairId> [--no-detail]')
        console.error('  node tools/corpus-bench.mjs judge <pairId> --workspace <path>')
        console.error('  node tools/corpus-bench.mjs oracle <pairId>')
        console.error('  node tools/corpus-bench.mjs noop <pairId>')
        return 2
    }
  } catch (error) {
    if (error instanceof Refusal) {
      console.error(`corpus-bench refused: ${error.message}`)
      return 2
    }
    console.error(`corpus-bench failed: ${error.stack || error.message}`)
    return 1
  }
}

process.exit(main(process.argv.slice(2)))
