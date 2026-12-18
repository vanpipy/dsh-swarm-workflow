# R-30 report — the reader answers for a path the host does not carry

Date: 2026-12-13
Requirement of record: `.agents/requirements/host-container-reader.md`

## What was wrong

The suite reads the installed host out of its packed container
(`D:\software\dsh\resources\app.asar`) with `test/lib/asar.mjs`. The reader
promises to answer `null` for a path the container does not carry:

```js
/**
 * Read one file of the container as text.
 * @returns {string|null} the file's text, or null when the path is not there.
 */
export function readAsarFile(asarPath, filePath) {
```

It raised instead. `entryAt()` answers `null` for a missing path — its own
`@returns` says so — and the guard named only `undefined`:

```js
const node = entryAt(header, filePath)
if (node === undefined || node.files !== undefined || node.unpacked === true) return null
```

so the reader dereferenced a `null` and answered with an exception:

```
TypeError: Cannot read properties of null (reading 'files')
```

The defect surfaced while asking the host the question the bundle's own probe
asks — *does the host ship this package?* — about `dsh-lsp-stdio`. The
installed host ships no `dsh-lsp`, no `dsh-lsp-stdio` and no `dsh-tool-lsp`
inside its container: the seam and the model-facing tool are installed into the
profile, not shipped in the app. That answer — `null` — is the one the reader
could not give.

Nothing in the suite caught it: every path the suite asked for was a path the
container does carry. The suite proved the reader can read; it never proved the
reader can say "not there".

## What was changed

**The reader keeps its contract.** One name in the guard:

```js
// test/lib/asar.mjs
if (node === null || node === undefined || node.files !== undefined || node.unpacked === true) return null
```

**The suite holds it.** `test/host-runtime.test.mjs` reads a path the container
does not carry and requires the answer to be `null`:

```js
let missingRead = 'not read'
try {
  missingRead = readAsarFile(container, 'dsh/node_modules/@deepseek-ai/dsh-not-shipped/package.json')
} catch (error) {
  missingRead = `raised: ${String(error?.message ?? error)}`
}
check('a path the container does not carry reads as null', missingRead === null, missingRead === null ? '' : missingRead)
```

The check catches the raise rather than letting it escape, so the failure is
reported as a failed check with the raise's own text beside it.

## The evidence

The check was proved red on the old guard and green on the new one — the same
suite, the same host, the only difference the guard:

```
# before the fix
FAIL  a path the container does not carry reads as null -> raised: Cannot read properties of null (reading 'files')
SUITE CHECKS: 14
FAILED 1 of 14 checks
EXIT=1

# after the fix
ok    a path the container does not carry reads as null
SUITE ARM: the installed host = ran (D:\software\dsh\resources\app.asar)
SUITE CHECKS: 14
ALL CHECKS PASSED (14)
EXIT=0
```

The whole suite, with no environment variable set by hand:

```
  host-runtime.test.mjs    14 checks
  27 test suites, 2179 checks executed

ALL SUITES PASSED (27 suites, 2179 checks)
```

Every arm ran: the python arm measured the host's own interpreter
(`D:\software\dsh\resources\runtime\primary-runtime\dependencies\python\python.exe`),
the java arm the machine's JDK, the go arm the machine's toolchain, and the host
arm the installed container.

## What was not done

* `extractAsarTree()` still raises for a path that is not there. That is
  deliberate: it extracts a tree the caller expects to exist, and a missing tree
  is a broken expectation rather than an answer.
* The reader was not given a second failure mode of its own (a result object
  carrying a reason). The contract it already had — `null` for "not there" —
  was enough; the defect was that it did not keep it.
* The bundle's own shipped code was not touched. The reader lives under `test/`,
  and the module-coverage gate does not measure it, so the health baseline did
  not move.
