# R-30 — the reader answers for a path the host does not carry

Status: CLOSED (2026-12-13) — the close section is at the end of this file

## The failure this answers

The suite reads the installed host out of its packed container, and the reader it
reads with says of itself that it answers `null` for a path the container does
not carry:

```js
// test/lib/asar.mjs, before this round
/**
 * Read one file of the container as text.
 * @returns {string|null} the file's text, or null when the path is not there.
 */
export function readAsarFile(asarPath, filePath) {
  const { header, base } = readAsarHeader(asarPath)
  const node = entryAt(header, filePath)
  if (node === undefined || node.files !== undefined || node.unpacked === true) return null
  …
}
```

It did not answer that. `entryAt()` answers `null` for a missing path — the
helper two lines above it says so in its own `@returns` — and the guard named
only `undefined`:

```
TypeError: Cannot read properties of null (reading 'files')
```

So the reader raised on the one question it exists to answer, and the raise came
from inside a helper that had already answered correctly. The defect was found
while asking the host a question the bundle's own probe asks: *does the host
ship this package?* The answer the reader was supposed to give was `null`; the
answer it gave was an exception.

Nothing in the suite caught this, because every path the suite asked for was a
path the container does carry. The suite proved the reader can read; it never
proved the reader can say "not there".

## R-30-1 — the reader answers `null` for a path the container does not carry

**Requirement.** Reading a path the container does not carry must answer `null`,
as the reader's own contract promises. It must not raise, and it must not answer
an empty string.

**Check.** `test/lib/asar.mjs` guards on the answer `entryAt()` actually gives:

```js
if (node === null || node === undefined || node.files !== undefined || node.unpacked === true) return null
```

## R-30-2 — the host suite holds that answer

**Requirement.** The suite that reads the installed host must hold the reader's
contract, so a reader that raises again is caught by the suite rather than by
the next person who asks the host a question.

**Check.** `test/host-runtime.test.mjs` reads a path the container does not
carry (`dsh/node_modules/@deepseek-ai/dsh-not-shipped/package.json`) and
requires the answer to be `null`. The check was proved red before the fix and
green after it:

```
# before the fix
FAIL  a path the container does not carry reads as null -> raised: Cannot read properties of null (reading 'files')
FAILED 1 of 14 checks

# after the fix
ok    a path the container does not carry reads as null
ALL CHECKS PASSED (14)
```

## R-30-3 — the host's package roster can be asked without raising

**Requirement.** Asking the container what it carries must be answerable for
every package name, including the ones it does not carry — that is how the
bundle's own probe of the host is written.

**Check.** The same reader answers `null` for the packages the host does not
ship. The installed host carries no `dsh-lsp`, no `dsh-lsp-stdio` and no
`dsh-tool-lsp` inside its container — the seam and the model-facing tool are
installed into the profile, not shipped in the app — and asking the container
about them now answers `null` instead of raising.

## Close (2026-12-13)

- R-30-1 met: `readAsarFile()` guards on `null` as well as `undefined`, so the
  reader answers `null` for a path the container does not carry
  (`test/lib/asar.mjs:126`).
- R-30-2 met: `test/host-runtime.test.mjs` holds the contract, and the check was
  proved red on the old guard (`raised: Cannot read properties of null (reading
  'files')`) and green on the new one.
- R-30-3 met: the host's package roster is answerable for every name; the
  container's missing packages read as `null`.
- The suite's size moved with it: the host suite executes 14 checks (was 13), and
  the whole suite executes 2 179 checks (was 2 178), all green, exit 0.
- Residual: the reader is a test-side helper. `extractAsarTree()` still raises
  for a path that is not there, and that is deliberate — it extracts a tree the
  caller expects to exist, and a missing tree is a broken expectation rather
  than an answer.
