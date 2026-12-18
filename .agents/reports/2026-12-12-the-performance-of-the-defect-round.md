# Report — the performance of the defect round

Date: 2026-12-12
Work item: `style-lsp-defect-fixes` (round r24, closed at `a05f26e`)
Instrument: `.agents/tools/perf-compare.mjs`

## The question

The r24 round made the style measurement and the LSP provider do more: the Python front
end follows the imports and the re-exports, the Java front end crosses the packages and
answers a whole package from one question, the Go front end loads the importing packages,
the report carries a `refused` list, and the walk no longer visits the noise directories.
Every one of those costs something. The question is what the round cost, and where.

## The two builds

- **BEFORE** — the build the host was running: the profile pinned
  `github:vanpipy/dsh-swarm-workflow#6a8e83c` ("fix(test): the root resolution is proved
  against a workspace the suite owns"), extracted with `git archive 6a8e83c` into
  `%TEMP%\dsh-perf-before`.
- **AFTER** — the build now installed in the profile: the working tree at `a05f26e`,
  packed with `npm pack` and installed with `pnpm add`. Its 75 shipped files are byte
  identical to the working tree (the only files not shipped are `.gitattributes` and
  `.gitignore`).

Both sides run the same targets on the same machine, alternating build by build within
each repetition, so a slow moment on the machine hits both sides equally. The CLI
numbers are the WHOLE process (node's start-up included); the provider numbers are the
in-process query latency, five repetitions for the Python arms and three for the Java
and Go arms.

## The numbers

| measurement | BEFORE (median) | AFTER (median) | AFTER / BEFORE |
| --- | --- | --- | --- |
| the style tool over the whole swarm-lab tree | 72 736 ms | 14 659 ms | **0.20x — 5.0x faster** |
| the style tool over the javago fixture | 7 112 ms | 3 615 ms | **0.51x — 2.0x faster** |
| the provider: `goToDefinition` on the Python use site | 89 ms | 101 ms | 1.13x — 12 ms slower |
| the provider: `findReferences` on the Python definition | 82 ms | 126 ms | 1.53x — 44 ms slower |
| the provider: `goToDefinition` across the Java packages | 1 227 ms | 1 298 ms | 1.06x — 71 ms slower |
| the provider: `findReferences` on the Go declaration | 234 ms | 289 ms | 1.24x — 55 ms slower |

The spread is tight on every row: the min and the max sit within 8 % of the median on
the CLI rows and within 15 % on the provider rows, so the ordering is not an artefact of
one lucky run.

## The reading

- **THE TOOL IS FASTER BECAUSE IT MEASURES LESS, ON PURPOSE.** The walk's skip list
  (D3) keeps `__pycache__`, `.venv`, `.git`, `node_modules`, `.pytest_cache` and the
  `.pyc` files out of the report: the lab tree went from 638 measured files to 112. The
  Java arm also stopped asking the compiler once per file and asks once per package
  (4 772 ms → 1 573 ms for a package of three). Both are the changes the round asked
  for, and the report still says what it did not measure — the speed is bought by
  measuring a smaller tree, not by doing less per file.
- **THE PROVIDER PAYS FOR THE ANSWERS THAT USED TO BE WRONG.** The Python front end
  walks the workspace to build its module table, so a name can be found wherever it
  lives: +12 ms for a definition, +44 ms for a reference set that now reaches the test
  use sites through the re-export. The Go front end loads the importing packages: +55 ms
  for a reference set that now crosses the package boundary. The Java arm is nearly
  unchanged (+71 ms on a query that is dominated by javac's own start-up), because
  crossing the packages is a source-path change, not extra work.
- **THE PROVIDER'S NUMBERS ARE THE SAME ORDER OF MAGNITUDE AS THE ANSWERS' COST.** The
  Python arms are under 150 ms; the Java arm is over a second because the compiler
  starts up for the question.

## What this measurement does not say

- The samples are small (three repetitions for the CLI and the Java and Go arms, five
  for the Python arms) and the machine's load was not pinned; the numbers are a
  comparison, not a benchmark.
- The speed-up is partly "it measures fewer files" — that is the design (D3), and a
  reader who wants the old cost should read the BEFORE row.
- The provider's latency was measured in-process, with the module already loaded. A
  cold first query in a fresh host process pays the module load on top.
- Nothing here measures the host's own load time (the prompt rendering, the tool
  registration): the plugin's runtime surfaces were not part of this round.

## The reinstall this measurement came with

The profile's dependency is now
`file:C:/Users/leroy/.dsh/packages/dsh-swarm-workflow-2.0.0.tgz` — the packed working
tree, installed with `pnpm add`, so the host loads the bytes this measurement timed.
The profile's `package.json` changed by exactly one line and the lock points at the
durable tarball, not at `%TEMP%`. The backup of the previous manifest is in
`%TEMP%\dsh-profile-backup-20261212-164600`. To go back to the published build:

```powershell
cd C:\Users\leroy\.dsh\profiles\desktop
& "D:\software\dsh\resources\runtime\primary-runtime\dependencies\node\bin\node.exe" `
  "D:\software\dsh\resources\runtime\primary-runtime\dependencies\pnpm\bin\pnpm.mjs" `
  add "github:vanpipy/dsh-swarm-workflow#6a8e83cf782676947eefde55de946f72343e275b"
```

The host process was already running when the package was replaced, so the new bytes
reach the session on the next restart of the application.
