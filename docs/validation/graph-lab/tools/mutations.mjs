// tools/mutations.mjs
//
// The mutation matrix of R-03.
//
// Every mutation edits a COPY of the fixture (never the frozen one) and then
// re-evaluates the checks the plan names for it. A mutation proves that its
// checks discriminate: the observation of a check has to move when the corpus
// it reads is corrupted.
//
// The three outcomes of a (mutation, check) pair:
//   discriminated          the check's verdict moved (PASS → red, red → PASS)
//                          or, for a check that is red by construction, its
//                          observed value changed
//   not-discriminated      the check cannot tell the corrupted corpus from the
//                          intact one → a failure of the bed
//   known-defect           the check cannot discriminate because the plugin
//                          cannot do what the check asks of it; registered in
//                          MATRIX_DEFECTS with a cause and a fix

import fs from 'node:fs';
import os from 'node:os';
// The write ledger. Importing it installs the patch on the shared `node:fs`
// export object, so the harness's own writes are recorded too.
import { allowPath } from './lib/write-tracker.js';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { answerAll, TOOLS_DIR } from './lib/derive.js';
import { loadBoards } from './boards.mjs';
import { writeCycleFixture } from './lib/cycle-fixture.js';
import { equal, text } from './lib/assert.js';
import { CHECKS, knownDefectFor } from './checks.mjs';

const REQUIREMENTS = '.swarm/requirements/textmetrics-lab.md';
const SECOND_REQUIREMENTS = '.swarm/requirements/second-lab.md';
const SECOND_REPORT = '.swarm/reports/second-lab-report.md';
const ACCEPTANCE_REPORT = '.swarm/reports/lab-acceptance-r5.md';
const METRICS_REPORT = '.swarm/reports/lab-metrics.md';
const REVIEW_REPORT = '.swarm/reports/lab-review-r3.md';

function read(root, relative) {
  return fs.readFileSync(path.join(root, relative), 'utf8');
}

function write(root, relative, content) {
  fs.writeFileSync(path.join(root, relative), content, 'utf8');
}

function readLines(root, relative) {
  return read(root, relative).split('\n');
}

function writeLines(root, relative, lines) {
  write(root, relative, lines.join('\n'));
}

function copyTree(from, to) {
  fs.cpSync(from, to, { recursive: true });
}

/** Drop the block that starts at the heading matching `heading` and ends at the next heading. */
function removeBlock(root, relative, heading) {
  const lines = readLines(root, relative);
  const out = [];
  let skipping = false;
  let removed = 0;
  for (const line of lines) {
    if (!skipping && heading.test(line)) {
      skipping = true;
      removed += 1;
      continue;
    }
    if (skipping && /^##\s/.test(line)) skipping = false;
    if (!skipping) out.push(line);
  }
  writeLines(root, relative, out);
  return removed;
}

/** Drop the sentence that carries the write verb, preferring the given line. */
function removeWriteVerbSentence(root, relative, preferredLine) {
  const lines = readLines(root, relative);
  const verb = /\b(wrote|written|writes|created|adds|added|edited|implemented|implements)\b/i;
  const pathLike = /[\w./-]+\.(md|py|ts|js|json|txt)\b/;
  let index = -1;
  const preferred = preferredLine - 1;
  if (preferred >= 0 && preferred < lines.length && verb.test(lines[preferred]) && pathLike.test(lines[preferred])) {
    index = preferred;
  }
  if (index === -1) {
    index = lines.findIndex((line) => verb.test(line) && pathLike.test(line));
  }
  if (index === -1) return null;
  const parts = lines[index].split(/(?<=[.!?])\s+/);
  const kept = parts.filter((part) => !verb.test(part));
  if (kept.length === parts.length) kept.pop();
  if (kept.length === 0) lines.splice(index, 1);
  else lines[index] = kept.join(' ');
  writeLines(root, relative, lines);
  return index + 1;
}

const M = (id, target, checks, note, apply) => ({ id, target, checks, note, apply });

/**
 * Add a second work item to the corpus: its own requirement set and its own
 * report.
 *
 * The frozen corpus has exactly one work item, so a mutation that needs a
 * second one (a dependency edge to point at, an id to collide with) has to
 * build it. The addition is confined to the copy the mutation edits.
 */
function addSecondWorkItem(root, { id = 'S-01' } = {}) {
  const requirementSet = [
    '# Requirement set: second lab',
    '',
    'Work item: `second-lab`',
    '',
    `## ${id} A requirement of the second work item`,
    '',
    'requirement: the second work item carries a requirement of its own.',
    'check: the graph shows the requirement and the work item it belongs to.',
    'source: .swarm/reports/second-lab-report.md',
    '',
  ].join('\n');
  const report = [
    '# Second lab report',
    '',
    'Work item: `second-lab`',
    '',
    'The second work item reports on its own requirement.',
    '',
  ].join('\n');
  fs.mkdirSync(path.join(root, '.swarm', 'requirements'), { recursive: true });
  fs.mkdirSync(path.join(root, '.swarm', 'reports'), { recursive: true });
  write(root, SECOND_REQUIREMENTS, requirementSet);
  write(root, SECOND_REPORT, report);
}

export const MUTATIONS = [
  M('M-01', 'fixture', ['G-01', 'G-06', 'G-07', 'G-08', 'G-09', 'G-18'],
    'delete the "## R-07" block from the requirement file',
    (root) => removeBlock(root, REQUIREMENTS, /^##\s+R-07\b/)),
  M('M-02', 'fixture', ['G-03', 'G-20', 'G-21', 'G-24'],
    'rename lab-review-r3.md to lab-review-r3.txt',
    (root) => {
      fs.renameSync(path.join(root, REVIEW_REPORT), path.join(root, REVIEW_REPORT.replace(/\.md$/, '.txt')));
      return true;
    }),
  M('M-03', 'fixture', ['G-20', 'G-21', 'G-22', 'G-24'],
    'delete the follow-up heading that the expansion op discovers as work',
    (root) => {
      const lines = readLines(root, ACCEPTANCE_REPORT);
      let index = lines.findIndex((line) => /##\s+Lead's follow-up/.test(line));
      if (index === -1) index = 519;
      if (index < 0 || index >= lines.length) return false;
      lines.splice(index, 1);
      writeLines(root, ACCEPTANCE_REPORT, lines);
      return true;
    }),
  M('M-04', 'fixture', ['G-12', 'G-13', 'G-24'],
    'delete the write-verb sentence that makes a report claim a file',
    (root) => removeWriteVerbSentence(root, ACCEPTANCE_REPORT, 88)),
  M('M-05', 'fixture', ['G-10', 'G-20'],
    'delete the task-70 references that make a historical task a ghost task',
    (root) => {
      const lines = readLines(root, METRICS_REPORT);
      const kept = lines.filter((line) => !/\btask-70\b/.test(line));
      if (kept.length === lines.length) return false;
      writeLines(root, METRICS_REPORT, kept);
      return true;
    }),
  M('M-06', 'fixture', ['G-14', 'G-15', 'G-16'],
    "point one requirement's source: at a report of a second work item",
    (root) => {
      addSecondWorkItem(root, { id: 'S-01' });
      const lines = readLines(root, REQUIREMENTS);
      const index = lines.findIndex((line) => /^\s*source\s*[:：]/i.test(line));
      if (index === -1) return false;
      lines[index] = 'source: .swarm/reports/second-lab-report.md';
      writeLines(root, REQUIREMENTS, lines);
      return true;
    }),
  M('M-07', 'fixture', ['G-05'],
    'strip the id token from one requirement block heading, so that block falls back to a derived id',
    (root) => {
      const lines = readLines(root, REQUIREMENTS);
      const index = lines.findIndex((line) => /^##\s+R-\d+/.test(line));
      if (index === -1) return false;
      lines[index] = lines[index].replace(/^##\s+R-\d+\s*/, '## ');
      writeLines(root, REQUIREMENTS, lines);
      return true;
    }),
  M('M-08', 'fixture', ['G-11'],
    'give two requirement blocks in two work items the same id',
    (root) => {
      const lines = readLines(root, REQUIREMENTS);
      const headings = [];
      lines.forEach((line, index) => { if (/^##\s+R-\d+/.test(line)) headings.push(index); });
      if (headings.length < 1) return false;
      const first = lines[headings[0]].match(/^##\s+(R-\d+)/)[1];
      addSecondWorkItem(root, { id: first });
      return true;
    }),
  M('M-09', 'fixture', ['G-12', 'G-24'],
    'delete README.md from the fixture root',
    (root) => {
      fs.rmSync(path.join(root, 'README.md'));
      return true;
    }),
  M('M-10', 'board', ['B-03', 'B-04', 'B-05', 'B-06'],
    'answer the board questions with the empty board instead of the populated one',
    () => true),
  M('M-11', 'cycle', ['S-01', 'S-02', 'S-04'],
    'break both source: pointers of the cyclic fixture, so the cycle cannot be detected',
    (root) => {
      const relatives = ['.swarm/requirements/alpha.md', '.swarm/requirements/beta.md'];
      let applied = false;
      for (const relative of relatives) {
        const lines = readLines(root, relative);
        const index = lines.findIndex((line) => /^\s*source\s*[:：]/i.test(line));
        if (index === -1) continue;
        lines.splice(index, 1);
        writeLines(root, relative, lines);
        applied = true;
      }
      return applied;
    }),
  M('M-12', 'bed', ['H-01'],
    'make the bed write a non-deterministic byte into its own output',
    () => true),
  M('M-13', 'bed', ['H-02', 'H-03'],
    'make the bed write one byte into the fixture',
    () => true),
  M('M-14', 'bed', ['H-03'],
    'make the bed write one byte outside its own temporary root',
    () => true),
  M('M-15', 'conventions', ['F-01'],
    'break the covers mention of the conventions board, so no requirement id is covered',
    (root) => {
      const relative = 'board-populated.json';
      const file = path.join(root, relative);
      const board = JSON.parse(fs.readFileSync(file, 'utf8'));
      const task = board.tasks.find((entry) => entry.id === 'task-201');
      if (!task) return false;
      task.text = 'this task covers nothing';
      fs.writeFileSync(file, JSON.stringify(board, null, 2) + '\n');
      return true;
    }),
  M('M-16', 'conventions', ['F-02'],
    'remove one dependency edge of the conventions board, so the chain is one task shorter',
    (root) => {
      const relative = 'board-populated.json';
      const file = path.join(root, relative);
      const board = JSON.parse(fs.readFileSync(file, 'utf8'));
      const task = board.tasks.find((entry) => entry.id === 'task-203');
      if (!task) return false;
      task.blockedBy = [];
      fs.writeFileSync(file, JSON.stringify(board, null, 2) + '\n');
      return true;
    }),
  M('M-17', 'conventions', ['F-03'],
    'remove the discovers token of the conventions board, so the discovery stays unpromoted',
    (root) => {
      const relative = 'board-populated.json';
      const file = path.join(root, relative);
      const board = JSON.parse(fs.readFileSync(file, 'utf8'));
      const task = board.tasks.find((entry) => entry.id === 'task-202');
      if (!task) return false;
      task.text = 'covers: .swarm/requirements/conventions-lab.md RC-03';
      fs.writeFileSync(file, JSON.stringify(board, null, 2) + '\n');
      return true;
    }),
];

// Matrix-level known defects: a (mutation, check) pair that cannot discriminate
// because the plugin cannot do what the check asks of it.
export const MATRIX_DEFECTS = [
  {
    kd: 'KD-07',
    mutation: 'M-04',
    check: 'G-13',
    cause: 'the five fields G-13 asserts (scopeIntersectionCount, twoLaneFileClaimCount, multiWriterFileCount, multiWriterFiles, undeclaredScopeWrites) are all zero or empty with and without the write-verb sentence, because the corpus has no board and no two-lane claim',
    fix: 'G-13 has to assert a field that depends on the written file (conflicts.denominator.filesWrittenByAnyReport is the one G-12 asserts), or M-04 has to name a check whose observation the write verb moves.',
  },
];

// Retired matrix-level defects: a (mutation, check) pair that once could not
// discriminate and now does. The entry stays, so a reader can see the pair was
// repaired rather than forgotten — and can check the repair against the numbers
// it moved.
export const MATRIX_DEFECTS_RETIRED = [
  {
    kd: 'KD-09',
    mutation: 'M-07',
    check: 'G-05',
    retiredOn: '2026-12-06',
    cause: 'the cause registered when the defect was opened is false: id: IS part of the requirement format now and the reader honours it (the conventions corpus F-01 reads four written id: lines; the frozen corpus carries its 14 ids in the headings, and the reader counts those too). M-07 did insert an id: line, but its value repeated the id the block already carried from its heading, so no id value changed and writtenIds/derivedIds stayed 14/0 — the mutation was a no-op for the observation, not a parser gap.',
    repair: 'M-07 now strips the id token from one block heading, so that block falls back to a derived positional id: writtenIds 14 → 13 and derivedIds 0 → 1. The pair discriminates.',
  },
  {
    kd: 'KD-10',
    mutation: 'M-11',
    check: 'S-01,S-04',
    retiredOn: '2026-12-06',
    cause: 'the plugin hard-codes cycleDetected=false and the note (tools/task-graph/ops.mjs:622-623), so breaking the cycle did not move either observation.',
    repair: 'the answers lane computed the cycle from the edge set and derived the note from the computed cycle; M-11 breaks both source: pointers of the cyclic fixture, so the cycle cannot exist and both observations move.',
  },
];

function matrixDefectFor(mutationId, checkId) {
  return MATRIX_DEFECTS.filter((entry) => entry.mutation === mutationId && entry.check.split(',').indexOf(checkId) !== -1)[0] || null;
}

function checkById(id) {
  return CHECKS.filter((check) => check.id === id)[0];
}

/** Build the world the checks read: the five ops per board state, the cycle, and layer D. */
function buildWorld(fixtureRoot, boards, cycleRoot, layerD) {
  const world = {
    noBoard: answerAll(fixtureRoot, null),
    empty: answerAll(fixtureRoot, boards.empty.board),
    populated: answerAll(fixtureRoot, boards.populated.board),
    cycle: answerAll(cycleRoot, null),
  };
  world.populated.boardFileName = boards.populated.fileName;
  world.determinism = layerD.determinism;
  world.fixtures = layerD.fixtures;
  world.suite = layerD.suite;
  return world;
}

/** The status of a check in a world, without printing anything. */
function statusOf(check, world) {
  const observed = check.observe(world);
  const passed = equal(check.expected, observed);
  if (passed) return { status: 'PASS', observed, registered: false };
  const registered = knownDefectFor(check.id) !== null;
  return { status: registered ? 'KNOWN-DEFECT' : 'UNEXPECTED-FAIL', observed, registered };
}

export { buildWorld, statusOf };

/**
 * Run every mutation and report, for each (mutation, check) pair, whether the
 * check discriminates the corruption.
 */
export function runMutations(ctx) {
  const { baseWorld, baseStatus, fixtureRoot, cycleRoot, conventionsRoot, runPath, tempRoot } = ctx;
  const results = [];

  for (const mutation of MUTATIONS) {
    const entries = [];
    let applied = true;

    if (mutation.target === 'bed') {
      // A negative control on the bed itself: the bed is run as a child process
      // against a copy of the fixture, with the injection the mutation names.
      const copy = path.join(tempRoot, `mut-${mutation.id}-fixture`);
      fs.rmSync(copy, { recursive: true, force: true });
      copyTree(fixtureRoot, copy);
      const json = path.join(tempRoot, `mut-${mutation.id}.json`);
      const injection = mutation.id === 'M-12' ? 'nondeterminism'
        : (mutation.id === 'M-14' ? 'write-outside' : 'write-fixture');
      // M-14 needs a directory OUTSIDE the child's own temporary root: the
      // child's root is created by the child, so the scratch directory is a
      // sibling of it in the system temp directory, named after this process.
      // The harness owns that directory — it creates it and removes it — so
      // the harness's own write ledger must not count its lifecycle, hence
      // the explicit allowance below. The child receives no such allowance:
      // the one byte it writes there is outside its own root, which is
      // exactly what the mutation injects.
      const outsideDir = mutation.id === 'M-14'
        ? path.join(os.tmpdir(), `graph-lab-outside-${process.pid}`)
        : null;
      if (outsideDir) {
        allowPath(outsideDir);
        fs.rmSync(outsideDir, { recursive: true, force: true });
        fs.mkdirSync(outsideDir, { recursive: true });
      }
      const env = {
        ...process.env,
        GRAPH_LAB_FIXTURE: copy,
        GRAPH_LAB_INJECT: injection,
        GRAPH_LAB_NESTED: '1',
      };
      if (outsideDir) env.GRAPH_LAB_OUTSIDE_DIR = outsideDir;
      try {
        spawnSync(process.execPath, [runPath, '--layer=D', `--json=${json}`], {
          env,
          encoding: 'utf8',
        });
      } finally {
        if (outsideDir) fs.rmSync(outsideDir, { recursive: true, force: true });
      }
      let child = {};
      try {
        child = JSON.parse(fs.readFileSync(json, 'utf8'));
      } catch (error) {
        child = { error: String(error && error.message) };
      }
      for (const checkId of mutation.checks) {
        const base = baseStatus[checkId];
        const mutated = child[checkId] ? child[checkId].status : 'MISSING';
        const discriminated = base.status === 'PASS'
          ? mutated !== 'PASS'
          : mutated === 'PASS' || !equal(base.observed, child[checkId] ? child[checkId].observed : undefined);
        entries.push({
          check: checkId,
          baseStatus: base.status,
          mutatedStatus: mutated,
          discriminated,
          detail: discriminated
            ? `the check moved: ${base.status} → ${mutated}`
            : 'the check cannot tell the corrupted run from the intact one',
        });
      }
    } else {
      let mutatedWorld = baseWorld;
      if (mutation.target === 'fixture') {
        const copy = path.join(tempRoot, `mut-${mutation.id}-fixture`);
        fs.rmSync(copy, { recursive: true, force: true });
        copyTree(fixtureRoot, copy);
        const appliedResult = mutation.apply(copy);
        applied = appliedResult !== false;
        const boards = loadBoards(copy);
        mutatedWorld = {
          ...baseWorld,
          noBoard: answerAll(copy, null),
          empty: answerAll(copy, boards.empty.board),
          populated: answerAll(copy, boards.populated.board),
        };
        mutatedWorld.populated.boardFileName = boards.populated.fileName;
      } else if (mutation.target === 'board') {
        const boards = loadBoards(fixtureRoot);
        mutatedWorld = {
          ...baseWorld,
          populated: answerAll(fixtureRoot, boards.empty.board),
        };
        mutatedWorld.populated.boardFileName = boards.empty.fileName;
      } else if (mutation.target === 'cycle') {
        const copy = path.join(tempRoot, `mut-${mutation.id}-cycle`);
        fs.rmSync(copy, { recursive: true, force: true });
        writeCycleFixture(copy, fs, path);
        const appliedResult = mutation.apply(copy);
        applied = appliedResult !== false;
        mutatedWorld = { ...baseWorld, cycle: answerAll(copy, null) };
      } else if (mutation.target === 'conventions') {
        const copy = path.join(tempRoot, `mut-${mutation.id}-conventions`);
        fs.rmSync(copy, { recursive: true, force: true });
        copyTree(conventionsRoot, copy);
        const appliedResult = mutation.apply(copy);
        applied = appliedResult !== false;
        const boardFile = path.join(copy, 'board-populated.json');
        const board = JSON.parse(fs.readFileSync(boardFile, 'utf8'));
        mutatedWorld = { ...baseWorld, conventions: answerAll(copy, board) };
      }
      for (const checkId of mutation.checks) {
        const check = checkById(checkId);
        const base = baseStatus[checkId];
        const mutated = statusOf(check, mutatedWorld);
        let discriminated;
        let detail;
        if (base.status === 'PASS' && mutated.status !== 'PASS') {
          discriminated = true;
          detail = `the check moved: PASS → ${mutated.status}`;
        } else if (base.status !== 'PASS' && mutated.status === 'PASS') {
          discriminated = true;
          detail = `the check moved: ${base.status} → PASS`;
        } else if (!equal(base.observed, mutated.observed)) {
          discriminated = true;
          detail = `the observation changed while the check stayed ${mutated.status}`;
        } else {
          discriminated = false;
          detail = 'the observation did not change: the check cannot tell the corrupted corpus from the intact one';
        }
        entries.push({
          check: checkId,
          baseStatus: base.status,
          mutatedStatus: mutated.status,
          discriminated,
          detail,
        });
      }
    }

    const defects = entries
      .filter((entry) => !entry.discriminated)
      .map((entry) => matrixDefectFor(mutation.id, entry.check))
      .filter(Boolean);
    results.push({
      id: mutation.id,
      note: mutation.note,
      applied,
      entries,
      knownDefect: defects.length > 0,
      defect: defects[0] || null,
    });
  }
  return results;
}
