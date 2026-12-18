# Local install of dsh-swarm-workflow in the DSH desktop profile — the published package

Date: 2026-12-12
Work item: local install (user request "please finish the local install")

## Context

The desktop profile (`C:\Users\leroy\.dsh\profiles\desktop` — the profile the live host
runs, named in the command line of the DSH desktop host process) still carried the plugin as
a development link: the manifest read `dsh-swarm-workflow: link:D:/project/dsh-plugins/dsh-swarm-workflow`
and `node_modules\dsh-swarm-workflow` was a junction to the working tree. That was the
arrangement of the 2026-12-06 decision record, and that record says what it costs:
"The profile no longer proves that the published package works. It will again when the branch
is pushed and the tarball path is retaken."

The branch was pushed (`ecfdb5f`, the r23 round), so the tarball path could be retaken.

## Options

1. **Re-affirm the development link** (`pnpm add link:D:/project/dsh-plugins/dsh-swarm-workflow`).
   Instant and offline, but it proves nothing about the published artifact: the profile never
   consumes the `files` allowlist, and the local app would keep running whatever sits in the
   working tree.
2. **Install the pushed source as a real package, at a pinned commit**
   (`pnpm add github:vanpipy/dsh-swarm-workflow#<commit>`). Honours the `files` allowlist,
   resolves to the tarball of an exact commit, and is what the host plugin manager itself
   does for an on-demand install. The README says to pin the commit yourself when you install.
3. Leave the profile untouched and report only. Rejected: the request was to install.

## Choice

Option 2, pinned to commit `6a8e83cf782676947eefde55de946f72343e275b`.

Reason: the request was to finish the install, and the install's own acceptance is the one
the 2026-11-26 record set — "The installed copy is self-consistent". A link cannot be
self-consistent with a published package, so the link had to go and the package had to come
in its place.

## What the install found

The first installed copy was the published package at `ecfdb5f`, and its own suite failed
one check:

```
FAILED: the root resolution finds the workspace it runs in (null vs C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow)
1 of 19 SUITE(S) FAILED (1938 checks executed)
```

The check (`test/swarm-graph.test.mjs`) called `resolveRoot(undefined)` from the directory
the suite happens to run in, and required the answer to be that directory. It passed in the
checkout because the repository holds a `.agents/` directory — and it failed in the installed
copy because the package ships no `.agents/` (the `files` allowlist excludes it). The check
was asserting a property of the checkout, not of the tool.

The tool's contract is narrower and is what `tools/task-graph/index.mjs` implements: the
workspace root is the nearest directory that holds a `.agents/`, and a package directory is
not one. The runtime reads the *user's* workspace (`derive.mjs` resolves the root it was
given, and a missing `.agents/` is a degraded answer, never a crash), so nothing in the
plugin needs its own `.agents/`.

## The fix

Commit `6a8e83c` ("fix(test): the root resolution is proved against a workspace the suite
owns") keeps the check and its teeth, and makes the proof independent of the checkout: the
suite now resolves from a nested directory of the fixture workspace it owns and requires that
workspace back. A resolver that answers with the current directory instead of the nearest
`.agents/` ancestor fails the check — the red proof: with `hasSwarm` mutated to accept every
directory, the check fails with
`C:\Users\leroy\AppData\Local\Temp\swarm-graph-OyBtXh\.agents\reports vs C:\Users\leroy\AppData\Local\Temp\swarm-graph-OyBtXh`
(the scratch copy the mutation ran in was deleted afterwards).

## Evidence

- The profile's own files were backed up before the install:
  `C:\Users\leroy\AppData\Local\Temp\dsh-profile-backup-20261212-125209`
  (`package.json.bak`, `pnpm-lock.yaml.bak`, `cordis.patch.yml.bak`).
- `pnpm add github:vanpipy/dsh-swarm-workflow#6a8e83cf782676947eefde55de946f72343e275b`
  exited 0 (`Done in 4.1s`, `+ dsh-swarm-workflow 2.0.0`).
- `node_modules/dsh-swarm-workflow` is a real directory now (Attributes `Directory`, no
  ReparsePoint) — the junction is gone.
- The manifest reads
  `github:vanpipy/dsh-swarm-workflow#6a8e83cf782676947eefde55de946f72343e275b`; the
  lockfile pins
  `https://codeload.github.com/vanpipy/dsh-swarm-workflow/tar.gz/6a8e83cf782676947eefde55de946f72343e275b`
  with the tarball's `sha512` integrity.
- The other three dependencies resolve exactly as they did before the install:
  `@deepseek-ai/dsh-lsp@0.2.1-rc.5`, `billion-context@0.1.219`,
  `graph-memory@…/5841b1987c3967998818764c9d4238add5f3aa7c` — the same entries, before and
  after.
- `cordis.patch.yml` is byte-identical to the backup (SHA256 equal).
- The installed copy is self-consistent: `node test/run.mjs` from
  `…\profiles\desktop\node_modules\dsh-swarm-workflow` → **19 test suites, 1938 checks
  executed, ALL SUITES PASSED**, exit 0. The working tree's own suite is green at the same
  count.
- The commit was pushed: `ecfdb5f..6a8e83c  main -> main`.

## Consequences

- The desktop profile now runs the published artifact, not the working tree. Later workspace
  edits are not live until the package is reinstalled.
- The host process that started at 10:43:28 loaded the bundle from the old link path, and
  it did so before the r23 commit — so the style measurement that reads the compiler is in
  the installed package but not in the running process. Restarting the DSH app is what makes
  the installed code live; the app cannot restart itself while a session is in it.

## Switch back to the development link

```
cd C:\Users\leroy\.dsh\profiles\desktop
"D:\software\dsh\resources\runtime\primary-runtime\dependencies\node\bin\node.exe" `
  "D:\software\dsh\resources\runtime\primary-runtime\dependencies\pnpm\bin\pnpm.mjs" `
  add "link:D:/project/dsh-plugins/dsh-swarm-workflow"
```

The `--force` of the 2026-11-26 record still applies when the manifest and the lockfile are
restored by hand: without it pnpm answers "Already up to date" and leaves the checkout in
`node_modules`, so the manifest claims the published package while the directory is still
the checkout.
