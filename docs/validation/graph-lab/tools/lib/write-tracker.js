// tools/lib/write-tracker.js
//
// The bed's own write surface.
//
// R-09 says the bed writes nothing. A tree diff cannot answer that question:
// it measures whether a tree stayed silent, and the repository's .swarm/ tree
// is never silent — every lane of a live swarm writes reports and decisions
// into it while the bed runs. What the requirement asks is narrower and
// answerable: did THIS process write? This module answers it by recording the
// target of every write the process performs, so the bed can assert that every
// recorded target landed inside the bed's own temporary root.
//
// The patch is installed when this module is loaded, which is before the bed
// writes anything: `import fs from 'node:fs'` yields the shared CommonJS
// export object, so a property patch on it is seen by every module of the bed
// that calls fs.writeFileSync(...) through the object — the bed, the mutation
// matrix and the libraries alike.
//
// The instrumented surface is the sync fs API the plan names. `fs.promises`,
// the stream API and `mkdtempSync` are outside it; that hole is stated in the
// report, not hidden.

import fs from 'node:fs';
import path from 'node:path';

// The methods the plan names. `mkdtempSync` is deliberately not among them:
// the bed creates its own temporary root with it, so instrumenting it would
// count the root's own creation as a write outside itself.
const WRITE_METHODS = [
  'writeFileSync', 'appendFileSync', 'mkdirSync',
  'rmSync', 'rmdirSync', 'unlinkSync',
  'renameSync', 'copyFileSync', 'cpSync',
];

// The target of a call: the first argument for every method, except the three
// that name a source and a destination — there the destination is the write.
function targetOf(method, args) {
  if (method === 'renameSync' || method === 'copyFileSync' || method === 'cpSync') return args[1];
  return args[0];
}

const writes = [];
const allowedPaths = new Set();
let tempRoot = null;

for (const method of WRITE_METHODS) {
  const original = fs[method];
  if (typeof original !== 'function') continue;
  fs[method] = function instrumented(...args) {
    const target = targetOf(method, args);
    if (typeof target === 'string') writes.push({ method, path: path.resolve(target) });
    return original.apply(this, args);
  };
}

/** The bed's temporary root: writes below it are the bed's own scratch space. */
export function setTempRoot(root) {
  tempRoot = root ? path.resolve(root) : null;
}

/**
 * One path that is legitimately outside the temporary root.
 *
 * The `--json=<file>` output is the caller's chosen path: it may live
 * anywhere, so it is excluded by an exact path rather than by a prefix rule.
 * The mutation harness uses the same hook for the scratch directory it owns
 * and hands to a child — the child does NOT get that allowance, and that
 * asymmetry is exactly what the M-14 mutation injects.
 */
export function allowPath(target) {
  if (typeof target === 'string' && target.length > 0) allowedPaths.add(path.resolve(target));
}

/** True when `target` is the root itself or lies below it. */
function inside(root, target) {
  const relative = path.relative(root, target);
  if (relative === '') return true;
  return !relative.startsWith('..') && !path.isAbsolute(relative);
}

/** How many writes this process performed outside its temporary root. */
export function writesOutsideTempRoot() {
  if (!tempRoot) return 0;
  let outside = 0;
  for (const entry of writes) {
    if (allowedPaths.has(entry.path)) continue;
    if (inside(tempRoot, entry.path)) continue;
    outside += 1;
  }
  return outside;
}

/** Every write this process performed, in order — for the report. */
export function writeLog() {
  return writes.slice();
}
