// tools/lib/derive.js
//
// The plugin module under test. The bed reaches the plugin only through this
// file, and it never shells out to the CLI: the answers are computed by the
// plugin's own exported functions, so the bed measures the code and not a
// wrapper around it.

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { deriveGraph, runOp, OP_NAMES } from '../../../../../tools/task-graph/index.mjs';

export const REPO_ROOT = fileURLToPath(new URL('../../../../../', import.meta.url));
export const LAB_DIR = path.join(REPO_ROOT, 'docs', 'validation', 'graph-lab');
export const TOOLS_DIR = path.join(LAB_DIR, 'tools');
export const MANIFEST_FILE = path.join(LAB_DIR, 'fixture-manifest.json');
export const REPO_SWARM_DIR = path.join(REPO_ROOT, '.swarm');

// The fixture root. The mutation matrix runs the bed against a copy of the
// fixture, so the root is overridable through GRAPH_LAB_FIXTURE; the default is
// the frozen fixture inside the repository.
const FIXTURE_OVERRIDE = process.env.GRAPH_LAB_FIXTURE;
export const FIXTURE_DIR = FIXTURE_OVERRIDE
  ? path.resolve(FIXTURE_OVERRIDE)
  : path.join(LAB_DIR, 'fixture');

/** True when `root` lives inside the repository (the fixture must not be written to). */
export function insideRepo(root) {
  const rel = path.relative(REPO_ROOT, path.resolve(root));
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
}

export { OP_NAMES };

export function deriveAt(root, board) {
  return deriveGraph({ root, board });
}

export function answerAt(op, graph, board, root) {
  return runOp(op, graph, { board, root });
}

/** Derive the graph once and answer all five ops against it. */
export function answerAll(root, board) {
  const graph = deriveAt(root, board);
  const answers = {};
  for (const op of OP_NAMES) answers[op] = answerAt(op, graph, board, root);
  return { root, board, graph, answers };
}
