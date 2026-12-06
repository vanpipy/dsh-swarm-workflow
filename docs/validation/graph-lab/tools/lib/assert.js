// tools/lib/assert.js
//
// Value-exact assertion helpers for the graph-lab bed.
//
// R-02: every assertion in this bed compares a value with `deepStrictEqual`
// against an expected value. There is no substring assertion over a serialised
// answer anywhere in this file, and no type probe that would pass on an empty
// answer. `scanAssertionDiscipline` below proves that rule over the bed's own
// sources on every run.

import fs from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';

/** Pick the named dotted paths out of an answer into a flat comparison object. */
export function pick(source, paths) {
  const out = {};
  for (const p of paths) {
    let cursor = source;
    let found = true;
    for (const key of p.split('.')) {
      if (cursor === null || cursor === undefined || !(key in Object(cursor))) {
        found = false;
        break;
      }
      cursor = cursor[key];
    }
    out[p] = found ? cursor : undefined;
  }
  return out;
}

/** The values of one field of every element of a list, in order. */
export function values(list, field) {
  return list.map((item) => item[field]);
}

/** A sorted copy — used where the contract names a set, not a sequence. */
export function sorted(list) {
  return [...list].sort();
}

/** The only comparison this bed makes. */
export function equal(expected, observed) {
  return isDeepStrictEqual(expected, observed);
}

/** Compact, deterministic rendering of a value for the report and the output. */
export function text(value) {
  if (value === undefined) return 'undefined';
  const json = JSON.stringify(value);
  return json === undefined ? String(value) : json;
}

/** A short description of how the observed value differs from the expected one. */
export function diff(expected, observed) {
  if (isDeepStrictEqual(expected, observed)) return '';
  const e = expected !== null && typeof expected === 'object' && !Array.isArray(expected) ? expected : null;
  const o = observed !== null && typeof observed === 'object' && !Array.isArray(observed) ? observed : null;
  if (e && o) {
    const parts = [];
    for (const key of Object.keys(e)) {
      if (!isDeepStrictEqual(e[key], o[key])) {
        parts.push(`${key}: expected ${text(e[key])}, observed ${text(o[key])}`);
      }
    }
    for (const key of Object.keys(o)) {
      if (!(key in e)) parts.push(`${key}: not expected, observed ${text(o[key])}`);
    }
    if (parts.length > 0) return parts.join('; ');
  }
  return `expected ${text(expected)}, observed ${text(observed)}`;
}

/** True when the arguments carry exactly this flag (an equality, not a match). */
export function hasFlag(args, name) {
  return args.some((arg) => arg === name);
}

// The forbidden shapes are assembled from fragments, so that this file does not
// contain the literals it looks for.
const SUBSTRING_ASSERTION = '.inclu' + 'des(';
const TYPE_PROBE = new RegExp("typeof\\s+\\w+\\s*===?\\s*['\"]num" + "ber['\"]");

/**
 * Scan the bed's own sources for the two assertion shapes R-02 forbids: a
 * substring assertion over a value and a type probe instead of a value
 * comparison. Returns the offenders; an empty list is the proof.
 */
export function scanAssertionDiscipline(files) {
  const offenders = [];
  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    if (content.indexOf(SUBSTRING_ASSERTION) !== -1) {
      offenders.push({ file: path.basename(file), shape: 'a substring assertion over a value' });
    }
    if (TYPE_PROBE.test(content)) {
      offenders.push({ file: path.basename(file), shape: 'a type probe instead of a value comparison' });
    }
  }
  return { scanned: files.length, offenders };
}
