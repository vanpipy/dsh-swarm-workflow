# R-29 report — the interpreter the host names

Date: 2026-12-13
Requirement of record: `.agents/requirements/host-runtime-interpreter.md`

## What was wrong

The bundle's compiler-backed provider (`tools/lsp/index.mjs`) runs a real
interpreter over the file it is asked about, and it looked for one in four
places:

```js
// tools/lsp/index.mjs, before this round
env.DSH_PYTHON                        // the explicit setting
runtimeDependencies(process.execPath) // the runtime beside the running node
<home>/.dsh/dsh-runtimes/*            // the interpreter the DSH runtime shipped
python3, python                       // the names on PATH
```

On this machine none of the four names an interpreter that exists, and each
miss had its own reason:

- `DSH_PYTHON` is unset, and a user-scope variable cannot be set for a process
  that is already running.
- the "runtime beside the running node" route fires only under the host's own
  bundled node (`<root>/dependencies/node/bin/node.exe`). The host runs its
  plugins inside the Electron binary, so the exec path's parent is the install
  root, not a `node` directory, and the route answers nothing.
- `<home>/.dsh/dsh-runtimes` holds no runtime here.
- `python3` and `python` on `PATH` are Volta image stubs whose targets are not
  on disk: the names resolve, the files do not exist.

The refusal was named rather than silent, and it was fatal to the arms that
measure:

```
no Python interpreter was found on this machine. Set DSH_PYTHON to one.
Tried: C:\Users\leroy\AppData\Local\Volta\tools\image\python\python.exe, ...
```

The style measurement's compiler oracle refused the python fixtures (17 failed
checks in the style arm), and the Python front end's suite executed 0 checks.

Meanwhile the host ships an interpreter and names it: the runtime payload at
`D:\software\dsh\resources\runtime\primary-runtime` carries
`dependencies\python\python.exe` beside the rest of its tools, and the host
process carries the payload's root in `DSH_PRIMARY_RUNTIME`. The provider never
read that setting, so it searched the PATH while the host's own interpreter sat
two directories from the answer.

## What was changed

**The provider asks the host.** `primaryRuntimePythonCandidates()` offers the
interpreter under the payload the host names:

```js
// tools/lsp/index.mjs
const root = firstNonEmpty(env.DSH_PRIMARY_RUNTIME)
if (root === null) return []
const python = path.join(root, 'dependencies', 'python')
// python.exe, python3.exe, bin/python3, bin/python
```

The four routes it already had are untouched, and the explicit setting still
comes first — a person who chose an interpreter is still asked first.

**The suite finds the host by itself.** `test/lib/host-interpreter.mjs` looks in
the install roots the suite already knows (the same ones that find the host's
packed container) for the runtime payload, adopts it, and says so:

```
HOST RUNTIME: the installed host's payload = D:\software\dsh\resources\runtime\primary-runtime
```

The adoption is in the runner, so every suite inherits it, and in the five arms
that measure a compiler, so a suite run on its own measures one too. It is an
adoption, not a requirement: a machine that names its own interpreter keeps it,
and a machine with neither keeps the refusal.

## The evidence

The host's own process was asked, in the running app: after the change the
plugin's candidate list names the host's payload.

```
candidates ["the host primary runtime:D:\software\dsh\resources\runtime\primary-runtime\dependencies\python\python.exe",
            "the host primary runtime:…\dependencies\python\python3.exe",
            "the host primary runtime:…\dependencies\python\bin\python3",
            "the host primary runtime:…\dependencies\python\bin\python",
            "PATH:python3","PATH:python"]
```

The suite, with no environment variable set at all (`node test/run.mjs`):

```
HOST RUNTIME: the installed host's payload = D:\software\dsh\resources\runtime\primary-runtime
…
  style-check.test.mjs     295 checks
  style-report.test.mjs     23 checks
  lsp-provider.test.mjs     88 checks
  lsp-seam.test.mjs         24 checks
  lsp-python.test.mjs       37 checks
  lsp-java.test.mjs         16 checks
  lsp-go.test.mjs            9 checks
  host-runtime.test.mjs     13 checks
  27 test suites, 2178 checks executed

ALL SUITES PASSED (27 suites, 2178 checks)
```

The arms, one by one, each naming the compiler it measured with:

```
SUITE ARM: python = RAN — the compiler answered for the python fixture
SUITE ARM: java = RAN — the compiler answered for the java fixture
SUITE ARM: the compiler's answers = RAN (D:\software\dsh\resources\runtime\primary-runtime\dependencies\python\python.exe)
SUITE ARM: the Java front end's answers = RAN (C:\Program Files\OpenLogic\jdk-17.0.19.10-hotspot\bin\java.exe)
SUITE ARM: the Go front end's answers = RAN (go)
SUITE ARM: the installed host = ran (D:\software\dsh\resources\app.asar)
```

The suite is green, and every arm in it ran: the runner prints
`ARM SKIPPED, NOT VERIFIED` when any arm was skipped, and it did not.

## What was not done

* The provider does not look for the host's install layout. A plugin that
  guesses where the host was installed breaks when the host moves; the suite may
  guess, because the suite is the thing that finds the host.
* The bundle was not re-packed into a tarball and not re-installed into the
  profile. The change is in the linked plugin's own source tree, and the running
  app re-imports it when the profile's patch file is touched — which is how the
  host's own process was asked the question above.
* The Java and Go toolchains are the machine's, not the host's: a JDK at
  `C:\Program Files\OpenLogic\jdk-17.0.19.10-hotspot` and a Go toolchain at
  `C:\Program Files\Go`. The host ships no JDK and no Go toolchain, so those two
  front ends answer only where the machine carries one. Python is the front end
  the host itself supplies, and this round is what makes it answer inside the
  app.
