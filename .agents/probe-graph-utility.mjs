/**
 * probe-graph-utility.mjs — developer-lane scratch probe for graph-utility-fixes.
 * Run BEFORE and AFTER the U1/U2/U3 fixes; the diff is the red/green evidence.
 *   node .agents/probe-graph-utility.mjs
 * Reads only; prints one JSON document. Not part of the shipped tool.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { deriveGraph, runOp, OP_NAMES } from '../tools/task-graph/index.mjs';
import { loadBoard } from '../tools/task-graph/build.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const board = loadBoard(root);
const graph = deriveGraph({ root, board });
const answers = Object.fromEntries(OP_NAMES.map((op) => [op, runOp(op, graph, { board, root })]));
const out = {};

// U1 — the three numbers, the per-work-item notion, and the historical-credit question
const cov = answers.coverage.result;
out.u1 = {
  coverageCounts: cov.coverageCounts,
  headline: cov.coverageHeadline ?? null,
  consistencySets: cov.perWorkItem
    .filter((w) => /consistency/.test(w.workItem))
    .map((w) => ({ workItem: w.workItem, coveredByTaskIds: w.coveredByTaskIds, notion: w.coveredByTaskIdsNotion ?? null })),
  satisfiesEdgeTargets: [...new Set(graph.edges.filter((e) => e.type === 'satisfies').map((e) => e.to))].sort(),
  deriveCoverage: {
    total: graph.findings.coverage.requirementsTotal,
    byTask: graph.findings.coverage.satisfiedByABoardTask,
    byReport: graph.findings.coverage.evidencedByAReport,
    covered: graph.findings.coverage.covered,
    uncoveredNeither: graph.findings.coverage.uncovered.length,
  },
};

// U2 — dangling pointers for every named path
const dp = graph.findings.danglingPointers;
out.u2 = {
  keys: Object.keys(dp),
  reportPointerCount: dp.reportPointers.length,
  namedPaths: dp.namedPaths
    ? {
        count: dp.namedPaths.length,
        distinct: [...new Set(dp.namedPaths.map((p) => p.path))].sort(),
        deletedDocsHits: dp.namedPaths.filter((p) => p.path.startsWith('docs/')).length,
        runtimeNoteHits: dp.namedPaths.filter((p) => p.path === 'runtime-note.md').length,
      }
    : null,
};

// U3 — the four standing facts, grepped over the serialized answers
const serialized = JSON.stringify(answers);
const facts = {
  branchName: /004-graph-task-capability/,
  unpushed: /unpushed/,
  restart: /needs a restart/,
  pinnedDefectsStart: /KD-01/,
  pinnedDefectsEnd: /KD-06/,
  userCall: /user's call/,
  proofBed: /proof bed (went|left) with/,
  graphLab: /graph-lab/,
};
out.u3 = {
  standingDecisions: answers.expansion.result.standingDecisions ? answers.expansion.result.standingDecisions.length : null,
  decisionNodesWithOpenLines: graph.nodes.filter((n) => n.type === 'decision' && (n.props.openDecisionLines ?? []).length > 0).length,
  decisionNodes: graph.nodes.filter((n) => n.type === 'decision').length,
  grep: Object.fromEntries(Object.entries(facts).map(([k, re]) => [k, re.test(serialized)])),
};

// U4 — no hardcoded 'live board' for a cache input (the negated cache marker is exempt)
out.u4 = {};
for (const op of OP_NAMES) {
  const stripped = JSON.stringify(answers[op]).replaceAll('not a live board', '');
  out.u4[op] = [...stripped.matchAll(/.{0,50}live board.{0,50}/g)].map((m) => m[0]);
}

console.log(JSON.stringify(out, null, 2));