#!/usr/bin/env node
// tools/run.mjs
//
// The executable test bed for the swarm_graph capability.
//
//   node docs/validation/graph-lab/tools/run.mjs [--layer=A|B|C|D|E|F|all]
//                                                    [--json=<file>]
//                                                    [--verify-manifest]
//
// Every check of test-plan.md §3–§ is evaluated against the plugin's own
// exported functions and printed as one line:
//
//   <id> <PASS|KNOWN-DEFECT|UNEXPECTED-FAIL> [<requirement ids>] <what it asserted>
//
// The expected value of a check is the CONTRACT-CORRECT value. When the
// observed value differs, the difference is a finding:
//   - the check is registered in KNOWN_DEFECTS  -> KNOWN-DEFECT (the run does
//     not fail; the line prints the cause and the fix)
//   - the check is not registered                -> UNEXPECTED-FAIL (the run
//     fails)
//
// Exit codes:
//   0  no UNEXPECTED-FAIL and every registered known defect still reproduces
//   1  at least one UNEXPECTED-FAIL (a check, or a mutation the matrix cannot
//      discriminate)
//   2  a registered known defect turned green: the plugin was fixed and the
//      registry has to be updated
//
// The bed writes nothing outside its own temporary directory: the fixture is
// read, the cyclic fixture and every mutation copy are written into a
// temporary directory. That claim is asserted from the bed's own write ledger
// (lib/write-tracker.js), not from a diff of the repository tree: a diff
// measures the environment — the live .swarm/ corpus of a running swarm is
// never silent — while the ledger measures the bed.

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { CHECKS, KNOWN_DEFECTS, knownDefectFor, REQUIREMENT_SETS, CHECK_REQUIREMENTS, LAYER_NAMES, REBASELINED_DEFECTS } from './checks.mjs';
import { answerAll, FIXTURE_DIR, REPO_ROOT, REPO_SWARM_DIR, MANIFEST_FILE, TOOLS_DIR, insideRepo } from './lib/derive.js';
import { loadBoards } from './boards.mjs';
import { writeCycleFixture } from './lib/cycle-fixture.js';
import { equal, text, diff, hasFlag, scanAssertionDiscipline } from './lib/assert.js';
import { setTempRoot, allowPath, writesOutsideTempRoot } from './lib/write-tracker.js';
import { runMutations, MATRIX_DEFECTS, MATRIX_DEFECTS_RETIRED } from './mutations.mjs';

function argValue(name) {
  const prefix = `--${name}=`;
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i += 1) {
    if (args[i].startsWith(prefix)) return args[i].slice(prefix.length);
    if (args[i] === `--${name}` && i + 1 < args.length) return args[i + 1];
  }
  return null;
}

/** The bed's own sources — the files the assertion-discipline scan reads. */
function bedSources(dir) {
  const out = [];
  const walk = (current) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(mjs|js)$/.test(entry.name)) out.push(full);
    }
  };
  walk(dir);
  return out.sort();
}

const LAYER = argValue('layer') || 'all';
// Which layers this run evaluates. 'all' evaluates every layer; a single
// letter evaluates that layer only (the plan's reproduction commands name
// `--layer A` and `--layer E`).
const layerEnabled = (layer) => LAYER === 'all' || LAYER === layer;
const JSON_OUT = argValue('json');
// The JSON report is the caller's chosen path: it may live anywhere, so it is
// the one path outside the bed's temporary root that is excluded by name.
allowPath(JSON_OUT);
const VERIFY_MANIFEST = hasFlag(process.argv.slice(2), '--verify-manifest');
const DEPTH = Number(process.env.GRAPH_LAB_DEPTH || '0');
const NESTED = DEPTH >= 1;
const SKIP_DETERMINISM = DEPTH >= 2;
const INJECT = process.env.GRAPH_LAB_INJECT || '';
const RUN_PATH = path.join(path.dirname(fileURLToPath(import.meta.url)), 'run.mjs');

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

/** Every file under `dir`, as {relative path: sha256}. */
function snapshotTree(dir) {
  const out = {};
  const walk = (current, prefix) => {
    let entries;
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch (error) {
      return;
    }
    for (const entry of entries.sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const full = path.join(current, entry.name);
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) walk(full, rel);
      else if (entry.isFile()) out[rel] = sha256(fs.readFileSync(full));
    }
  };
  walk(dir, '');
  return out;
}

function sameTree(a, b) {
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  for (const key of keysA) {
    if (a[key] !== b[key]) return false;
  }
  return true;
}

/** The paths that differ between two tree snapshots (added, removed, changed). */
function changedPaths(a, b) {
  const keys = new Set(Object.keys(a).concat(Object.keys(b)));
  const changed = [];
  for (const key of keys) {
    if (a[key] !== b[key]) changed.push(key);
  }
  return changed.sort();
}

/** Does the frozen fixture still match the manifest the plan ships? */
function manifestReport(root) {
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_FILE, 'utf8'));
  const files = manifest.files || [];
  const snapshot = snapshotTree(root);
  const mismatched = [];
  for (const file of files) {
    if (snapshot[file.path] !== file.sha256) mismatched.push(file.path);
  }
  return {
    claimed: files.length,
    matched: files.length - mismatched.length,
    mismatched,
    matches: mismatched.length === 0 && files.length > 0,
  };
}

/** Copy the repository into a checkout that carries no .swarm/ corpus. */
function cleanCheckout(tempRoot) {
  const copy = path.join(tempRoot, 'clean-checkout');
  fs.rmSync(copy, { recursive: true, force: true });
  fs.mkdirSync(copy, { recursive: true });
  const skip = new Set(['.git', '.swarm', 'node_modules']);
  const copyDir = (from, to) => {
    for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
      if (skip.has(entry.name)) continue;
      const source = path.join(from, entry.name);
      const target = path.join(to, entry.name);
      if (entry.isDirectory()) {
        fs.mkdirSync(target, { recursive: true });
        copyDir(source, target);
      } else if (entry.isSymbolicLink()) {
        fs.symlinkSync(fs.readlinkSync(source), target);
      } else if (entry.isFile()) {
        fs.copyFileSync(source, target);
      }
    }
  };
  copyDir(REPO_ROOT, copy);
  return copy;
}

/** The shipped suite, run in a checkout that carries no .swarm/ corpus. */
function runShippedSuite(tempRoot) {
  const copy = cleanCheckout(tempRoot);
  const result = spawnSync(process.execPath, ['test/run.mjs'], { cwd: copy, encoding: 'utf8' });
  const output = `${result.stdout || ''}${result.stderr || ''}`;
  const failed = output.split('\n')
    .filter((line) => line.startsWith('FAILED:'))
    .map((line) => line.slice('FAILED:'.length).trim());
  const suiteFile = path.join(copy, 'test', 'swarm-graph.test.mjs');
  let header = '';
  try {
    header = fs.readFileSync(suiteFile, 'utf8').split('\n').slice(0, 20).join('\n');
  } catch (error) {
    header = '';
  }
  return {
    exitCode: result.status === null ? -1 : result.status,
    failed,
    workspaceCheckFailed: failed.some((line) => /the root resolution finds the workspace it runs in/.test(line)),
    headerClaimsNoCorpus: /no \.swarm\//i.test(header),
  };
}

// ---------------------------------------------------------------- the run

const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'graph-lab-'));
// Everything the bed writes below this root is the bed's own scratch space.
setTempRoot(tempRoot);
const fixtureRoot = FIXTURE_DIR;

const before = {
  fixture: snapshotTree(fixtureRoot),
  repoSwarm: snapshotTree(REPO_SWARM_DIR),
};

// The negative controls of the mutation matrix act on the bed itself: they are
// injected through the environment, and they only ever act on a copy of the
// fixture that lives outside the repository.
if (INJECT === 'write-fixture' && !insideRepo(fixtureRoot)) {
  const target = path.join(fixtureRoot, 'README.md');
  if (fs.existsSync(target)) fs.appendFileSync(target, 'x');
  else fs.writeFileSync(path.join(fixtureRoot, 'bed-injection.txt'), 'x');
}

// The M-14 injection: one byte into a directory that is NOT this process's own
// temporary root. The harness that spawned this process created that
// directory and handed it over through the environment; this process treats it
// as foreign, so the write lands outside its root and the write ledger — and
// with it H-03 — sees it. The byte never touches the repository.
if (INJECT === 'write-outside') {
  const outside = process.env.GRAPH_LAB_OUTSIDE_DIR;
  if (outside) fs.writeFileSync(path.join(outside, 'outside-write.txt'), 'x');
}

const boards = loadBoards(fixtureRoot);
const cycleRoot = path.join(tempRoot, 'cycle');
fs.mkdirSync(cycleRoot, { recursive: true });
writeCycleFixture(cycleRoot, fs, path);

const conventionsRoot = path.join(TOOLS_DIR, '..', 'fixtures', 'conventions');
const conventionBoards = loadBoards(conventionsRoot);
const world = {
    conventions: answerAll(conventionsRoot, conventionBoards.populated.board),
  noBoard: answerAll(fixtureRoot, null),
  empty: answerAll(fixtureRoot, boards.empty.board),
  populated: answerAll(fixtureRoot, boards.populated.board),
  cycle: answerAll(cycleRoot, null),
};
world.populated.boardFileName = boards.populated.fileName;

// ---- layer D, part one: the determinism of the bed itself.
//
// The parent compares two children; each child compares two of its own
// children; the grandchildren stop there (depth 2), so the recursion ends.
let determinism = { identical: false, skipped: true };
if (SKIP_DETERMINISM) {
  determinism = { identical: false, skipped: true };
} else {
  const child = (depth) => spawnSync(process.execPath, [RUN_PATH, '--layer=D'], {
    env: { ...process.env, GRAPH_LAB_DEPTH: String(depth) },
    encoding: 'buffer',
  });
  const first = child(DEPTH + 1);
  const second = child(DEPTH + 1);
  determinism = {
    identical: Buffer.compare(first.stdout, second.stdout) === 0 && first.status === second.status,
    skipped: false,
  };
}

// ---- layer D, part two: the shipped suite in a checkout without .swarm/.
const suite = NESTED
  ? { exitCode: 0, failed: [], workspaceCheckFailed: false, headerClaimsNoCorpus: false, skipped: true }
  : { ...runShippedSuite(tempRoot), skipped: false };

// The world the checks read. Layer D contributes its three parts.
world.determinism = determinism;
world.suite = suite;
world.fixtures = {};

// ---- the evaluation of every check.
const evaluations = new Map();
const evaluate = (check) => {
  const observed = check.observe(world);
  const passed = equal(check.expected, observed);
  const defect = knownDefectFor(check.id);
  const status = passed ? 'PASS' : (defect ? 'KNOWN-DEFECT' : 'UNEXPECTED-FAIL');
  evaluations.set(check.id, { check, status, observed, defect, passed });
  return evaluations.get(check.id);
};

for (const check of CHECKS) {
  if (check.layer === 'A' || check.layer === 'B' || check.layer === 'C' || check.layer === 'F') evaluate(check);
}

// H-01: two consecutive runs of the bed produce byte-identical output.
evaluations.set('H-01', {
  check: CHECKS.filter((c) => c.id === 'H-01')[0],
  status: determinism.skipped ? 'SKIP' : (determinism.identical ? 'PASS' : 'UNEXPECTED-FAIL'),
  observed: determinism.identical,
  defect: null,
  passed: determinism.identical,
  skipped: determinism.skipped,
});

if (!suite.skipped) {
  evaluate(CHECKS.filter((c) => c.id === 'H-04')[0]);
  evaluate(CHECKS.filter((c) => c.id === 'H-05')[0]);
} else {
  for (const id of ['H-04', 'H-05']) {
    evaluations.set(id, {
      check: CHECKS.filter((c) => c.id === id)[0],
      status: 'SKIP',
      observed: null,
      defect: null,
      passed: false,
      skipped: true,
    });
  }
}

// ---- layer D, part three: the fixture and the repository corpus are read-only.
//
// The snapshot is taken before the mutation matrix runs, so the matrix has a
// base world to compare against; the final snapshot after the matrix decides
// whether the matrix itself wrote anything.
// The concurrent-writer observation: how many files under the repository's
// .swarm/ tree changed while this run was in flight. The repository's .swarm/
// tree is a live corpus — every lane of a running swarm writes reports and
// decisions into it — so a diff of that tree measures the ENVIRONMENT, not
// the bed: another writer is not the bed. It is reported, and it can never
// fail the run. What R-09 actually asks for is asserted by the write ledger
// instead: every write THIS process performed has to have landed inside its
// own temporary root.
let repoSwarmChangedCount = 0;

function countChangedPaths(beforeTree, afterTree) {
  const keys = new Set(Object.keys(beforeTree).concat(Object.keys(afterTree)));
  let changed = 0;
  for (const key of keys) {
    if (beforeTree[key] !== afterTree[key]) changed += 1;
  }
  return changed;
}

function observeFixtures(snapshot) {
  const manifest = manifestReport(fixtureRoot);
  repoSwarmChangedCount = countChangedPaths(before.repoSwarm, snapshot.repoSwarm);
  return {
    h02: { matchesManifest: manifest.matches, unchangedByRun: sameTree(before.fixture, snapshot.fixture) },
    h03: {
      writesOutsideTempRoot: writesOutsideTempRoot(),
      fixtureHashesUnchanged: sameTree(before.fixture, snapshot.fixture),
      fixtureFileCountUnchanged: Object.keys(before.fixture).length === Object.keys(snapshot.fixture).length,
    },
  };
}

function setFixtureEvaluations(snapshot) {
  const observed = observeFixtures(snapshot);
  for (const [id, value] of [['H-02', observed.h02], ['H-03', observed.h03]]) {
    const check = CHECKS.filter((c) => c.id === id)[0];
    const passed = equal(check.expected, value);
    const defect = knownDefectFor(id);
    evaluations.set(id, {
      check,
      status: passed ? 'PASS' : (defect ? 'KNOWN-DEFECT' : 'UNEXPECTED-FAIL'),
      observed: value,
      defect: passed ? null : defect,
      passed,
    });
  }
}

setFixtureEvaluations({ fixture: snapshotTree(fixtureRoot), repoSwarm: snapshotTree(REPO_SWARM_DIR) });

// ---- layer E: the mutation matrix.
const baseStatus = {};
for (const [id, evaluation] of evaluations) {
  baseStatus[id] = { status: evaluation.status, observed: evaluation.observed };
}
const matrix = (LAYER === 'E' || LAYER === 'all')
  ? runMutations({ baseWorld: world, baseStatus, fixtureRoot, cycleRoot, conventionsRoot, runPath: RUN_PATH, tempRoot })
  : [];

// ---- the after snapshot: the bed must have written nothing.
const after = {
  fixture: snapshotTree(fixtureRoot),
  repoSwarm: snapshotTree(REPO_SWARM_DIR),
};
setFixtureEvaluations(after);

// ---------------------------------------------------------------- output

const manifest = manifestReport(fixtureRoot);

function requirementIds(check) {
  const set = CHECK_REQUIREMENTS[check.id] || REQUIREMENT_SETS[check.layer] || [];
  return `[${set.join(', ')}]`;
}

// The checks this run reports. The world is always evaluated in full — the
// mutation matrix needs every base status — but a run that names one layer
// reports that layer only.
const reported = CHECKS.filter((check) => evaluations.has(check.id) && layerEnabled(check.layer));

const lines = [];
for (const check of reported) {
  const evaluation = evaluations.get(check.id);
  lines.push(`${check.id} ${evaluation.status} ${requirementIds(check)} ${check.what}`);
  if (evaluation.status !== 'PASS' && evaluation.status !== 'SKIP') {
    lines.push(`      expected: ${text(check.expected)}`);
    lines.push(`      observed: ${text(evaluation.observed)}`);
    if (evaluation.defect) {
      lines.push(`      cause: ${evaluation.defect.cause}`);
      lines.push(`      fix: ${evaluation.defect.fix}`);
    }
  }
}

// The summary.
const counts = { PASS: 0, 'KNOWN-DEFECT': 0, 'UNEXPECTED-FAIL': 0, SKIP: 0 };
for (const check of reported) counts[evaluations.get(check.id).status] += 1;
const total = reported.length;

const byLayer = [];
for (const layer of ['A', 'B', 'C', 'D', 'F']) {
  const layerChecks = reported.filter((check) => check.layer === layer);
  if (layerChecks.length === 0) continue;
  const layerCounts = { PASS: 0, 'KNOWN-DEFECT': 0, 'UNEXPECTED-FAIL': 0, SKIP: 0 };
  for (const check of layerChecks) layerCounts[evaluations.get(check.id).status] += 1;
  byLayer.push(`    ${layer}: ${layerCounts.PASS} PASS, ${layerCounts['KNOWN-DEFECT']} KNOWN-DEFECT, ${layerCounts['UNEXPECTED-FAIL']} UNEXPECTED-FAIL, ${layerCounts.SKIP} SKIP — ${LAYER_NAMES[layer]}`);
}

const unexpectedFails = reported.filter((check) => evaluations.get(check.id).status === 'UNEXPECTED-FAIL');
const turnedGreen = reported.filter((check) => {
  const evaluation = evaluations.get(check.id);
  return evaluation.defect && evaluation.passed;
});

const matrixPairs = matrix.reduce((sum, m) => sum + m.entries.length, 0);
const matrixDiscriminated = matrix.reduce((sum, m) => sum + m.entries.filter((e) => e.discriminated).length, 0);
const matrixFailures = matrix.flatMap((m) => m.entries
  .filter((e) => !e.discriminated && !(m.knownDefect && m.defect))
  .map((e) => `${m.id}/${e.check}`));

const discipline = scanAssertionDiscipline(bedSources(TOOLS_DIR));

lines.push('SUMMARY');
  if (REBASELINED_DEFECTS.length > 0) {
    lines.push('  re-baselined defects (the fix landed first, then the baseline moved):');
    for (const entry of REBASELINED_DEFECTS) {
      lines.push(`    ${entry.kd} (${entry.checks.join(', ')}) —  ${entry.defect}`);
      lines.push(`      fix: ${entry.fix}`);
      lines.push(`      fix landed ${entry.fixLandedOn}; re-baselined ${entry.reBaselinedOn} (after the fix)`);
    }
  }
  lines.push(`  checks: ${total} total — ${counts.PASS} PASS, ${counts['KNOWN-DEFECT']} KNOWN-DEFECT, ${counts['UNEXPECTED-FAIL']} UNEXPECTED-FAIL, ${counts.SKIP} SKIP`);
lines.push('  by layer:');
for (const line of byLayer) lines.push(line);
lines.push(`  assertion discipline (R-02): ${discipline.scanned} source file(s) scanned, ${discipline.offenders.length} offender(s)`);
for (const offender of discipline.offenders) lines.push(`    offender: ${offender.file} — ${offender.shape}`);
lines.push(`  mutation matrix (R-03): ${matrix.length} mutations, ${matrixPairs} pairs — ${matrixDiscriminated} discriminate, ${matrixPairs - matrixDiscriminated - matrixFailures.length} known defects, ${matrixFailures.length} failures`);
if (matrix.length > 0) {
  // R-03 asks every value-exact check to have a named failure proof. A check
  // that no corpus mutation can falsify is reported here, not hidden.
  const coveredByMatrix = new Set();
  for (const entry of matrix) for (const pair of entry.entries) coveredByMatrix.add(pair.check);
  const withoutProof = reported.filter((check) => !coveredByMatrix.has(check.id)).map((check) => check.id);
  lines.push(`  failure-proof coverage (R-03): ${reported.length - withoutProof.length} of ${reported.length} checks carry a mutation pair`);
  if (withoutProof.length > 0) lines.push(`    without a failure proof: ${withoutProof.join(', ')}`);
}
lines.push("  boundaries (R-10): the live-board path is NOT exercised by this bed; a host with the agent-teams service is NOT exercised; the plugin's own corpus in a checkout that has one is NOT exercised; the corpus shapes the real lab does not have are NOT exercised — the bed runs against the frozen fixture only");
lines.push('  open known defects:');
const reportedIds = new Set(reported.map((check) => check.id));
for (const defect of KNOWN_DEFECTS) {
  const open = defect.checks.filter((id) => {
    const evaluation = evaluations.get(id);
    return reportedIds.has(id) && evaluation && evaluation.defect && !evaluation.passed;
  });
  if (open.length === 0) continue;
  lines.push(`    ${defect.kd} (${open.join(', ')}) ${defect.finding === '-' ? '' : defect.finding + ' '}— ${defect.cause}`);
  lines.push(`      fix: ${defect.fix}`);
}
// Retired matrix-level defects: a (mutation, check) pair that once could not
// discriminate and now does. The entries stay, so a reader can check the
// repair against the numbers it moved instead of trusting a line of prose.
if (MATRIX_DEFECTS_RETIRED.length > 0) {
  lines.push('  retired matrix-level defects (the pair discriminates now; the entry stays so the repair is checkable):');
  for (const defect of MATRIX_DEFECTS_RETIRED) {
    lines.push(`    ${defect.kd} (${defect.mutation} → ${defect.check}) retired ${defect.retiredOn}`);
    lines.push(`      ${defect.repair}`);
  }
}
for (const defect of MATRIX_DEFECTS) {
  const mutation = matrix.filter((m) => m.id === defect.mutation)[0];
  if (!mutation) continue;
  const open = mutation.entries.filter((e) => !e.discriminated && defect.check.split(',').indexOf(e.check) !== -1);
  if (open.length === 0) continue;
  lines.push(`    ${defect.kd} (${defect.mutation}/${defect.check}) — ${defect.cause}`);
  lines.push(`      fix: ${defect.fix}`);
}

if (matrix.length > 0) {
  lines.push('  mutation detail:');
  for (const mutation of matrix) {
    const verdict = mutation.entries.every((e) => e.discriminated)
      ? 'PASS'
      : (mutation.knownDefect ? 'KNOWN-DEFECT' : 'FAIL');
    lines.push(`    ${mutation.id} ${verdict} — ${mutation.note}`);
    for (const entry of mutation.entries) {
      const tag = entry.discriminated ? 'discriminates' : 'does not discriminate';
      lines.push(`      ${entry.check}: ${tag} (${entry.baseStatus} — ${entry.mutatedStatus}; ${entry.detail})`);
    }
  }
}

if (unexpectedFails.length > 0) {
  lines.push(`  exit: 1 — ${unexpectedFails.length} check(s) failed unexpectedly: ${unexpectedFails.map((c) => c.id).join(', ')}`);
} else if (matrixFailures.length > 0) {
  lines.push(`  exit: 1 — ${matrixFailures.length} mutation/check pair(s) did not discriminate: ${matrixFailures.join(', ')}`);
} else if (turnedGreen.length > 0) {
  lines.push(`  exit: 2 — a registered known defect turned green: ${turnedGreen.map((c) => c.id).join(', ')}; update the registry`);
} else {
  lines.push('  exit: 0 — every check passed or reproduced a registered known defect');
}

let output = lines.join('\n') + '\n';
if (INJECT === 'nondeterminism') {
  // The M-12 injection. It has to differ between two consecutive runs for
  // certain, so it carries the process id rather than a random letter: a
  // random letter would make the mutation flaky (two runs could draw the same
  // one, and the mutation would then not discriminate).
  output += `injected:${process.pid}\n`;
}
process.stdout.write(output);
// The concurrent-writer observation. It is about the environment, not about
// the bed: the repository's .swarm/ tree is the live corpus of a running
// swarm, so another lane writing a report into it while this run is in
// flight is not a defect of the bed. The count therefore goes to stderr — // stdout has to stay byte-identical between two runs for H-01 to hold, and
// that number is another writer's to move.
process.stderr.write(`  concurrent writer (R-09): ${repoSwarmChangedCount} file(s) under the repository .swarm/ changed while this run was in flight — an observation about other writers, not about the bed; the bed's own writes are asserted by H-03 (writesOutsideTempRoot=${writesOutsideTempRoot()})\n`);

if (JSON_OUT) {
  const payload = {};
  for (const [id, evaluation] of evaluations) {
    payload[id] = {
      status: evaluation.status,
      expected: evaluation.check.expected,
      observed: evaluation.observed,
    };
  }
  fs.writeFileSync(JSON_OUT, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
}

fs.rmSync(tempRoot, { recursive: true, force: true });

let exitCode = 0;
if (unexpectedFails.length > 0 || matrixFailures.length > 0 || discipline.offenders.length > 0) exitCode = 1;
else if (turnedGreen.length > 0) exitCode = 2;
if (VERIFY_MANIFEST) {
  process.stdout.write(`manifest: ${manifest.matched}/${manifest.claimed} files match, ${manifest.mismatched.length} mismatched\n`);
  if (!manifest.matches) exitCode = 1;
}
process.exit(exitCode);
