#!/usr/bin/env node
/**
 * build-corpus-graph.mjs — THIN WRAPPER around the package.
 *
 * The 23 derivation rules and the graph shape live in the package
 * (`tools/task-graph/`): `derive.mjs` owns every `R-*` rule, `build.mjs`
 * writes the cache and prints the summary. There is exactly ONE copy of the
 * rules; this file is the corpus's own entry point plus the artefact that
 * belongs to the corpus — the board snapshot the corpus was captured against,
 * which is DATA (`.agents/graph/board-snapshot.json`), not code.
 *
 * Usage
 *   node .agents/graph/build-corpus-graph.mjs
 *   node .agents/graph/build-corpus-graph.mjs --board=board.json
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildGraph, loadBoard } from '../../tools/task-graph/build.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));

/** the workspace this wrapper belongs to: the directory that holds `.agents/` */
const ROOT = path.resolve(HERE, '..', '..');

/**
 * The board snapshot next to this wrapper, read through the package's own
 * loader — so the board that reaches the graph carries the cache marker and
 * the snapshot's path, exactly as it does on every other read path.
 * (`loadBoard` resolves `<root>/.agents/graph/board-snapshot.json`, which is
 * this very file.)
 */
const board = loadBoard(ROOT);

buildGraph({
  root: ROOT,
  board,
  outJson: path.join(HERE, 'corpus-graph.json'),
  print: true,
});
