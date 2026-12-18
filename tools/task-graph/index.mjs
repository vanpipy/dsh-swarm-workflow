/**
 * The package's barrel: one import surface for the graph tool.
 *
 *   import { deriveGraph, runOp, OP_NAMES, resolveRoot } from 'tools/task-graph/index.mjs';
 *
 * Every rule lives in exactly one file:
 *   derive.mjs  - the 26 corpus derivation rules (pure: reads, never writes, never prints)
 *   ops.mjs     - the five operations over a derived graph (pure: never prints, never reads a file)
 *   build.mjs   - the writer: writes the cache, prints the count line
 *   cli.mjs     - the printer: prints one op as one JSON document
 *
 * This file names the public surface and resolves the workspace root.
 */
import fs from 'node:fs';
import path from 'node:path';

export { deriveGraph } from './derive.mjs';
export { runOp, OP_NAMES } from './ops.mjs';

/** the directory that marks a workspace root */
export const SWARM_DIR = '.agents';

/** how many parents above process.cwd() the walk-up is allowed to look */
export const MAX_PARENTS = 5;

/** does `dir` hold a `.agents/` directory? */
function hasSwarm(dir) {
  try {
    return fs.statSync(path.join(dir, SWARM_DIR)).isDirectory();
  } catch {
    return false;
  }
}

/**
 * Resolve the workspace root.
 *
 *  - an explicit root always wins
 *  - otherwise start at `process.cwd()` and walk up to five parents
 *  - a candidate counts when it holds a `.agents/` directory
 *
 * @param {string} [explicit] an explicit root; the empty string / null / undefined mean "not given"
 * @returns {{ root: string|null, tried: string[] }} the root, and every directory that was looked at
 */
export function resolveRoot(explicit) {
  if (explicit !== undefined && explicit !== null && String(explicit) !== '') {
    const resolved = path.resolve(String(explicit));
    return { root: resolved, tried: [resolved] };
  }

  const tried = [];
  let dir = process.cwd();
  for (let depth = 0; depth <= MAX_PARENTS; depth += 1) {
    tried.push(dir);
    if (hasSwarm(dir)) return { root: dir, tried };
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return { root: null, tried };
}
