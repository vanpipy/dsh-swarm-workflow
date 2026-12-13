# R-29 — the interpreter the host names

Status: CLOSED (2026-12-13) — the close section is at the end of this file

## The failure this answers

The bundle's compiler-backed provider asks a real compiler, and it looked for the
interpreter in four places:

```js
// tools/lsp/index.mjs, before this round
env.DSH_PYTHON                       // the explicit setting
runtimeDependencies(process.execPath) // the runtime beside the running node
<home>/.dsh/dsh-runtimes/*           // the interpreter the DSH runtime shipped
python3, python                      // the names on PATH
```

None of the four names an interpreter on this machine, and each of the four had
a reason:

- `DSH_PYTHON` is unset, and the user-scope variable cannot be set for a
  process that is already running — the desktop host was started before any
  such variable existed.
- the "runtime beside the running node" route only fires when the process runs
  under the host's own bundled node (`<root>/dependencies/node/bin/node.exe`).
  The host runs its plugins inside the Electron binary
  (`D:\software\dsh\DeepSeek Harness.exe`), so `path.dirname` of the exec path
  is the install root, not a `node` directory, and the route answers nothing.
- `<home>/.dsh/dsh-runtimes` holds no runtime on this machine.
- `python3` and `python` on `PATH` are Volta image stubs whose targets are not
  on disk, so the names resolve and the files do not exist.

The failure was named, never silent, and it was fatal to the arms:

```
no Python interpreter was found on this machine. Set DSH_PYTHON to one.
Tried: C:\Users\leroy\AppData\Local\Volta\tools\image\python\python.exe, ...
```

The style measurement and the Python front end therefore never ran here: the
style arm failed 17 checks, and the Python front end's suite ran 0 checks. Both
were refusals to measure, not measurements.

Meanwhile the host ships an interpreter and names it. The host's runtime payload
lives at `D:\software\dsh\resources\runtime\primary-runtime`, the interpreter
sits beside the rest of its tools at
`...\primary-runtime\dependencies\python\python.exe`, and the host process
carries the payload's root in `DSH_PRIMARY_RUNTIME`. The provider never read
that setting, so it searched a directory the host never uses while the host's
own interpreter sat two directories away.

## R-29-1 — the provider asks the host where its interpreter is

**Requirement.** The provider must offer the interpreter the host names, and
must keep every candidate it already offered.

**The candidates, in the order they are tried.**

| the candidate | where it comes from |
| --- | --- |
| `DSH_PYTHON` | the explicit setting — a person who set it meant it |
| the runtime beside the running node | `<exec path>/../../dependencies/python`, for a process that runs under the host's bundled node |
| **the runtime the host names** | **`DSH_PRIMARY_RUNTIME` → `dependencies/python/{python.exe,python3.exe,bin/python3,bin/python}`** |
| the interpreter the DSH runtime shipped | `<home>/.dsh/dsh-runtimes/*/dependencies/python` |
| the names on `PATH` | `python3`, `python` — a name on `PATH` is a promise the machine may not keep |

**Check.** `test/lsp-provider.test.mjs` reads the candidate list the host's
setting produces, for every layout the payload may use, and reads what a host
that names no runtime produces. The host's own process is checked too: the
provider's candidates, read out of the running app, name the host's payload.

## R-29-2 — the suite finds the host's interpreter by itself

**Requirement.** The repository's own suite must measure the compiler-backed
arms on the installed host without a hand-set environment variable, and must
say which interpreter it used.

**Check.** `test/lib/host-interpreter.mjs` looks in the install roots the suite
already knows (the same ones that find the host's packed container) for the
runtime payload and adopts it, and `test/run.mjs` reports the adoption before
it spawns a suite. `node test/run.mjs` on the installed host runs the style arm
and the Python front end with no `DSH_PYTHON` and no `DSH_PRIMARY_RUNTIME` set.

## R-29-3 — the arms measure instead of refusing

**Requirement.** The style measurement and the Python front end must run
against a real compiler on the installed host.

**Check.** The style arm reports `SUITE ARM: python = RAN — the compiler
answered for the python fixture` and executes 295 checks; the provider arm
reports `SUITE ARM: the compiler's answers = RAN (…\dependencies\python\python.exe)`
and the Python front end's suite executes 37 checks. A machine with no
interpreter keeps the refusal: the provider's own "no interpreter" scenario
offers an empty candidate list, so the named failure is still exercised on
every machine.

## Close (2026-12-13)

- R-29-1 met: the provider reads the host's `DSH_PRIMARY_RUNTIME` and offers the
  interpreter under that payload; the four candidate routes it already had are
  untouched, and the explicit setting still comes first.
- R-29-2 met: `node test/run.mjs` with no environment variable adopts the host's
  payload by itself and says so (`HOST RUNTIME: the installed host's payload = …`).
- R-29-3 met: the whole suite is green — 27 suites, 2 178 checks, exit 0 — and
  the arms that measure a compiler measured one.
- Residual: the provider asks the host for the payload and does not look for the
  host's install layout, because a plugin that guesses an install path is a
  plugin that breaks when the host moves; the suite may guess, because the suite
  is the thing that finds the host.
