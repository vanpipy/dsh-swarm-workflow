#!/usr/bin/env node
/**
 * cli.mjs — print one graph operation as one JSON document.
 *
 *   node tools/task-graph/cli.mjs coverage
 *   node tools/task-graph/cli.mjs conflicts --root=D:\some\workspace
 *   node tools/task-graph/cli.mjs critical_path --board=board.json
 *   node tools/task-graph/cli.mjs frontier --from-json
 *
 * The document is the contract's envelope, exactly:
 *   `{ op, degraded, degradedReason, degradationChecks, vocabulary, inputs,
 *      denominator, result }`
 * with the op-specific payload under `result`.
 *
 * This file is the only place that prints and the only place that reads the
 * cache: `deriveGraph` never prints and never writes, `runOp` never prints and
 * never reads a file.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { deriveGraph } from './derive.mjs';
import { runOp, OP_NAMES } from './ops.mjs';
import { resolveRoot } from './index.mjs';
import { CACHE_REL, loadBoard } from './build.mjs';

/** split argv into flags and positional arguments */
function parseArgs(argv) {
  const flags = {};
  const positional = [];
  for (const arg of argv) {
    if (arg.startsWith('--')) {
      const body = arg.slice(2);
      const eq = body.indexOf('=');
      if (eq === -1) flags[body] = true;
      else flags[body.slice(0, eq)] = body.slice(eq + 1);
    } else {
      positional.push(arg);
    }
  }
  return { flags, positional };
}

function usage() {
  console.error('usage: node tools/task-graph/cli.mjs <op> [--root=<dir>] [--board=<file>] [--from-json]');
  console.error(`ops: ${OP_NAMES.join(', ')}`);
}

/**
 * Run one operation and print one JSON document.
 *
 * @param {string[]} argv        the arguments after the script name
 * @param {object}   [options]
 * @param {string}   [options.root] an explicit workspace root; resolved from the cwd when absent
 * @returns {number} the exit code
 */
export function main(argv = [], { root: rootOverride = undefined } = {}) {
  const { flags, positional } = parseArgs(argv);
  const op = positional[0];

  if (flags.help || !op) {
    usage();
    return op ? 0 : 1;
  }
  if (!OP_NAMES.includes(op)) {
    console.error(`unknown op: ${op} (known ops: ${OP_NAMES.join(', ')})`);
    return 1;
  }

  const resolved = resolveRoot(rootOverride ?? flags.root);
  if (!resolved.root) {
    console.error(`no workspace with a .swarm/ directory (tried: ${resolved.tried.join(', ')})`);
    return 1;
  }

  let board = null;
  if (flags.board) {
    board = JSON.parse(fs.readFileSync(path.resolve(String(flags.board)), 'utf8'));
  } else {
    board = loadBoard(resolved.root);
  }

  let graph;
  if (flags['from-json']) {
    const cache = path.join(resolved.root, CACHE_REL);
    if (!fs.existsSync(cache)) {
      console.error(`no cache at ${cache}`);
      return 1;
    }
    graph = JSON.parse(fs.readFileSync(cache, 'utf8'));
  } else {
    graph = deriveGraph({ root: resolved.root, board });
  }

  const answer = runOp(op, graph, { board, root: resolved.root });
  process.stdout.write(`${JSON.stringify(answer, null, 2)}\n`);
  return 0;
}

/* run as a script */
const invokedDirectly = process.argv[1]
  && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (invokedDirectly) {
  process.exitCode = main(process.argv.slice(2));
}
