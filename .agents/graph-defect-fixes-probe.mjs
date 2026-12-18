// Scratch probe for graph-defect-fixes (developer lane). Read-only against the
// repo corpus; the HEAD-module comparison copies into os.tmpdir(), never the repo.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { deriveGraph, runOp } from '../tools/task-graph/index.mjs';
import { loadBoard } from '../tools/task-graph/build.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const out = (label, value) => console.log(`${label}: ${JSON.stringify(value)}`);

// --- Probe 1 (F1): coverage on the repo corpus, no board -------------------
const g0 = deriveGraph({ root: ROOT });
const cov = runOp('coverage', g0, {});
const wi2 = cov.result.perWorkItem.find((w) => w.workItem === 'wi:campaign-2');
out('P1 V2-09 in evidencedByReportIds', (wi2?.evidencedByReportIds ?? []).includes('V2-09'));
out('P1 V2-09 in uncoveredByTaskAndReportIds', (wi2?.uncoveredByTaskAndReportIds ?? []).includes('V2-09'));
const danglingEdge = g0.edges.find((e) => e.id === 'e:evidenced_by:req:campaign-2:V2-09->report:campaign-2-audit');
out('P1 dangling edge props', danglingEdge?.props ?? null);

// --- Probe 2 (F2/F5/F8): with the snapshot board ---------------------------
const board = loadBoard(ROOT);
const g1 = deriveGraph({ root: ROOT, board });
const ids1 = new Set(g1.nodes.map((n) => n.id));
const missing = g1.edges.filter((e) => !ids1.has(e.to) || !ids1.has(e.from));
const byType = {};
for (const e of missing) byType[e.type] = (byType[e.type] ?? 0) + 1;
out('P2 nodes/edges', { nodes: g1.nodes.length, edges: g1.edges.length });
out('P2 missing-endpoint edges by type', byType);
out('P2 missing writes edges', missing.filter((e) => e.type === 'writes').map((e) => e.id));
out('P2 missing non-writes edges', missing.filter((e) => e.type !== 'writes').map((e) => `${e.id} [${e.derived.rule}]`));
const declared = new Set(g1.schema.rules.map((r) => r.id));
const used = new Set([...g1.nodes.map((n) => n.derived?.rule), ...g1.edges.map((e) => e.derived?.rule)].filter(Boolean));
out('P2 rulesUsedButNotDeclared', [...used].filter((r) => !declared.has(r)));
out('P2 schema.rules count', g1.schema.rules.length);
const conf = runOp('conflicts', g1, { board });
const front = runOp('frontier', g1, { board });
const sources = [
  ...conf.result.scopeIntersections.map((s) => s.source),
  ...conf.result.undeclaredScopeWrites.map((s) => s.source),
  ...[...front.result.readyTasks, ...front.result.blockedTasks, ...front.result.completedTasks].map((t) => t.source),
];
out('P2 inputs.board.source', conf.inputs.board?.source ?? null);
out('P2 answer sources say cache / never live board', {
  total: sources.length,
  sayCache: sources.filter((s) => /cache/i.test(s)).length,
  sayLiveBoard: sources.filter((s) => /live board/i.test(s)).length,
  sample: [...new Set(sources)].slice(0, 4),
});

// --- Probe 3 (F7): node/edge set invariance vs HEAD on the SAME corpus -----
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'graph-prefix-'));
for (const f of ['derive.mjs', 'ops.mjs', 'index.mjs']) {
  fs.writeFileSync(path.join(tmp, f), execFileSync('git', ['show', `HEAD:tools/task-graph/${f}`], { cwd: ROOT, encoding: 'utf8' }));
}
const pre = await import(pathToFileURL(path.join(tmp, 'index.mjs')).href);
const gPre = pre.deriveGraph({ root: ROOT, board });
const preNodes = new Set(gPre.nodes.map((n) => n.id));
const postNodes = new Set(g1.nodes.map((n) => n.id));
const preEdges = new Set(gPre.edges.map((e) => e.id));
const postEdges = new Set(g1.edges.map((e) => e.id));
const addedNodes = [...postNodes].filter((id) => !preNodes.has(id));
const removedNodes = [...preNodes].filter((id) => !postNodes.has(id));
const addedEdges = [...postEdges].filter((id) => !preEdges.has(id));
const removedEdges = [...preEdges].filter((id) => !postEdges.has(id));
out('P3 pre nodes/edges', { nodes: gPre.nodes.length, edges: gPre.edges.length });
out('P3 added nodes', addedNodes);
out('P3 removed nodes', removedNodes);
out('P3 added edges', addedEdges);
out('P3 removed edges', removedEdges);
fs.rmSync(tmp, { recursive: true, force: true });
console.log('PROBE DONE');