// The corpus benchmark's runner, under a gate.
//
// The harness in tools/corpus-bench.mjs measures a candidate corpus against the
// gates the oracle shipped. A measurement that can only ever pass proves
// nothing, so this file proves that the harness can fail — in five ways, each
// on a copy of the harness placed OUTSIDE this repository, each breaking
// EXACTLY ONE of the checks below.
//
// The five red proofs (CORPUS_BENCH_PROOFS=1) are:
//
//   C1  the calibration no longer refuses a pair that is not calibrated
//   C2  the candidate's solved flag is always true
//   C3  the regression count is always zero
//   C4  the workspace may carry a runner
//   C5  the oracle arm measures the base
//
// The environment:
//
//   CORPUS_BENCH_PROOFS=1   run the five red proofs instead of the checks
//   CORPUS_BENCH_HARNESS    the harness to prove (default: tools/corpus-bench.mjs)
//   CORPUS_BENCH_GIT_ROOT   where the history lives (default: this repository)
//
// Everything this gate writes — the pair file, the state, the workspaces — goes
// to a scratch directory outside this repository. The harness is run as a
// program, never imported: the agent never gets the harness either.
import { spawnSync } from 'node:child_process'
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
import { basename, dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

/** This repository: the gate's root and the harness's default home. */
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/** This gate's own source: the red proofs re-run it against a mutated harness. */
const SELF = fileURLToPath(import.meta.url)

/** The harness under test. A proof points this at a mutated copy. */
const HARNESS = resolve(process.env.CORPUS_BENCH_HARNESS || join(ROOT, 'tools/corpus-bench.mjs'))

/** Where the history lives: the commits the pair names are materialized from it. */
const GIT_ROOT = resolve(process.env.CORPUS_BENCH_GIT_ROOT || ROOT)

/** Everything this gate writes goes here: outside the repository. */
const SCRATCH = mkdtempSync(join(tmpdir(), 'corpus-bench-gate-'))

/** The pair file this gate writes and points the harness at. */
const PAIR_FILE = join(SCRATCH, 'pairs.json')

/** The state this gate writes: the iteration counter and the cached calibration. */
const STATE_FILE = join(SCRATCH, 'state.json')

/** The pair the gate measures: the pilot, or the pair file's own P1. */
const PILOT = {
  id: 'P1',
  base: '1ab85f3c22a5e9d14c5c3ac3ce7cb3a4e0206711',
  oracle: '593eee6547a7b6fc5a5b2b894d0cbdb8d723486c',
  subjectFiles: [
    'skills/swarm-engineering/languages/go.md',
    'skills/swarm-engineering/languages/java.md',
    'skills/swarm-engineering/languages/python.md',
    'skills/swarm-engineering/languages/rust.md',
    'skills/swarm-engineering/languages/typescript.md',
  ],
  testSet: { files: ['test/craft-truth.test.mjs'] },
  overlay: [],
  calibration: { oracleGreen: true, baseRedClauses: [], measuredAt: '' },
  status: 'qualified',
}

/** The gate the measurement is made of: the craft truth, and nothing else. */
const GATE = 'test/craft-truth.test.mjs'

/** The result interface the pair file and the requirements file freeze. */
const RESULT_KEYS = [
  'pair',
  'arm',
  'basePass',
  'baseFail',
  'finalPass',
  'solved',
  'regressed',
  'turns',
  'workspace',
]

/** The pair the gate measures. */
const PAIR = (() => {
  const repoPairs = join(ROOT, '.swarm/corpus-pairs.json')
  if (!existsSync(repoPairs)) return { ...PILOT }
  try {
    const parsed = JSON.parse(readFileSync(repoPairs, 'utf8'))
    const found = (parsed.pairs || []).find((entry) => entry.id === PILOT.id)
    if (!found) return { ...PILOT }
    // The test set is narrowed to the craft truth gate: a test set that names
    // the repository's runner drags every other suite into the universe, and
    // the pair file's own schema shows the gate alone.
    return { ...found, testSet: { files: [GATE] } }
  } catch {
    return { ...PILOT }
  }
})()

/**
 * Write a pair file and point the harness at it.
 * @param {string} name - the file name, inside the scratch directory.
 * @param {object} pair - the pair it holds.
 * @returns {string} the pair file's path.
 */
function writePairFile(name, pair) {
  const path = join(SCRATCH, name)
  const file = { version: 1, subject: 'the craft corpus', pairs: [pair], rejected: [] }
  writeFileSync(path, `${JSON.stringify(file, null, 2)}\n`, 'utf8')
  return path
}

/**
 * Run the harness as a program.
 * @param {string[]} args - the command and its arguments.
 * @param {object} [options] - the pair file and the state file to use.
 * @returns {object} the run: its code, its stdout and its stderr.
 */
function runHarness(args, options = {}) {
  const run = spawnSync(process.execPath, [HARNESS, ...args], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 1 << 28,
    env: {
      ...process.env,
      CORPUS_BENCH_PAIRS: options.pairs || PAIR_FILE,
      CORPUS_BENCH_STATE: options.state || STATE_FILE,
      CORPUS_BENCH_GIT_ROOT: GIT_ROOT,
    },
  })
  return { code: run.status, stdout: run.stdout || '', stderr: run.stderr || '' }
}

/**
 * The result object a run printed.
 * @param {object} run - the run.
 * @returns {object|null} the result, or null when the run printed none.
 */
function resultOf(run) {
  const match = run.stdout.match(/^RESULT (.+)$/m)
  if (!match) return null
  try {
    return JSON.parse(match[1])
  } catch {
    return null
  }
}

/**
 * A file as it stands in a commit.
 * @param {string} sha - the commit.
 * @param {string} file - the path in the commit.
 * @returns {Buffer} the file's bytes.
 */
function gitShow(sha, file) {
  const run = spawnSync('git', ['show', `${sha}:${file}`], {
    cwd: GIT_ROOT,
    maxBuffer: 1 << 28,
  })
  if (run.status !== 0) {
    throw new Error(`git show ${sha}:${file} failed: ${String(run.stderr || '').trim()}`)
  }
  return run.stdout
}

/**
 * A copy of a workspace, in the scratch directory.
 * @param {string} dir - the workspace to copy.
 * @param {string} name - the copy's name.
 * @returns {string} the copy's path.
 */
function copyOf(dir, name) {
  const target = join(SCRATCH, name)
  cpSync(dir, target, { recursive: true })
  return target
}

/**
 * Every file under a directory, as paths relative to it.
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
 * The file a clause reads: the clause names it.
 * @param {string} clause - the clause's name.
 * @param {object} pair - the pair whose subject files are searched.
 * @returns {string} the subject file, or an empty string when the clause names none.
 */
function fileOfClause(clause, pair) {
  const match = clause.match(/([A-Za-z0-9_.-]+\.md)/)
  if (!match) return ''
  const found = (pair.subjectFiles || []).find((file) => basename(file) === match[1])
  return found || ''
}

/**
 * The oracle's corpus, written into a workspace.
 * @param {string} workspace - the workspace.
 * @param {object} pair - the pair.
 * @returns {void}
 */
function applyOracleCorpus(workspace, pair) {
  for (const file of pair.subjectFiles || []) {
    mkdirSync(dirname(join(workspace, file)), { recursive: true })
    writeFileSync(join(workspace, file), gitShow(pair.oracle, file))
  }
}

/**
 * Run the checks: the harness is measured against what it claims.
 * @returns {void}
 */
function runChecks() {
  const checks = []
  let failures = 0

  /**
   * Record one check.
   * @param {string} name - what the check holds.
   * @param {boolean} ok - whether it held.
   * @param {string} [detail] - why it did not.
   * @returns {void}
   */
  function record(name, ok, detail = '') {
    checks.push({ name, ok, detail })
    if (!ok) failures += 1
  }

  /**
   * Run one check, and record what it found.
   * @param {string} name - what the check holds.
   * @param {function} fn - the check; it throws when the check does not hold.
   * @returns {void}
   */
  function check(name, fn) {
    try {
      fn()
      record(name, true)
    } catch (error) {
      record(name, false, error.message)
    }
  }

  /**
   * Hold a check to be true.
   * @param {boolean} condition - the condition.
   * @param {string} message - what is wrong when it is false.
   * @returns {void}
   * @throws {Error} when the condition does not hold.
   */
  function expect(condition, message) {
    if (!condition) throw new Error(message)
  }

  writePairFile('pairs.json', PAIR)

  // The prep run: the workspace the agent would be given.
  const prep = runHarness(['prep', PAIR.id])
  const workspace = (prep.stdout.match(/^\s*workspace:\s*(.+)$/m) || [])[1] || ''
  const noop = runHarness(['noop', PAIR.id])
  const oracle = runHarness(['oracle', PAIR.id])

  /**
   * The base the prep measured, as the prep recorded it.
   * @returns {object} the base: the clauses that pass and the clauses that fail.
   */
  function baseJson() {
    return JSON.parse(readFileSync(join(workspace, '.bench/base.json'), 'utf8'))
  }

  check('the prep command materializes the base and writes the requirement', () => {
    expect(prep.code === 0, `prep exited ${prep.code}: ${prep.stderr.trim() || prep.stdout.trim()}`)
    expect(workspace !== '', 'the prep run printed no workspace')
    expect(existsSync(join(workspace, '.bench/requirement.md')), 'the prep run wrote no requirement')
    expect(existsSync(join(workspace, '.bench/base.json')), 'the prep run wrote no base')
  })

  check('the calibration refuses a pair whose oracle is not green or whose base is not red', () => {
    // The oracle is not green: the gate the pair names is not in the tree.
    const noGate = { ...PAIR, testSet: { files: ['test/no-such-gate.test.mjs'] } }
    const gateRun = runHarness(['noop', PAIR.id], {
      pairs: writePairFile('pairs-oracle-not-green.json', noGate),
    })
    expect(
      gateRun.code === 2,
      `the harness accepted a pair whose oracle cannot be green (exit ${gateRun.code})`,
    )
    expect(
      /not calibrated/.test(gateRun.stderr),
      `the refusal does not name the calibration: ${gateRun.stderr.trim()}`,
    )
    expect(
      !/^RESULT /m.test(gateRun.stdout),
      'the harness reported a result for a pair it must refuse',
    )

    // The base is not red: the base is the oracle's own commit.
    const notRed = { ...PAIR, base: PAIR.oracle }
    const redRun = runHarness(['noop', PAIR.id], {
      pairs: writePairFile('pairs-base-not-red.json', notRed),
    })
    expect(
      redRun.code === 2,
      `the harness accepted a pair whose base is not red (exit ${redRun.code})`,
    )
    expect(
      /not calibrated/.test(redRun.stderr),
      `the refusal does not name the calibration: ${redRun.stderr.trim()}`,
    )
    expect(
      !/^RESULT /m.test(redRun.stdout),
      'the harness reported a result for a pair it must refuse',
    )
  })

  check("solved goes false when the requirement's clause is removed from the corpus", () => {
    const solvedWorkspace = copyOf(workspace, 'solved')
    applyOracleCorpus(solvedWorkspace, PAIR)
    const solvedRun = runHarness(['judge', PAIR.id, '--workspace', solvedWorkspace])
    const solved = resultOf(solvedRun)
    expect(
      solved,
      `the harness printed no result for the oracle's corpus: ${solvedRun.stderr.trim() || solvedRun.stdout.trim()}`,
    )
    expect(solved.solved === true, `the oracle's corpus did not solve the pair: ${JSON.stringify(solved)}`)
    expect(
      solved.finalPass > solved.basePass,
      `the oracle's corpus did not move the count: ${JSON.stringify(solved)}`,
    )

    // The requirement's clause, removed from the corpus: the file the failing
    // clauses name goes back to the base's text.
    const base = baseJson()
    const passingFiles = new Set(
      base.passed.map((clause) => fileOfClause(clause, PAIR)).filter(Boolean),
    )
    const target = (PAIR.subjectFiles || []).find((file) => {
      const name = basename(file)
      return base.failed.some((clause) => clause.includes(name)) && !passingFiles.has(file)
    })
    expect(target, 'no subject file carries a failing clause of its own')
    const brokenWorkspace = copyOf(solvedWorkspace, 'broken')
    writeFileSync(join(brokenWorkspace, target), gitShow(PAIR.base, target))
    const brokenRun = runHarness(['judge', PAIR.id, '--workspace', brokenWorkspace])
    const broken = resultOf(brokenRun)
    expect(
      broken,
      `the harness printed no result for the broken corpus: ${brokenRun.stderr.trim() || brokenRun.stdout.trim()}`,
    )
    expect(
      broken.solved === false,
      `the corpus without ${target} still reads as solved: ${JSON.stringify(broken)}`,
    )
  })

  check('a clause that passed at the base and broke is reported as a regression', () => {
    const base = baseJson()
    expect(base.passed.length, 'the base passes no clause; there is nothing to break')
    const outcomes = []
    for (const clause of base.passed) {
      const file = fileOfClause(clause, PAIR)
      if (!file) {
        outcomes.push(`${clause}: the clause names no file`)
        continue
      }
      const brokenWorkspace = copyOf(workspace, `regressed-${outcomes.length}`)
      writeFileSync(join(brokenWorkspace, file), '')
      const run = runHarness(['judge', PAIR.id, '--workspace', brokenWorkspace])
      const result = resultOf(run)
      if (!result) {
        outcomes.push(`${clause}: the harness printed no result`)
        continue
      }
      const named = run.stdout.includes(clause)
      outcomes.push(`${clause}: regressed ${result.regressed}, named ${named ? 'yes' : 'no'}`)
      if (result.regressed >= 1 && named) return
    }
    throw new Error(`no broken clause was reported: ${outcomes.join('; ')}`)
  })

  check("the harness ran the gates and the agent's workspace holds no runner", () => {
    expect(
      /the gates ran in the harness/.test(prep.stdout),
      'the prep run does not say the gates ran in the harness',
    )
    expect(!existsSync(join(workspace, 'test')), "the agent's workspace holds a test/ directory")
    const runners = walkFiles(workspace).filter((file) => file.endsWith('.test.mjs'))
    expect(!runners.length, `the agent's workspace holds a runner: ${runners.join(', ')}`)
    expect(
      !existsSync(join(workspace, 'tools/corpus-bench.mjs')),
      "the agent's workspace holds the harness",
    )

    // A workspace that carries a runner is refused before the run starts. The
    // runner sits inside the free set, so the free-set check cannot mask the
    // refusal.
    const withRunner = copyOf(workspace, 'with-runner')
    writeFileSync(
      join(withRunner, 'skills/swarm-engineering/loose.test.mjs'),
      '// a runner the agent could use\n',
      'utf8',
    )
    const run = runHarness(['judge', PAIR.id, '--workspace', withRunner])
    expect(run.code === 2, `the harness accepted a workspace that carries a runner (exit ${run.code})`)
    expect(/runner/.test(run.stderr), `the refusal does not name the runner: ${run.stderr.trim()}`)
  })

  check('the no-op arm fails and the oracle arm passes', () => {
    const noopResult = resultOf(noop)
    expect(
      noopResult,
      `the no-op arm printed no result: ${noop.stderr.trim() || noop.stdout.trim()}`,
    )
    expect(noopResult.arm === 'noop', `the no-op arm reported the arm "${noopResult.arm}"`)
    expect(noopResult.solved === false, `the no-op arm reads as solved: ${JSON.stringify(noopResult)}`)
    expect(noopResult.baseFail >= 1, 'the base passes every clause; the no-op arm has nothing to fail')
    expect(
      noopResult.finalPass === noopResult.basePass,
      `the no-op arm changed the count: ${JSON.stringify(noopResult)}`,
    )
    const oracleResult = resultOf(oracle)
    expect(
      oracleResult,
      `the oracle arm printed no result: ${oracle.stderr.trim() || oracle.stdout.trim()}`,
    )
    expect(oracleResult.arm === 'oracle', `the oracle arm reported the arm "${oracleResult.arm}"`)
    expect(
      oracleResult.solved === true,
      `the oracle arm does not read as solved: ${JSON.stringify(oracleResult)}`,
    )
    expect(
      oracleResult.finalPass > noopResult.finalPass,
      `the oracle arm did not pass more clauses than the no-op arm: ${JSON.stringify(oracleResult)}`,
    )
  })

  check("the agent's workspace holds no oracle and a workspace that reaches one is refused", () => {
    expect(!existsSync(join(workspace, '.git')), "the agent's workspace holds a .git")
    const files = walkFiles(workspace)
    const reports = files.filter((file) => file.endsWith('craft-truth-g1.md'))
    expect(!reports.length, `the agent's workspace holds the oracle's report: ${reports.join(', ')}`)
    const short = PAIR.oracle.slice(0, 7)
    const named = files.filter((file) => file.includes(short))
    expect(
      !named.length,
      `the agent's workspace names the oracle commit in its path: ${named.join(', ')}`,
    )

    // And the harness refuses a workspace that can reach the oracle.
    const withGit = copyOf(workspace, 'with-git')
    mkdirSync(join(withGit, '.git'), { recursive: true })
    const gitRun = runHarness(['judge', PAIR.id, '--workspace', withGit])
    expect(
      gitRun.code === 2 && /\.git/.test(gitRun.stderr),
      `the harness accepted a workspace that holds a .git: ${gitRun.stderr.trim()}`,
    )
    const withReport = copyOf(workspace, 'with-report')
    mkdirSync(join(withReport, '.swarm/reports'), { recursive: true })
    writeFileSync(join(withReport, '.swarm/reports/craft-truth-g1.md'), 'the answer\n', 'utf8')
    const reportRun = runHarness(['judge', PAIR.id, '--workspace', withReport])
    expect(
      reportRun.code === 2 && /report/.test(reportRun.stderr),
      `the harness accepted a workspace that holds the oracle's report: ${reportRun.stderr.trim()}`,
    )
    const withSha = copyOf(workspace, 'with-sha')
    writeFileSync(
      join(withSha, 'skills/swarm-engineering/note.md'),
      `the oracle is ${PAIR.oracle}\n`,
      'utf8',
    )
    const shaRun = runHarness(['judge', PAIR.id, '--workspace', withSha])
    expect(
      shaRun.code === 2 && /oracle commit/.test(shaRun.stderr),
      `the harness accepted a workspace that names the oracle commit: ${shaRun.stderr.trim()}`,
    )
  })

  check('the requirement is written from the clauses that fail at the base', () => {
    const base = baseJson()
    const requirement = readFileSync(join(workspace, '.bench/requirement.md'), 'utf8')
    expect(base.failed.length, 'the base fails no clause; there is no requirement to write')
    for (const clause of base.failed) {
      expect(
        requirement.includes(clause),
        `the requirement does not name the failing clause: ${clause}`,
      )
    }
    expect(!requirement.includes(PAIR.oracle), 'the requirement names the oracle commit')
  })

  check('the blind arm writes the requirement without the detail, and the default writes it', () => {
    const defaultRequirement = readFileSync(join(workspace, '.bench/requirement.md'), 'utf8')
    const blind = runHarness(['prep', PAIR.id, '--no-detail'])
    expect(
      blind.code === 0,
      `the blind prep exited ${blind.code}: ${blind.stderr.trim() || blind.stdout.trim()}`,
    )
    const blindWorkspace = (blind.stdout.match(/^\s*workspace:\s*(.+)$/m) || [])[1] || ''
    expect(blindWorkspace !== '', 'the blind prep printed no workspace')
    expect(
      blindWorkspace !== workspace,
      'the blind prep wrote into the workspace the default requirement is in',
    )
    const blindRequirement = readFileSync(join(blindWorkspace, '.bench/requirement.md'), 'utf8')
    const base = baseJson()
    for (const clause of base.failed) {
      expect(
        blindRequirement.includes(clause),
        `the blind requirement does not name the failing clause: ${clause}`,
      )
    }
    const arrow = /^-\s+.+ -> .+$/m
    expect(!arrow.test(blindRequirement), 'the blind requirement carries a detail the gate reported')
    expect(arrow.test(defaultRequirement), 'the default requirement carries no detail the gate reported')
    const after = readFileSync(join(workspace, '.bench/requirement.md'), 'utf8')
    expect(after === defaultRequirement, 'the blind prep rewrote the default requirement')
  })

  check('the harness reports counts and no score, no grade and no rating', () => {
    const outputs = {
      prep: `${prep.stdout}${prep.stderr}`,
      noop: `${noop.stdout}${noop.stderr}`,
      oracle: `${oracle.stdout}${oracle.stderr}`,
    }
    for (const [name, text] of Object.entries(outputs)) {
      for (const word of ['score', 'grade', 'rating', 'EvoScore']) {
        expect(
          !new RegExp(`\\b${word}\\b`, 'i').test(text),
          `the ${name} output carries the word "${word}"`,
        )
      }
    }
  })

  check('the commands behave as the CLI table says', () => {
    const pairs = runHarness(['pairs'])
    expect(pairs.code === 0, `pairs exited ${pairs.code}: ${pairs.stderr.trim()}`)
    expect(new RegExp(`^pair ${PAIR.id}:`, 'm').test(pairs.stdout), 'pairs does not print the pair')
    const result = resultOf(noop)
    expect(result, 'the no-op arm printed no result')
    for (const key of RESULT_KEYS) {
      expect(key in result, `the result JSON lacks ${key}`)
    }
    const extra = Object.keys(result).filter((key) => !RESULT_KEYS.includes(key))
    expect(!extra.length, `the result JSON carries keys the interface does not name: ${extra.join(', ')}`)
    const unknown = runHarness(['nope'])
    expect(unknown.code === 2, `an unknown command exited ${unknown.code}, expected 2`)
    expect(/usage/.test(unknown.stderr), 'an unknown command prints no usage')
    const noWorkspace = runHarness(['judge', PAIR.id])
    expect(noWorkspace.code === 2, `judge without --workspace exited ${noWorkspace.code}, expected 2`)
    expect(/workspace/.test(noWorkspace.stderr), 'judge without --workspace does not say so')
  })

  console.log(`SUITE CHECKS: ${checks.length}`)
  console.log(failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`)
  for (const entry of checks) {
    if (!entry.ok) {
      console.log(`FAILED: ${entry.name}${entry.detail === '' ? '' : ` (${entry.detail})`}`)
    }
  }

  // The trees the harness kept for this gate: the base it compared with, the
  // workspace it would have handed the agent, and the oracle's tree.
  try {
    const state = JSON.parse(readFileSync(STATE_FILE, 'utf8'))
    for (const held of Object.values(state)) {
      if (!held || typeof held !== 'object') continue
      const oracleTree = held.calibration && held.calibration.oracle
      for (const path of [held.workspace, held.blindWorkspace, held.baseTree, oracleTree && oracleTree.tree]) {
        if (path) rmSync(path, { recursive: true, force: true })
      }
    }
  } catch {
    // No state to clean up.
  }
  rmSync(SCRATCH, { recursive: true, force: true })
  process.exit(failures === 0 ? 0 : 1)
}

/**
 * Run the five red proofs: each one a copy of the harness, outside the
 * repository, with one thing changed so that exactly one check fails.
 * @returns {void}
 */
function runProofs() {
  const proofs = [
    {
      id: 'C1',
      breaks: 'the calibration refuses a pair whose oracle is not green or whose base is not red',
      from: 'if (!calibration.ok) refuse(',
      to: 'if (false && !calibration.ok) refuse(',
    },
    {
      id: 'C2',
      breaks: "solved goes false when the requirement's clause is removed from the corpus",
      from:
        "    arm: 'candidate',\n" +
        '    basePass: base.counts.passed,\n' +
        '    baseFail: base.counts.failed,\n' +
        '    finalPass: measured.counts.passed,\n' +
        '    solved: measured.counts.failed === 0 && measured.counts.total > 0,',
      to:
        "    arm: 'candidate',\n" +
        '    basePass: base.counts.passed,\n' +
        '    baseFail: base.counts.failed,\n' +
        '    finalPass: measured.counts.passed,\n' +
        '    solved: true,',
    },
    {
      id: 'C3',
      breaks: 'a clause that passed at the base and broke is reported as a regression',
      from:
        '  const regressed = base.counts.total === measured.counts.total\n' +
        '    ? Math.max(broken.length, dropped)\n' +
        '    : broken.length',
      to: '  const regressed = 0',
    },
    {
      id: 'C4',
      breaks: "the harness ran the gates and the agent's workspace holds no runner",
      from: "if (file.endsWith('.test.mjs')) violations.push(",
      to: "if (false && file.endsWith('.test.mjs')) violations.push(",
    },
    {
      id: 'C5',
      breaks: 'the no-op arm fails and the oracle arm passes',
      from: '  const measured = calibration.oracle',
      to: '  const measured = calibration.base',
    },
  ]

  writePairFile('pairs.json', PAIR)

  const source = readFileSync(HARNESS, 'utf8')
  let proved = 0
  for (const proof of proofs) {
    const mutated = source.replace(proof.from, proof.to)
    if (mutated === source) {
      console.log(`PROOF ${proof.id} — NOT PROVED: the mutation did not apply to the harness`)
      console.log(`  the change: ${proof.from.replace(/\n/g, ' | ')}`)
      continue
    }
    const dir = mkdtempSync(join(tmpdir(), `corpus-bench-proof-${proof.id}-`))
    const copy = join(dir, 'corpus-bench.mjs')
    writeFileSync(copy, mutated, 'utf8')
    const run = spawnSync(process.execPath, [SELF], {
      cwd: ROOT,
      encoding: 'utf8',
      maxBuffer: 1 << 28,
      env: {
        ...process.env,
        CORPUS_BENCH_HARNESS: copy,
        CORPUS_BENCH_PROOFS: '',
        CORPUS_BENCH_PAIRS: PAIR_FILE,
        CORPUS_BENCH_STATE: join(SCRATCH, `state-${proof.id}.json`),
        CORPUS_BENCH_GIT_ROOT: GIT_ROOT,
      },
    })
    const failedLines = [...(run.stdout || '').matchAll(/^FAILED: (.+)$/gm)].map((match) =>
      match[1].trim(),
    )
    const one = failedLines.length === 1
    const right = one && failedLines[0].startsWith(proof.breaks)
    if (one && right) proved += 1
    console.log(`PROOF ${proof.id} — ${one && right ? 'proved' : 'NOT PROVED'}`)
    console.log(`  the check it must break: ${proof.breaks}`)
    console.log(`  the harness copy: ${copy}`)
    console.log(`  the change: ${proof.from.replace(/\n/g, ' | ')} => ${proof.to.replace(/\n/g, ' | ')}`)
    console.log(`  the checks that failed: ${failedLines.length}`)
    for (const line of failedLines) console.log(`    FAILED: ${line}`)
  }
  console.log('')
  console.log(`PROOFS: ${proofs.length} run, ${proved} proved, ${proofs.length - proved} not proved`)
  process.exit(proved === proofs.length ? 0 : 1)
}

if (process.env.CORPUS_BENCH_PROOFS === '1') {
  runProofs()
} else {
  runChecks()
}
