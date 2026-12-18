#!/usr/bin/env node
/**
 * graph-ops.mjs — thin wrapper.
 *
 * The five operations live in the package (`tools/task-graph/ops.mjs`); this
 * file only prints one of them as one JSON document, so the path that earlier
 * reports cite still resolves.
 *
 *   node .agents/graph/graph-ops.mjs coverage
 *   node .agents/graph/graph-ops.mjs conflicts
 *   node .agents/graph/graph-ops.mjs critical_path
 *   node .agents/graph/graph-ops.mjs frontier
 *   node .agents/graph/graph-ops.mjs expansion
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { main } from '../../tools/task-graph/cli.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));

/** the workspace this wrapper belongs to: the directory that holds `.agents/` */
const ROOT = path.resolve(HERE, '..', '..');

process.exitCode = main(process.argv.slice(2), { root: ROOT });
