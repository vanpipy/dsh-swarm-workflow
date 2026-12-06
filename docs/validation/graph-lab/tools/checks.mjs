// tools/checks.mjs
//
// Every check of the bed.
//
// A check carries:
//   id        the check id of test-plan.md §3–§6
//   layer     A (corpus) | B (board states) | C (cyclic fixture) | D (hermeticity)
//   finding   the review finding the check maps to ('-' when it maps to none)
//   what      one line: what the check asserts
//   expected  the CONTRACT-CORRECT value
//   observe   reads the observed value out of the evaluated world
//
// The expected value is the contract-correct value, never the value the plugin
// happens to produce today. When the observed value differs, the difference is
// a finding: it is reported as a known defect when the check is registered in
// KNOWN_DEFECTS, and as an unexpected failure otherwise.

import { pick, values, sorted } from './lib/assert.js';
import { OP_NAMES } from './lib/derive.js';

export const REQUIREMENT_SETS = {
  A: ['graph-lab/R-02', 'graph-lab/R-05'],
  B: ['graph-lab/R-04', 'graph-lab/R-02'],
  C: ['graph-lab/R-07', 'graph-lab/R-02'],
  D: ['graph-lab/R-09', 'graph-lab/R-02'],
};

// Requirement ids per check. The layer default applies unless a check names
// its own set: B-07 is the board-provenance requirement, the H-04/H-05 pair is
// the hermetic-suite requirement, and H-02 is where the frozen copy is compared
// with its manifest.
export const CHECK_REQUIREMENTS = {
  'B-07': ['graph-lab/R-06', 'graph-lab/R-04'],
  'H-01': ['graph-lab/R-09'],
  'H-02': ['graph-lab/R-09', 'graph-lab/R-01'],
  'H-03': ['graph-lab/R-09'],
  'H-04': ['graph-lab/R-08'],
  'H-05': ['graph-lab/R-08'],
};

export const LAYER_NAMES = {
  A: 'layer A — the frozen corpus with no board',
  B: 'layer B — the three board states',
  C: 'layer C — the synthetic cyclic fixture',
  D: 'layer D — determinism and hermeticity',
  E: 'layer E — the mutation matrix',
};

const REQUIREMENT_IDS = ['R-01', 'R-02', 'R-03', 'R-04', 'R-05', 'R-06', 'R-07', 'R-08', 'R-09', 'R-10', 'R-11', 'R-12', 'R-13', 'R-14'];
const CORPUS_IDS = REQUIREMENT_IDS;

// The documented envelope keys of an answer.
const ENVELOPE_KEYS = [
  'op', 'degraded', 'degradedReason', 'degradationChecks', 'vocabulary',
  'inputs', 'denominator', 'result', 'resultKeys',
];

// The documented result keys per op (plan §3, G-25).
const RESULT_KEYS = {
  coverage: [
    'denominator', 'metric', 'idOrigins', 'perWorkItem', 'coverageCounts', 'uncovered',
    'uncoveredByTaskAndReport', 'idCollisions', 'ambiguousIdCount', 'ambiguousIdOccurrences',
    'coveredByTask', 'orphanTasks', 'ghostTasks',
  ],
  conflicts: [
    'denominator', 'scopeIntersections', 'scopeIntersectionCount', 'intraTaskPrefixScopes',
    'undeclaredScopeWrites', 'twoLaneFileClaims', 'twoLaneFileClaimCount', 'multiWriterFiles',
    'multiWriterFileCount', 'declaredScopes',
  ],
  critical_path: [
    'source', 'sourceReason', 'denominator', 'boardChainLength', 'longestChain', 'gatingItem',
    'allDependencyEdges', 'cycleDetected', 'note',
  ],
  frontier: [
    'denominator', 'readyTasks', 'blockedTasks', 'completedTasks', 'requirementsWithNoTask',
    'requirementsWithATask', 'readyMeaning', 'note',
  ],
  expansion: [
    'denominator', 'promotionSignal', 'unpromotedDiscoveredWork', 'promotedDiscoveredWork',
    'discoveryShape', 'ghostTasks', 'reportsWithoutWorkItem',
  ],
};

const ALL_FIVE = OP_NAMES;

function opMap(fn) {
  const out = {};
  for (const op of ALL_FIVE) out[op] = fn(op);
  return out;
}

/** The `board available` entry of an answer's degradation checks. */
function boardCheck(envelope) {
  const checks = Array.isArray(envelope.degradationChecks) ? envelope.degradationChecks : [];
  const found = checks.filter((c) => c.check === 'board available');
  if (found.length === 0) return { check: 'board available', ok: null };
  return { check: found[0].check, ok: found[0].ok };
}

/** The census the answer carries about its own graph. */
function census(envelope) {
  const graph = envelope.inputs && envelope.inputs.graph ? envelope.inputs.graph : {};
  return pick(graph, ['nodes', 'edges', 'nodesByType', 'edgesByType']);
}

/** The node ids an answer names when it talks about the cycle. */
function namedCycleMembers(result) {
  const named = new Set();
  const chain = result.longestChain || {};
  for (const id of chain.path || []) named.add(id);
  for (const edge of chain.edges || []) {
    if (edge && edge.from) named.add(edge.from);
    if (edge && edge.to) named.add(edge.to);
  }
  const cycle = result.cycle || result.cycles || null;
  if (Array.isArray(cycle)) {
    for (const entry of cycle) named.add(typeof entry === 'string' ? entry : entry && entry.node);
  } else if (cycle && typeof cycle === 'object') {
    for (const entry of cycle.members || []) named.add(typeof entry === 'string' ? entry : entry && entry.node);
  }
  return [...named].filter((id) => typeof id === 'string');
}

const G = (id, finding, what, expected, observe) => ({
  id, layer: 'A', kind: 'corpus', finding, what, expected, observe,
});
const B = (id, finding, what, expected, observe) => ({
  id, layer: 'B', kind: 'board', finding, what, expected, observe,
});
const S = (id, finding, what, expected, observe) => ({
  id, layer: 'C', kind: 'cycle', finding, what, expected, observe,
});
const H = (id, finding, what, expected, observe) => ({
  id, layer: 'D', kind: 'hermetic', finding, what, expected, observe,
});

const corpusChecks = [
  G('G-01', 'F1', 'coverage.denominator.requirementBlocks = 14', 14,
    (w) => w.noBoard.answers.coverage.result.denominator.requirementBlocks),
  G('G-02', 'F1', 'coverage.denominator.requirementSets = 1', 1,
    (w) => w.noBoard.answers.coverage.result.denominator.requirementSets),
  G('G-03', 'F1', 'coverage.denominator.laneReports = 3', 3,
    (w) => w.noBoard.answers.coverage.result.denominator.laneReports),
  G('G-04', 'F1', 'coverage.denominator.boardTasks = 0 without a board', 0,
    (w) => w.noBoard.answers.coverage.result.denominator.boardTasks),
  G('G-05', 'F1', 'coverage.denominator.writtenIds = 14 and derivedIds = 0', { writtenIds: 14, derivedIds: 0 },
    (w) => pick(w.noBoard.answers.coverage.result.denominator, ['writtenIds', 'derivedIds'])),
  G('G-06', 'F1', 'coverage.coverageCounts = 0 covered / 14 uncovered / 14 uncovered-and-reported / 0 evidenced-only, over a denominator of 14',
    { coveredByTask: 0, uncoveredByTask: 14, uncoveredByTaskAndReport: 14, uncoveredByTaskButEvidencedByReport: 0, denominator: 14 },
    (w) => pick(w.noBoard.answers.coverage.result.coverageCounts, ['coveredByTask', 'uncoveredByTask', 'uncoveredByTaskAndReport', 'uncoveredByTaskButEvidencedByReport', 'denominator'])),
  G('G-07', 'F1', 'coverage.uncovered[].id = R-01 … R-14, in that order', CORPUS_IDS,
    (w) => values(w.noBoard.answers.coverage.result.uncovered, 'id')),
  G('G-08', 'F1', 'coverage.uncovered[].line = 31, 53, 82, 92, 120, 129, 141, 167, 176, 182, 191, 207, 225, 233',
    [31, 53, 82, 92, 120, 129, 141, 167, 176, 182, 191, 207, 225, 233],
    (w) => values(w.noBoard.answers.coverage.result.uncovered, 'line')),
  G('G-09', 'F1', 'coverage.perWorkItem["wi:textmetrics-lab"] carries 14 requirements, 0 covered, 14 uncovered, coverage "0/14" and the 14 uncovered ids',
    {
      requirementFile: '.swarm/requirements/textmetrics-lab.md',
      requirements: 14,
      covered: 0,
      uncovered: 14,
      coverage: '0/14',
      uncoveredIds: CORPUS_IDS,
    },
    (w) => {
      const item = (w.noBoard.answers.coverage.result.perWorkItem || []).filter((i) => i.workItem === 'wi:textmetrics-lab')[0];
      if (!item) return { workItem: 'wi:textmetrics-lab', found: false };
      return {
        ...pick(item, ['requirementFile', 'requirements', 'covered', 'uncovered', 'coverage']),
        uncoveredIds: item.uncoveredIds,
      };
    }),
  G('G-10', 'F1', 'coverage.ghostTasks carries 8 distinct task ids, task-70 … task-77',
    { count: 8, taskIds: ['task-70', 'task-71', 'task-72', 'task-73', 'task-74', 'task-75', 'task-76', 'task-77'] },
    (w) => {
      const ghosts = w.noBoard.answers.coverage.result.ghostTasks || {};
      return { count: ghosts.count, taskIds: sorted(values(ghosts.tasks || [], 'task')) };
    }),
  G('G-11', 'F1', 'coverage.idCollisions = [] and coverage.ambiguousIdCount = 0',
    { idCollisions: [], ambiguousIdCount: 0 },
    (w) => pick(w.noBoard.answers.coverage.result, ['idCollisions', 'ambiguousIdCount'])),
  G('G-12', 'F1', 'conflicts.denominator = 0 board tasks, 0 declared scopes, 0 owned files, 1 file written by a report',
    { boardTasks: 0, declaredWriteScopes: 0, filesWithOwnershipClaims: 0, filesWrittenByAnyReport: 1 },
    (w) => pick(w.noBoard.answers.conflicts.result.denominator, ['boardTasks', 'declaredWriteScopes', 'filesWithOwnershipClaims', 'filesWrittenByAnyReport'])),
  G('G-13', 'F1', 'conflicts reports no scope intersection, no two-lane file claim, no multi-writer file and no undeclared scope write',
    { scopeIntersectionCount: 0, twoLaneFileClaimCount: 0, multiWriterFileCount: 0, multiWriterFiles: [], undeclaredScopeWrites: [] },
    (w) => pick(w.noBoard.answers.conflicts.result, ['scopeIntersectionCount', 'twoLaneFileClaimCount', 'multiWriterFileCount', 'multiWriterFiles', 'undeclaredScopeWrites'])),
  G('G-14', 'F1', 'critical_path.denominator = 0 board tasks, 0 board dependency edges and 0 requirement-file dependency edges',
    { boardTasks: 0, boardTasksWithBlockers: 0, boardDependencyEdges: 0, requirementFileDependencyEdges: 0 },
    (w) => pick(w.noBoard.answers.critical_path.result.denominator, ['boardTasks', 'boardTasksWithBlockers', 'boardDependencyEdges', 'requirementFileDependencyEdges'])),
  G('G-15', 'F1', 'critical_path.longestChain is the empty chain',
    { length: 0, lengthInNodes: 0, lengthInEdges: 0, path: [], edges: [] },
    (w) => pick(w.noBoard.answers.critical_path.result.longestChain, ['length', 'lengthInNodes', 'lengthInEdges', 'path', 'edges'])),
  G('G-16', 'F1', 'critical_path.gatingItem = null and allDependencyEdges = []',
    { gatingItem: null, allDependencyEdges: [] },
    (w) => pick(w.noBoard.answers.critical_path.result, ['gatingItem', 'allDependencyEdges'])),
  G('G-17', 'F1', 'critical_path.source = "requirement-file dependency edges"', 'requirement-file dependency edges',
    (w) => w.noBoard.answers.critical_path.result.source),
  G('G-18', 'F1', 'frontier.denominator = 0 board tasks, 0 completed, 0 ready, 0 blocked, 14 requirement blocks, 14 requirements with no task',
    { boardTasks: 0, completedTasks: 0, readyTasks: 0, blockedTasks: 0, requirementBlocks: 14, requirementsWithNoTask: 14 },
    (w) => pick(w.noBoard.answers.frontier.result.denominator, ['boardTasks', 'completedTasks', 'readyTasks', 'blockedTasks', 'requirementBlocks', 'requirementsWithNoTask'])),
  G('G-19', 'F1', 'frontier reports no ready task, no blocked task, no completed task and no requirement with a task',
    { readyTasks: [], blockedTasks: [], completedTasks: [], requirementsWithATask: [] },
    (w) => pick(w.noBoard.answers.frontier.result, ['readyTasks', 'blockedTasks', 'completedTasks', 'requirementsWithATask'])),
  G('G-20', 'F1', 'expansion.denominator = 2 discovered work nodes, 2 unpromoted, 0 promoted, 0 live board tasks, 8 ghost task ids, 3 lane reports',
    { discoveredWorkNodes: 2, unpromoted: 2, promoted: 0, liveBoardTasks: 0, ghostTaskIds: 8, laneReports: 3 },
    (w) => pick(w.noBoard.answers.expansion.result.denominator, ['discoveredWorkNodes', 'unpromoted', 'promoted', 'liveBoardTasks', 'ghostTaskIds', 'laneReports'])),
  G('G-21', 'F1', 'expansion.discoveryShape.counts = 1 discovery, 1 heading, 0 bare marker',
    { discovery: 1, heading: 1, 'bare-marker': 0 },
    (w) => w.noBoard.answers.expansion.result.discoveryShape.counts),
  G('G-22', 'F1', 'expansion.unpromotedDiscoveredWork names discovered:lab-acceptance-r5.md:520 and discovered:lab-review-r3.md:148',
    ['discovered:lab-acceptance-r5.md:520', 'discovered:lab-review-r3.md:148'],
    (w) => values(w.noBoard.answers.expansion.result.unpromotedDiscoveredWork, 'node')),
  G('G-23', 'F1', 'without a board all five ops are degraded and the degradation checks report "board available" as not ok',
    {
      degraded: opMap(() => true),
      boardAvailableOk: opMap(() => false),
    },
    (w) => ({
      degraded: opMap((op) => w.noBoard.answers[op].degraded),
      boardAvailableOk: opMap((op) => boardCheck(w.noBoard.answers[op]).ok),
    })),
  G('G-24', 'F1', 'the census of the corpus: 30 nodes (1 work item, 14 requirements, 3 reports, 8 historical tasks, 1 file, 2 discovered work, 1 decision) and 76 edges (17 contains, 42 covers, 11 produced_by, 1 writes, 2 discovers, 2 references, 1 informs)',
    {
      nodes: 30,
      edges: 76,
      nodesByType: { work_item: 1, requirement: 14, report: 3, historical_task: 8, file: 1, discovered_work: 2, decision: 1 },
      edgesByType: { contains: 17, covers: 42, produced_by: 11, writes: 1, discovers: 2, references: 2, informs: 1 },
    },
    (w) => census(w.noBoard.answers.coverage)),
  G('G-25', '-', 'every answer carries the nine envelope keys and the documented result keys for its op',
    {
      envelopeKeys: sorted(ENVELOPE_KEYS),
      resultKeys: Object.fromEntries(ALL_FIVE.map((op) => [op, sorted(RESULT_KEYS[op])])),
    },
    (w) => ({
      envelopeKeys: sorted(Object.keys(w.noBoard.answers.coverage)),
      resultKeys: Object.fromEntries(ALL_FIVE.map((op) => [op, sorted(w.noBoard.answers[op].resultKeys || [])])),
    })),
];

const boardChecks = [
  B('B-01', '-', 'a board that is present but empty is not degraded on any of the five ops, and "board available" is reported as ok',
    {
      degraded: opMap(() => false),
      boardAvailableOk: opMap(() => true),
    },
    (w) => ({
      degraded: opMap((op) => w.empty.answers[op].degraded),
      boardAvailableOk: opMap((op) => boardCheck(w.empty.answers[op]).ok),
    })),
  B('B-02', '-', 'the empty-board answer carries a present board with zero tasks, the no-board answer carries no board at all',
    { emptyBoardPresent: true, emptyBoardTasks: 0, noBoardAbsent: true, emptyCoverageBoardTasks: 0, emptyFrontierBoardTasks: 0 },
    (w) => {
      const empty = w.empty.answers.coverage.inputs.board;
      const none = w.noBoard.answers.coverage.inputs.board;
      return {
        emptyBoardPresent: empty !== null && empty !== undefined,
        emptyBoardTasks: empty === null || empty === undefined ? null : empty.tasks,
        noBoardAbsent: none === null || none === undefined,
        emptyCoverageBoardTasks: w.empty.answers.coverage.result.denominator.boardTasks,
        emptyFrontierBoardTasks: w.empty.answers.frontier.result.denominator.boardTasks,
      };
    }),
  B('B-03', '-', 'the populated board carries 4 tasks and covers 4 of the 14 requirements',
    { boardTasks: 4, coveredByTask: 4, uncoveredByTask: 10, denominator: 14 },
    (w) => ({
      boardTasks: w.populated.answers.coverage.result.denominator.boardTasks,
      ...pick(w.populated.answers.coverage.result.coverageCounts, ['coveredByTask', 'uncoveredByTask', 'denominator']),
    })),
  B('B-04', '-', 'the populated board is ready with task-102 and task-104, blocked with task-103 and completed with task-101',
    { readyTasks: ['task-102', 'task-104'], blockedTasks: ['task-103'], completedTasks: ['task-101'] },
    (w) => ({
      readyTasks: sorted(values(w.populated.answers.frontier.result.readyTasks, 'task')),
      blockedTasks: sorted(values(w.populated.answers.frontier.result.blockedTasks, 'task')),
      completedTasks: sorted(values(w.populated.answers.frontier.result.completedTasks, 'task')),
    })),
  B('B-05', '-', 'the longest board chain carries all three nodes of the chain (task-103, task-102, task-101) and its two edges',
    {
      length: 3,
      lengthInNodes: 3,
      lengthInEdges: 2,
      path: ['task:task-103', 'task:task-102', 'task:task-101'],
      edgesCount: 2,
    },
    (w) => {
      const chain = w.populated.answers.critical_path.result.longestChain || {};
      return {
        ...pick(chain, ['length', 'lengthInNodes', 'lengthInEdges', 'path']),
        edgesCount: (chain.edges || []).length,
      };
    }),
  B('B-06', '-', 'the populated board declares 2 distinct write scopes and the three tasks that share "src/" intersect',
    {
      declaredWriteScopes: 2,
      declaredScopes: ['src/', 'docs/'],
      scopeIntersectionCount: 3,
      intersections: [
        { tasks: ['task-101', 'task-102'], sharedScopes: ['src/'] },
        { tasks: ['task-101', 'task-103'], sharedScopes: ['src/'] },
        { tasks: ['task-102', 'task-103'], sharedScopes: ['src/'] },
      ],
    },
    (w) => ({
      declaredWriteScopes: w.populated.answers.conflicts.result.denominator.declaredWriteScopes,
      declaredScopes: w.populated.answers.conflicts.result.declaredScopes,
      scopeIntersectionCount: w.populated.answers.conflicts.result.scopeIntersectionCount,
      intersections: (w.populated.answers.conflicts.result.scopeIntersections || []).map((entry) => ({
        tasks: entry.tasks,
        sharedScopes: entry.sharedScopes,
      })),
    })),
  B('B-07', 'F2', 'the populated-board answer names the board file it was computed against and does not call a file-backed board a live board',
    { boardPathDisclosed: true, claimsLiveBoard: false },
    (w) => {
      const board = w.populated.answers.coverage.inputs.board || {};
      const source = typeof board.source === 'string' ? board.source : '';
      const pathField = typeof board.path === 'string' ? board.path : '';
      const disclosed = pathField.length > 0
        || (w.populated.boardFileName.length > 0 && source.indexOf(w.populated.boardFileName) !== -1);
      return {
        boardPathDisclosed: disclosed,
        claimsLiveBoard: /live board/i.test(String(w.populated.answers.critical_path.result.sourceReason || '')),
      };
    }),
];

const cycleChecks = [
  S('S-01', 'F4', 'the cyclic fixture reports cycleDetected = true', true,
    (w) => w.cycle.answers.critical_path.result.cycleDetected),
  S('S-02', 'F4', 'the answer names both members of the cycle (wi:alpha and wi:beta) instead of truncating the walk',
    ['wi:alpha', 'wi:beta'],
    (w) => sorted(namedCycleMembers(w.cycle.answers.critical_path.result))),
  S('S-03', 'F4', "the gating item's downstream list does not contain the gating item itself", false,
    (w) => {
      const gating = w.cycle.answers.critical_path.result.gatingItem;
      if (!gating) return false;
      return sorted(gating.downstream || []).indexOf(gating.node) !== -1;
    }),
  S('S-04', 'F4', "the note does not claim that the corpus has no cycle", false,
    (w) => /this corpus has none/i.test(String(w.cycle.answers.critical_path.result.note || ''))),
  S('S-05', '-', 'on the cyclic fixture both requirements are evidenced by a report but covered by no task',
    { uncoveredByTaskAndReport: 0, uncoveredByTaskButEvidencedByReport: 2 },
    (w) => pick(w.cycle.answers.coverage.result.coverageCounts, ['uncoveredByTaskAndReport', 'uncoveredByTaskButEvidencedByReport'])),
  S('S-06', '-', 'the cyclic fixture carries 6 nodes (2 work items, 2 requirements, 2 reports) and 8 edges (4 contains, 2 evidenced_by, 2 depends_on)',
    {
      nodes: 6,
      edges: 8,
      nodesByType: { work_item: 2, requirement: 2, report: 2 },
      edgesByType: { contains: 4, evidenced_by: 2, depends_on: 2 },
    },
    (w) => census(w.cycle.answers.coverage)),
];

const hermeticChecks = [
  H('H-01', '-', 'two consecutive runs of the bed produce byte-identical output', true,
    (w) => w.determinism.identical),
  H('H-02', '-', 'the frozen fixture still matches the manifest and the run did not change it',
    { matchesManifest: true, unchangedByRun: true },
    (w) => ({ matchesManifest: w.fixtures.matchesManifest, unchangedByRun: w.fixtures.unchangedByRun })),
  H('H-03', '-', 'the bed wrote nothing outside its own temporary root, and no file under the fixture changed',
    { fixtureHashesUnchanged: true, fixtureFileCountUnchanged: true, writesOutsideTempRoot: 0 },
    (w) => ({
      fixtureHashesUnchanged: w.fixtures.fixtureHashesUnchanged,
      fixtureFileCountUnchanged: w.fixtures.fixtureFileCountUnchanged,
      writesOutsideTempRoot: w.fixtures.writesOutsideTempRoot,
    })),
  H('H-04', 'F5', 'the shipped suite exits 0 in a checkout that carries no .swarm/', 0,
    (w) => w.suite.exitCode),
  H('H-05', 'F5', "the suite header claims it reads no repository corpus, and the check that resolves the workspace does not fail without one",
    { headerClaimsNoCorpus: true, workspaceCheckFailed: false },
    (w) => ({ headerClaimsNoCorpus: w.suite.headerClaimsNoCorpus, workspaceCheckFailed: w.suite.workspaceCheckFailed })),
];

export const CHECKS = [...corpusChecks, ...boardChecks, ...cycleChecks, ...hermeticChecks];

// The known-defect registry.
//
// A registered check whose observed value differs from the expected value is a
// KNOWN DEFECT: the run does not fail, but the line prints the expected value,
// the observed value, the cause (file:line) and the fix. A registered check
// whose observed value equals the expected value means the plugin was fixed:
// the run then exits 2, because the registry has to be updated.
export const KNOWN_DEFECTS = [
  {
    kd: 'KD-01',
    finding: '-',
    checks: ['B-01'],
    cause: 'tools/task-graph/ops.mjs:833-854 (boardPresent = boardTasks.length > 0)',
    fix: 'board presence must be decided by `board !== null`, not by the number of tasks: a board that is present but empty is a quiet board, not a degraded one.',
  },
  {
    kd: 'KD-02',
    finding: '-',
    checks: ['B-05'],
    cause: 'tools/task-graph/derive.mjs:207 (path:[k,...sub.path] drops the leaf) with the non-stack-aware memo at derive.mjs:202 and :209',
    fix: 'the longest-chain walk must keep the leaf node of the chain, and the memo must be stack-aware so a chain cannot be truncated by a shared suffix.',
  },
  {
    kd: 'KD-03',
    finding: 'F2',
    checks: ['B-07'],
    cause: 'tools/task-graph/build.mjs:24,30-33 (the board is read as a snapshot and the provenance is not carried into the answer)',
    fix: 'the board snapshot must carry the file it was read from into inputs.board, and the sourceReason must not call a file-backed board a live board.',
  },
  {
    kd: 'KD-04',
    finding: '-',
    checks: ['B-02'],
    cause: 'tools/task-graph/derive.mjs:92-101 and the envelope builder in tools/task-graph/ops.mjs (inputs.board is always an object)',
    fix: 'inputs.board must be null when no board was supplied, so an absent board and a board that is present but empty are distinguishable in the answer.',
  },
  {
    kd: 'KD-05',
    finding: 'F4',
    checks: ['S-01', 'S-02', 'S-03', 'S-04'],
    cause: 'tools/task-graph/ops.mjs:622-623 (cycleDetected and the note are literals), tools/task-graph/derive.mjs:205 (the DFS truncates the back-edge) and tools/task-graph/ops.mjs:560-572 (the downstream walk has no visited-set guard)',
    fix: 'compute the cycle from the edge set, name its members, refuse to report a chain for a cyclic graph, and guard the downstream walk against its own node.',
  },
  {
    kd: 'KD-06',
    finding: 'F5',
    checks: ['H-04', 'H-05'],
    cause: 'test/swarm-graph.test.mjs:305-308 (the workspace-resolving check) and test/swarm-graph.test.mjs:16 (the header claim)',
    fix: 'resolve the workspace against a temporary fixture workspace instead of the repository, and correct the header so it states what the suite actually reads.',
  },
];

export function knownDefectFor(checkId) {
  return KNOWN_DEFECTS.filter((entry) => entry.checks.indexOf(checkId) !== -1)[0] || null;
}
