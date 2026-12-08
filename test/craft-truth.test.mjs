// The craft files carry rules a lane follows before it writes code, so a rule
// that is wrong is worse than a rule that is missing: the lane follows it.
//
// This suite is the gate that keeps the shipped craft true. It does not judge
// the prose; it holds eight rules that were wrong on the ground and now name
// what is actually true:
//
//   1. rust   — the `?` operator needs `From<E>`, not `E: Debug`;
//   2. rust   — a path check under Windows has to canonicalize the root too;
//   3. go     — a sorted map needs `slices.Sorted(maps.Keys(m))`;
//   4. go     — the `errors.Join` snippet only compiles with a named `err`;
//   5. java   — the type system carries no nullness, so absence is modelled;
//   6. java   — `exitValue()` throws while the child still runs;
//   7. go     — `maps.Keys` is standard from Go 1.23 and returns an iterator;
//   8. rust   — a wall-clock timestamp is `SystemTime::duration_since`.
//
// Each of them is held twice: once negatively (the wrong text is gone from the
// file that carried it) and once positively (the true text is there). A last
// check holds the eight wrong phrases out of all nine craft files, so a wrong
// rule cannot simply move to the next file.
//
// The fifth rule is the integer-overflow rule: it belongs to every language,
// and a file that drops it loses the one trap that silently corrupts a value.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

/**
 * Read one file of the bundle.
 * @param {string} relative - path relative to the bundle root.
 * @returns {string} the file content.
 */
const read = (relative) => readFileSync(fileURLToPath(new URL(`../${relative}`, import.meta.url)), 'utf8')

/** Every craft file that ships with the bundle. */
const CRAFT_FILES = [
  'skills/swarm-engineering/shared.md',
  'skills/swarm-engineering/developer.md',
  'skills/swarm-engineering/tester.md',
  'skills/swarm-engineering/reviewer.md',
  'skills/swarm-engineering/languages/python.md',
  'skills/swarm-engineering/languages/java.md',
  'skills/swarm-engineering/languages/go.md',
  'skills/swarm-engineering/languages/typescript.md',
  'skills/swarm-engineering/languages/rust.md',
]

/**
 * The rules that were wrong, each with the text that was wrong, the file that
 * carried it and the text that is true now.
 */
const RULES = [
  {
    id: 'rust-question-mark',
    file: 'skills/swarm-engineering/languages/rust.md',
    wrong: '`?` needs `E: Debug`',
    right: '`?` needs `From<E>`',
    why: '`?` converts the inner error; it asks for `From<E>`, not for `Debug`',
  },
  {
    id: 'rust-windows-path',
    file: 'skills/swarm-engineering/languages/rust.md',
    wrong: 'check `canonicalize` and `starts_with`',
    right: 'returns a verbatim',
    why: 'on Windows `canonicalize` returns a verbatim `\\\\?\\` path',
  },
  {
    id: 'go-map-order',
    file: 'skills/swarm-engineering/languages/go.md',
    wrong: 'sort the keys when the order matters',
    right: 'slices.Sorted(maps.Keys(m))',
    why: 'the sorted-keys form changed with the Go floor the file states',
  },
  {
    id: 'go-close-error',
    file: 'skills/swarm-engineering/languages/go.md',
    wrong: 'To see the close error: `defer',
    right: 'To see the close error, name the result it assigns to',
    why: 'the snippet only compiles with a named result',
  },
  {
    id: 'java-nullability',
    file: 'skills/swarm-engineering/languages/java.md',
    wrong: "No nullness in the type system, unlike TypeScript's `strictNullChecks`",
    right: 'carries no nullness',
    why: 'the rule has to be true for Java without forbidding the modelling',
  },
  {
    id: 'java-exit-value',
    file: 'skills/swarm-engineering/languages/java.md',
    wrong: 'read `process.exitValue()`',
    right: '`waitFor()` first',
    why: '`exitValue()` throws while the child still runs',
  },
  {
    id: 'go-maps-keys-floor',
    file: 'skills/swarm-engineering/languages/go.md',
    wrong: '`maps.Keys` returns a slice in Go 1.21 and an iterator in Go 1.23',
    right: 'the standard library has no `maps.Keys`',
    why: 'the standard `maps.Keys` arrived in Go 1.23 and returns an iterator',
  },
  {
    id: 'rust-duration-since',
    file: 'skills/swarm-engineering/languages/rust.md',
    wrong: '`Duration::since(UNIX_EPOCH)`',
    right: '`SystemTime::duration_since(UNIX_EPOCH)`',
    why: 'the method that counts from the epoch belongs to `SystemTime`',
  },
]

/** The integer-overflow rule, one per language file. */
const OVERFLOW = [
  {
    file: 'skills/swarm-engineering/languages/python.md',
    pattern: /arbitrary precision/,
    why: "Python's `int` does not wrap; the `float` does",
  },
  {
    file: 'skills/swarm-engineering/languages/java.md',
    pattern: /Math\.addExact/,
    why: '`int` and `long` wrap silently, and `Math.addExact` does not',
  },
  {
    file: 'skills/swarm-engineering/languages/go.md',
    pattern: /`int64` wrap silently/,
    why: "`int` and `int64` wrap silently",
  },
  {
    file: 'skills/swarm-engineering/languages/typescript.md',
    pattern: /MAX_SAFE_INTEGER/,
    why: 'a whole number above 2^53-1 is rounded silently',
  },
  {
    file: 'skills/swarm-engineering/languages/rust.md',
    pattern: /checked_\*/,
    why: 'an overflow wraps in release, and `checked_*` does not',
  },
]

let failures = 0
let checks = 0
/**
 * Record one check. A missing file is a failure of this suite, not a crash.
 * @param {string} label - what the check proves.
 * @param {Function} fn - returns true when the check holds.
 */
const check = (label, fn) => {
  checks += 1
  let ok
  try {
    ok = fn() === true
  } catch (error) {
    failures += 1
    console.log(`FAIL  ${label} -> ${error.message}`)
    return
  }
  if (!ok) { failures += 1; console.log(`FAIL  ${label}`) } else { console.log(`ok    ${label}`) }
}

// --- 1. the six rules that were wrong -----------------------------------------
for (const rule of RULES) {
  check(`${rule.id}: the wrong text is gone from ${rule.file.split('/').pop()}`, () => {
    const text = read(rule.file)
    if (text.includes(rule.wrong)) throw new Error(`the file still carries "${rule.wrong}"`)
    return true
  })

  check(`${rule.id}: the true text is in ${rule.file.split('/').pop()}`, () => {
    const text = read(rule.file)
    if (!text.includes(rule.right)) throw new Error(`the file does not carry "${rule.right}"`)
    return true
  })
}

// --- 2. the integer-overflow rule, in every language ---------------------------
for (const entry of OVERFLOW) {
  check(`overflow: ${entry.file.split('/').pop()} names the overflow that bites`, () => {
    const text = read(entry.file)
    if (!entry.pattern.test(text)) throw new Error(`the file does not name ${entry.why}`)
    return true
  })
}

// --- 3. a wrong rule cannot move to another file -------------------------------
check('every craft file is free of the eight wrong rules', () => {
  for (const relative of CRAFT_FILES) {
    const text = read(relative)
    for (const rule of RULES) {
      if (text.includes(rule.wrong)) {
        throw new Error(`${relative} carries "${rule.wrong}"`)
      }
    }
  }
  return true
})

console.log(`SUITE CHECKS: ${checks}`)
if (failures > 0) {
  console.log(`FAILURES: ${failures}`)
  process.exit(1)
}
console.log('ALL CHECKS PASSED')
