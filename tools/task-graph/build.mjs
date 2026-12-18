/**
 * build.mjs — write the graph cache.
 *
 * The rules live in `derive.mjs`; this file only decides where the graph goes
 * and what is printed. Nothing here re-implements a derivation rule.
 *
 *   node tools/task-graph/build.mjs            # write <root>/.agents/graph/corpus-graph.json
 *   node .agents/graph/build-corpus-graph.mjs   # the thin wrapper: same thing, plus the count line
 *
 * The board is an argument. When it is not given, the snapshot next to the
 * cache (`<root>/.agents/graph/board-snapshot.json`) is used if it exists; that
 * file is DATA, not code — the package embeds no board. The snapshot is a
 * cache: `loadBoard` labels it as one, so an answer built from it names the
 * cache and its path instead of calling it a live board.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { deriveGraph } from './derive.mjs';
import { resolveRoot } from './index.mjs';

/** the cache, relative to the workspace root */
export const CACHE_REL = path.join('.agents', 'graph', 'corpus-graph.json');

/** the board snapshot, relative to the workspace root */
export const BOARD_REL = path.join('.agents', 'graph', 'board-snapshot.json');

/** how the board snapshot names itself wherever it is read */
export const BOARD_CACHE_MARKER = 'board snapshot cache (not a live board)';

/**
 * Read the board snapshot that sits next to the cache.
 *
 * The snapshot is DATA, not code, and it is stale by nature: it holds one
 * board as it was when it was captured. The returned board therefore carries an
 * explicit cache marker and the snapshot's own path in `capturedBy`, because
 * that string is what an answer publishes as `inputs.board.source`
 * (`tools/task-graph/ops.mjs:817`). A reader of an answer can tell a cached
 * board from a live one without reading this file.
 *
 * @param {string} root the workspace root
 * @returns {object|null} the snapshot, labelled as the cache it is, or null when there is none
 */
export function loadBoard(root) {
  const file = path.join(root, BOARD_REL);
  if (!fs.existsSync(file)) return null;
  const snapshot = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!snapshot || typeof snapshot !== 'object') return snapshot;
  const capturedAt = snapshot.capturedAt ?? null;
  const capturedBy = snapshot.capturedBy ?? null;
  const rel = BOARD_REL.split(path.sep).join('/');
  return {
    ...snapshot,
    capturedAt,
    capturedBy: `${BOARD_CACHE_MARKER}: ${rel} — captured ${capturedAt ?? 'unknown time'}`
      + (capturedBy ? ` by ${capturedBy}` : ''),
  };
}

/**
 * Print the summary the prototype printed — the same lines, from the same
 * fields, so a reader can diff the two outputs.
 */
export function printSummary(graph, { out = null, root = null } = {}) {
  const f = graph.findings ?? {};
  const requirements = graph.meta?.artefacts?.requirements ?? 0;
  console.log(`corpus-graph: ${graph.counts.nodes} nodes, ${graph.counts.edges} edges`);
  console.log('nodes:', JSON.stringify(graph.counts.nodesByType));
  console.log('edges:', JSON.stringify(graph.counts.edgesByType));
  console.log(`coverage: ${f.coverage?.requirementsTotal} requirement blocks / ${f.coverage?.requirementSets} sets; ${f.coverage?.satisfiedByABoardTask} satisfied by a board task; ${f.coverage?.evidencedByAReport} evidenced by a report; ${f.coverage?.uncovered?.length} covered by neither`);
  console.log(`  tasks with no requirement link: ${(f.coverage?.tasksWithNoRequirementLink ?? []).join(', ') || 'none'}`);
  console.log(`dangling report pointers: ${f.danglingPointers?.reportPointers?.length}; dangling task references: ${f.danglingPointers?.taskReferences?.length}`);
  for (const d of f.danglingPointers?.reportPointers ?? []) console.log(`  ${d.requirement} -> ${d.pointer}  (${d.source}:${d.line})`);
  for (const d of (f.danglingPointers?.taskReferences ?? []).slice(0, 10)) console.log(`  ${d.report} -> ${d.task}  (${d.source}:${d.line})`);
  console.log(`board write-scope collisions: ${f.writeScopeConflicts?.boardScopeCollisions?.length}; files written by >1 report: ${f.writeScopeConflicts?.filesWrittenByMoreThanOneReportCount}`);
  for (const m of (f.writeScopeConflicts?.filesWrittenByMoreThanOneReport ?? []).slice(0, 8)) {
    console.log(`  ${m.path}  writes=${m.writes} reports=${m.distinctReports}`);
  }
  console.log(`critical path (board): length ${f.criticalPath?.boardChain?.length}; (derived work items): ${f.criticalPath?.derivedWorkItemChain?.path?.join(' -> ') || 'none'}`);
  console.log(`follow-up markers: ${f.discoveryLatency?.followupMarkers} in ${f.discoveryLatency?.reportsContainingFollowupMarkers}/${f.discoveryLatency?.reportsInCorpus} reports`);
  console.log(`historical task ids cited by reports: ${f.expansion?.historicalTaskIdsReferencedByReports} (live board has ${f.expansion?.liveBoardTaskIds?.length})`);
  console.log(`requirement sets with no board task: ${f.expansion?.requirementSetsWithoutAnyBoardTask?.length}/${requirements}`);
  if (out) console.log(`written: ${path.relative(root ?? process.cwd(), out).split(path.sep).join('/')}`);
}

/**
 * Derive the graph and write the cache.
 *
 * @param {object}  [options]
 * @param {string}  [options.root]      the workspace root; resolved by `resolveRoot` when absent
 * @param {object}  [options.board]     the board snapshot; the snapshot file next to the cache when absent,
 *                                       `null` for "no board"
 * @param {string}  [options.outJson]   where to write the cache; `<root>/.agents/graph/corpus-graph.json` by default
 * @param {boolean} [options.print]     print the summary
 * @returns {{ graph: object, out: string, root: string }}
 */
export function buildGraph({ root = undefined, board = undefined, outJson = null, print = false } = {}) {
  const resolved = resolveRoot(root);
  if (!resolved.root) {
    throw new Error(`no workspace with a .agents/ directory (tried: ${resolved.tried.join(', ')})`);
  }
  const theBoard = board === undefined ? loadBoard(resolved.root) : board;
  const graph = deriveGraph({ root: resolved.root, board: theBoard });
  const out = outJson ? path.resolve(outJson) : path.join(resolved.root, CACHE_REL);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, `${JSON.stringify(graph, null, 2)}\n`, 'utf8');
  if (print) printSummary(graph, { out, root: resolved.root });
  return { graph, out, root: resolved.root };
}

/* run as a script: write the cache and print the summary */
const invokedDirectly = process.argv[1]
  && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (invokedDirectly) {
  const { graph, out, root } = buildGraph({ print: true });
  if (graph.meta?.degraded) {
    console.error(`degraded: ${graph.meta.degraded} — ${graph.meta.degradedReason}`);
    process.exit(1);
  }
  void out;
  void root;
}
