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

/**
 * The flags that take a value, and what that value is.
 *
 * A value-taking flag is written `--flag=value` or `--flag value`. The second
 * form used to be mis-read: every `--flag` without an `=` was taken for a
 * boolean, so the value that followed landed in the positional list and was
 * taken for the operation name (`--board <file>` answered "unknown op:
 * <file>").
 */
const VALUE_FLAGS = {
  root: { what: 'the workspace root directory', placeholder: '<dir>' },
  board: { what: 'the board snapshot file', placeholder: '<file>' },
};

/**
 * Split argv into flags and positional arguments.
 *
 * A value-taking flag takes its value after the `=` or as the next token. A
 * value-taking flag with no value is an error the caller reports, not a
 * boolean: the value must never be allowed to drift into the positional list,
 * where it would be read as the operation name.
 *
 * @param {string[]} argv the arguments after the script name
 * @returns {{ flags: object, positional: string[], error: string|null }}
 *   the flags and the positional arguments, and the message for a flag that
 *   was given without its value (`null` when there is none)
 */
function parseArgs(argv) {
  const flags = {};
  const positional = [];
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (!arg.startsWith('--')) {
      positional.push(arg);
      continue;
    }
    const body = arg.slice(2);
    const eq = body.indexOf('=');
    if (eq !== -1) {
      const name = body.slice(0, eq);
      const value = body.slice(eq + 1);
      if (value === '' && VALUE_FLAGS[name] !== undefined) {
        return { flags, positional, error: missingValue(name) };
      }
      flags[name] = value;
      continue;
    }
    if (VALUE_FLAGS[body] === undefined) {
      flags[body] = true;
      continue;
    }
    const next = argv[index + 1];
    if (next === undefined || next.startsWith('--')) {
      return { flags, positional, error: missingValue(body) };
    }
    flags[body] = next;
    index += 1;
  }
  return { flags, positional, error: null };
}

/**
 * The message for a value-taking flag that was given no value.
 *
 * It names the flag and says what to write, because the caller cannot recover
 * from the mistake on its own: the value is the one thing the command needed.
 *
 * @param {string} name the flag's name, without the dashes
 * @returns {string} the message
 */
function missingValue(name) {
  const spec = VALUE_FLAGS[name];
  return `missing value for --${name} (${spec.what}): use --${name}=${spec.placeholder} or --${name} ${spec.placeholder}`;
}

function usage() {
  console.error('usage: node tools/task-graph/cli.mjs <op> [--root=<dir>] [--board=<file>] [--from-json]');
  console.error('       a value flag also takes its value as the next argument: --root <dir>, --board <file>');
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
  const { flags, positional, error } = parseArgs(argv);
  if (error !== null) {
    console.error(error);
    usage();
    return 1;
  }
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
    console.error(`no workspace with a .agents/ directory (tried: ${resolved.tried.join(', ')})`);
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
