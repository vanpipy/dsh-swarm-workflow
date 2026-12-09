#!/usr/bin/env node
/**
 * G11 lane A — `.swarm/corpus-pairs.json`: the craft corpus's own git history,
 * expressed as SWE-CI-style base -> oracle pairs.
 *
 * The file is DERIVED FROM THE DIFFS and CALIBRATED BY EXECUTION:
 *   - the candidate set is every commit that touched `skills/swarm-engineering/`;
 *   - a candidate's base is the oracle's first parent; its subject files, test
 *     set and overlay are the diff's own files;
 *   - a pair QUALIFIES only when the oracle is green on its own test set and
 *     the base is red on at least one clause of that test set.
 *
 * A candidate that fails either test is recorded as not a pair, with the
 * reason — never dropped.
 *
 * Usage:
 *   node .swarm/tools/corpus-pairs.mjs            # calibrate, write the file, print the summary
 *   node .swarm/tools/corpus-pairs.mjs --verify   # re-run the calibration; exit 0 iff every verdict reproduces
 *   node .swarm/tools/corpus-pairs.mjs --dry-run  # calibrate and print, write nothing
 *   node .swarm/tools/corpus-pairs.mjs --only P1  # calibrate one candidate; prints, writes nothing
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const OUT_FILE = path.join(ROOT, '.swarm', 'corpus-pairs.json');
const DESIGN_FILE = path.join(ROOT, '.swarm', 'designs', 'g11-the-corpus-is-a-benchmark.md');
const SUBJECT_DIR = 'skills/swarm-engineering';
const TEST_DIR = 'test';
const CRAFT_DIR = 'craft';
const TMP_ROOT = path.join(os.tmpdir(), 'dsh-g11-corpus-pairs');
const GATE_TIMEOUT_MS = 120_000;

/**
 * The ids the design of record gives its seven candidates (design §4's tables).
 * Only the NAMES live here: every commit, parent, file list and verdict is
 * re-measured from git. The map is checked against the design file at run
 * time, so a design that moves a commit is reported instead of ignored.
 */
const DESIGN_IDS = new Map([
  ['619b985', 'P0'],
  ['593eee6', 'P1'],
  ['9e2f8bd', 'P2'],
  ['2ab31d6', 'P3'],
  ['854f34c', 'P4'],
  ['6a09345', 'P5'],
  ['7822207', 'P6'],
]);

const args = process.argv.slice(2);
const VERIFY = args.includes('--verify');
const DRY_RUN = args.includes('--dry-run');
const ONLY = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;

// ---------------------------------------------------------------- git helpers

function git(argsList, opts = {}) {
  const res = spawnSync('git', argsList, {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    ...opts,
  });
  if (res.status !== 0) {
    throw new Error(`git ${argsList.join(' ')} failed (${res.status}): ${(res.stderr || '').trim()}`);
  }
  return (res.stdout || '').trim();
}

/** `git diff --name-status` rows for one directory, as { status, path }. */
function diffRows(base, oracle, dir) {
  const raw = git(['diff', '--name-status', base, oracle, '--', dir]);
  return raw
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const parts = line.split('\t');
      const status = parts[0];
      const file = parts[parts.length - 1]; // for a rename: the destination
      return { status, path: file.split(path.sep).join('/') };
    });
}

/** Every file of a directory at a commit. */
function treeFiles(sha, dir) {
  const raw = git(['ls-tree', '-r', '--name-only', sha, '--', dir]);
  return raw.split('\n').filter(Boolean);
}

function existsAt(sha, file) {
  const res = spawnSync('git', ['cat-file', '-e', `${sha}:${file}`], { cwd: ROOT, encoding: 'utf8' });
  return res.status === 0;
}

// ------------------------------------------------------------- the candidates

/** Every commit that touched the corpus, oldest first, with the design's id where it has one. */
function candidates() {
  const raw = git(['log', '--format=%H%x09%ct', '--reverse', '--', SUBJECT_DIR]);
  const list = raw
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [sha, ct] = line.split('\t');
      return { sha, short: sha.slice(0, 7), ct: Number(ct), id: DESIGN_IDS.get(sha.slice(0, 7)) ?? null };
    });
  const used = new Set(list.map((c) => c.id).filter(Boolean));
  let next = 7;
  for (const c of list) {
    if (c.id) continue;
    while (used.has(`P${next}`)) next += 1;
    c.id = `P${next}`;
    used.add(c.id);
  }
  return list;
}

/** The design of record must still name every commit the map gives an id to. */
function checkDesignAgreement(list) {
  if (!fs.existsSync(DESIGN_FILE)) return 'the design of record is missing';
  const design = fs.readFileSync(DESIGN_FILE, 'utf8');
  const missing = list.filter((c) => DESIGN_IDS.has(c.short) && !design.includes(c.short)).map((c) => c.short);
  if (missing.length > 0) return `the design of record no longer names ${missing.join(', ')}`;
  return null;
}

// ------------------------------------------------------------- materializing

function materialize(sha, dest) {
  fs.mkdirSync(dest, { recursive: true });
  const tarFile = path.join(path.dirname(dest), `${path.basename(dest)}.tar`);
  git(['archive', '--format=tar', '-o', tarFile, sha]);
  const res = spawnSync('tar', ['-xf', tarFile, '-C', dest], { encoding: 'utf8' });
  fs.rmSync(tarFile, { force: true });
  if (res.status !== 0) throw new Error(`tar could not unpack ${sha}: ${(res.stderr || '').trim()}`);
}

/** A node_modules junction, so a gate that imports a package can resolve it. */
function linkNodeModules(tree) {
  const source = path.join(ROOT, 'node_modules');
  const dest = path.join(tree, 'node_modules');
  if (!fs.existsSync(source) || fs.existsSync(dest)) return;
  try {
    fs.symlinkSync(source, dest, 'junction');
  } catch {
    /* a gate that needs a package fails loudly on its own; the calibration reports it */
  }
}

// ------------------------------------------------------------- running gates

/** The clause lines a gate prints: `ok    <label>` and `FAIL  <label>`. */
function parseClauses(text) {
  const clauses = [];
  for (const line of text.split(/\r?\n/)) {
    const ok = /^ok\s+(.+)$/.exec(line);
    if (ok) {
      clauses.push({ label: ok[1].trim(), ok: true });
      continue;
    }
    const bad = /^FAIL(?:ED)?\s+(.+)$/.exec(line);
    if (bad) clauses.push({ label: bad[1].trim(), ok: false });
  }
  return clauses;
}

/** Runs every gate of the test set in one tree and returns its clauses. */
function runGates(tree, files) {
  const clauses = [];
  for (const file of files) {
    const res = spawnSync(process.execPath, [file], {
      cwd: tree,
      encoding: 'utf8',
      timeout: GATE_TIMEOUT_MS,
      maxBuffer: 64 * 1024 * 1024,
    });
    const text = `${res.stdout ?? ''}\n${res.stderr ?? ''}`;
    const parsed = parseClauses(text);
    for (const c of parsed) clauses.push({ file, label: c.label, ok: c.ok });
    const failed = parsed.some((c) => !c.ok);
    if (res.error) {
      clauses.push({
        file,
        label: `the gate did not finish (${res.error.code ?? res.error.message})`,
        ok: false,
        crash: true,
      });
    } else if (res.status !== 0 && !failed) {
      // The gate died without naming a clause: that is a red gate, and the
      // reason is its own first error line.
      const first = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .find((l) => l.length > 0 && !/^ok\s/.test(l) && !/^FAIL/.test(l) && !/^SUITE CHECKS/.test(l));
      clauses.push({ file, label: `the gate exited ${res.status} without naming a clause: ${first ?? '(no output)'}`, ok: false, crash: true });
    }
  }
  return clauses;
}

// ------------------------------------------------------------- the calibration

/** The pair's own measurement: base, oracle, the diff's files, the calibration. */
function measure(candidate) {
  const oracle = candidate.sha;
  const base = git(['rev-parse', `${oracle}^`]);

  const subjectFiles = diffRows(base, oracle, SUBJECT_DIR).map((r) => r.path);
  const testRows = diffRows(base, oracle, TEST_DIR);
  const overlay = diffRows(base, oracle, CRAFT_DIR).map((r) => r.path);

  // The test set is the oracle's test files. A candidate whose diff changes no
  // test file has no test set of its own: its whole test tree is the test set
  // (the design's rule for P4 and P6).
  const testFiles = testRows.length > 0 ? testRows.map((r) => r.path) : treeFiles(oracle, TEST_DIR);
  const clauseFiles = testFiles.filter((f) => f.endsWith('.test.mjs') && existsAt(oracle, f));
  // The pair's universe is the GATES, not the runner. test/run.mjs registers
  // the gates; running it drags every other suite into the universe — including
  // checks that are not about the corpus at all, such as the README's own count
  // of the suites. A clause the corpus change cannot reach (the oracle's
  // commit fixed it outside the corpus) would then sit in every candidate's
  // failure list, and the pair could never read as solved. The runner is still
  // MEASURED with the tree it ships in: the harness materialises the oracle's
  // whole test/ directory and runs the gates from it.
  const universe = clauseFiles;

  const work = path.join(TMP_ROOT, candidate.id);
  fs.rmSync(work, { recursive: true, force: true });
  const oracleTree = path.join(work, 'oracle');
  const baseTree = path.join(work, 'base');
  materialize(oracle, oracleTree);
  materialize(base, baseTree);

  // The base workspace: the base's corpus, the oracle's test tree, and the
  // oracle's mechanism where the diff changed it.
  const oracleTestTree = path.join(oracleTree, TEST_DIR);
  if (fs.existsSync(oracleTestTree)) {
    fs.rmSync(path.join(baseTree, TEST_DIR), { recursive: true, force: true });
    fs.cpSync(oracleTestTree, path.join(baseTree, TEST_DIR), { recursive: true });
  }
  for (const file of overlay) {
    const src = path.join(oracleTree, file);
    const dst = path.join(baseTree, file);
    if (!fs.existsSync(src)) continue;
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
  }
  linkNodeModules(oracleTree);
  linkNodeModules(baseTree);

  const oracleClauses = runGates(oracleTree, clauseFiles);
  const baseClauses = runGates(baseTree, clauseFiles);

  const oracleGreen = oracleClauses.length > 0 && oracleClauses.every((c) => c.ok);
  const baseRedClauses = baseClauses.filter((c) => !c.ok).map((c) => `${c.file}: ${normalize(c.label)}`);

  fs.rmSync(work, { recursive: true, force: true });

  const measuredAt = git(['show', '-s', '--format=%cs', oracle]);
  return {
    id: candidate.id,
    base,
    oracle,
    subjectFiles,
    testSet: { files: universe },
    overlay,
    calibration: { oracleGreen, baseRedClauses, measuredAt },
    status: oracleGreen && baseRedClauses.length > 0 ? 'qualified' : 'rejected',
    reason: reasonFor(oracleGreen, baseRedClauses, oracleClauses),
    oracleClauseCount: oracleClauses.length,
    clauseFiles,
  };
}

/** A path that changes between runs must not change the file's bytes. */
function normalize(text) {
  return String(text)
    .split(TMP_ROOT).join('<work>')
    .split(ROOT).join('<repo>')
    // A gate's own scratch directory carries a random suffix; the path it
    // prints is noise, so every other absolute path becomes one placeholder.
    .replace(/[A-Za-z]:[\\/][^\s'"]+/g, '<path>')
    .replace(/\s+/g, ' ')
    .trim();
}

function reasonFor(oracleGreen, baseRedClauses, oracleClauses) {
  if (!oracleGreen) {
    const failed = oracleClauses.filter((c) => !c.ok).map((c) => `${c.file}: ${normalize(c.label)}`);
    return `the oracle is not green on its own test set: ${failed.length} clause(s) fail — ${failed.slice(0, 3).join('; ')}${failed.length > 3 ? '; …' : ''}`;
  }
  if (baseRedClauses.length === 0) {
    return "the base is green on the oracle's test set: no clause of it fails at the base";
  }
  return null;
}

// ------------------------------------------------------------------- the file

function buildFile(pairs) {
  return {
    version: 1,
    subject: 'skills/swarm-engineering/** + craft/craft-map.json',
    pairs: pairs.map((p) => ({
      id: p.id,
      base: p.base,
      oracle: p.oracle,
      subjectFiles: p.subjectFiles,
      testSet: { files: p.testSet.files },
      overlay: p.overlay,
      calibration: {
        oracleGreen: p.calibration.oracleGreen,
        baseRedClauses: p.calibration.baseRedClauses,
        measuredAt: p.calibration.measuredAt,
      },
      status: p.status,
    })),
    rejected: pairs
      .filter((p) => p.status !== 'qualified')
      .map((p) => ({ id: p.id, reason: p.reason })),
  };
}

function serialize(file) {
  return `${JSON.stringify(file, null, 2)}\n`;
}

function printSummary(pairs) {
  for (const p of pairs) {
    const red = p.calibration.baseRedClauses.length;
    const verdict = p.status === 'qualified' ? 'qualified' : `rejected — ${p.reason}`;
    console.log(
      `${p.id}  oracle=${p.oracle.slice(0, 7)}  base=${p.base.slice(0, 7)}  oracleGreen=${p.calibration.oracleGreen ? 'yes' : 'no'}  baseRed=${red}  ${verdict}`,
    );
  }
}

// ---------------------------------------------------------------------- main

function main() {
  const list = candidates();
  const drift = checkDesignAgreement(list);
  if (drift) {
    console.error(`the candidate table and the design of record disagree: ${drift}`);
    process.exit(2);
  }
  const selected = ONLY ? list.filter((c) => c.id === ONLY || c.short === ONLY) : list;
  if (selected.length === 0) {
    console.error(`no candidate matches ${ONLY}`);
    process.exit(2);
  }

  const pairs = selected.map((c) => {
    const measured = measure(c);
    console.log(
      `  measured ${measured.id} (${c.short}): ${measured.subjectFiles.length} subject file(s), ${measured.testSet.files.length} gate(s), ${measured.overlay.length} overlay file(s)`,
    );
    return measured;
  });

  const file = buildFile(pairs);

  if (VERIFY) {
    const recorded = JSON.parse(fs.readFileSync(OUT_FILE, 'utf8'));
    const problems = [];
    const recordedById = new Map(recorded.pairs.map((p) => [p.id, p]));
    for (const p of pairs) {
      const r = recordedById.get(p.id);
      if (!r) {
        problems.push(`${p.id}: not in the recorded file`);
        continue;
      }
      if (r.calibration.oracleGreen !== p.calibration.oracleGreen) {
        problems.push(`${p.id}: oracleGreen recorded ${r.calibration.oracleGreen}, measured ${p.calibration.oracleGreen}`);
      }
      const recordedRed = [...r.calibration.baseRedClauses].sort();
      const measuredRed = [...p.calibration.baseRedClauses].sort();
      if (JSON.stringify(recordedRed) !== JSON.stringify(measuredRed)) {
        const only = (a, b) => a.filter((x) => !b.includes(x)).slice(0, 4);
        problems.push(
          `${p.id}: the base's failing clauses differ (recorded ${recordedRed.length}, measured ${measuredRed.length})\n` +
            `      only in the recorded file: ${JSON.stringify(only(recordedRed, measuredRed))}\n` +
            `      only in the measured run: ${JSON.stringify(only(measuredRed, recordedRed))}`,
        );
      }
      if (r.status !== p.status) problems.push(`${p.id}: status recorded ${r.status}, measured ${p.status}`);
      if (r.base !== p.base || r.oracle !== p.oracle) problems.push(`${p.id}: the commits differ from the recorded ones`);
    }
    for (const id of recordedById.keys()) {
      if (!pairs.some((p) => p.id === id)) problems.push(`${id}: in the recorded file, not measured`);
    }
    const identical = serialize(file) === fs.readFileSync(OUT_FILE, 'utf8');
    console.log(`re-generated the file from the diffs: byte-identical to the recorded file: ${identical ? 'yes' : 'no'}`);
    printSummary(pairs);
    if (problems.length > 0) {
      console.error(`the calibration does not reproduce: ${problems.length} difference(s)`);
      for (const p of problems) console.error(`  ${p}`);
      process.exit(1);
    }
    console.log(`every recorded verdict reproduces (${pairs.length} candidate(s)).`);
    return;
  }

  printSummary(pairs);
  if (DRY_RUN || ONLY) {
    console.log('nothing written (--dry-run/--only writes nothing).');
    return;
  }
  fs.writeFileSync(OUT_FILE, serialize(file), 'utf8');
  console.log(`wrote ${path.relative(ROOT, OUT_FILE)}: ${file.pairs.length} candidate(s), ${file.pairs.filter((p) => p.status === 'qualified').length} qualified, ${file.rejected.length} rejected.`);
}

main();
