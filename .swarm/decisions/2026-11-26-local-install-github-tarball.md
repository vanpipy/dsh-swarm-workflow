# Local install of dsh-swarm-workflow in the DSH desktop profile

Date: 2026-11-26
Work item: local install (user request "请重新安装到本地")

## Context

The fix round was committed and pushed (`6a09345b6f62dff095093a8df6e0fa3ee0b77cf2`, `main`,
remote `https://github.com/vanpipy/dsh-swarm-workflow.git`). The desktop profile still carried the
plugin as a development link (`node_modules/dsh-swarm-workflow` was a junction to
`D:\project\dsh-plugins\dsh-swarm-workflow`), the residue of an earlier failed
`pnpm add github:vanpipy/dsh-swarm-workflow` (plugin-manager log `operation-0F7j9I`).

## Options

1. **Re-affirm the development link** (`pnpm add link:D:/project/dsh-plugins/dsh-swarm-workflow`).
   Instant and offline, but it is not an install of the published artifact: the profile never
   consumes the `files` allowlist that the fix round corrected, and the local app would keep
   running whatever happens to sit in the working tree.
2. **Install the pushed source as a real package** (`pnpm add github:vanpipy/dsh-swarm-workflow`).
   Resolves to the pushed commit through the npm registry tarball endpoint, honours the `files`
   allowlist, and is what the host plugin manager itself does for an on-demand install.
3. Leave the profile untouched and report only. Rejected: the request was to install.

## Choice

Option 2. The profile dependency is now `github:vanpipy/dsh-swarm-workflow`, resolved to the
tarball of commit `6a09345b6f62dff095093a8df6e0fa3ee0b77cf2`.

Reason: the request followed a push and asked for a local install; the plugin's own packaging
(`files` allowlist) only matters for a packed install, and the previous GitHub attempt had failed,
which is why the profile had silently fallen back to a link.

## Evidence

- `pnpm add` exited 0 (`Done in 7.1s`), `+ dsh-swarm-workflow 2.0.0`.
- `node_modules/dsh-swarm-workflow` is a real directory now (no junction); the manifest diff
  against the backup shows exactly one changed line (the dependency specifier).
- `pnpm-lock.yaml` pins
  `https://codeload.github.com/vanpipy/dsh-swarm-workflow/tar.gz/6a09345b6f62dff095093a8df6e0fa3ee0b77cf2`.
- All 165 packed files are byte-identical to the committed blobs of `6a09345` (the two excluded
  files are `.gitattributes` and `.gitignore`). The only difference against the working tree is
  line endings: `core.autocrlf=true` gives the checkout CRLF, the tarball carries the LF blobs.
- The installed copy is self-consistent: `node tools/check-policy.mjs --self` → CLEAN
  (27 passed, 0 failed, 2 skipped by design); `node test/run.mjs` → ALL SUITES PASSED
  (8 suites, 667 checks).
- `cordis.patch.yml` is unchanged; `dsh.profile.bundles` still lists `dsh-swarm-workflow`.

## Consequences

- The desktop profile now runs the published artifact, not the working tree. Later workspace
  edits are not live until the package is reinstalled.
- The host process that started at 11:50:54 loaded the plugin from the previous link path; the
  bytes are identical, so behaviour does not change. A restart of the DSH app makes the host
  resolve the package from its installed location.

## Switch back to the development link

```
cd C:\Users\leroy\.dsh\profiles\desktop
"D:\software\dsh\resources\runtime\primary-runtime\dependencies\node\bin\node.exe" `
  "D:\software\dsh\resources\runtime\primary-runtime\dependencies\pnpm\bin\pnpm.mjs" `
  add "link:D:/project/dsh-plugins/dsh-swarm-workflow"
```

Rollback of the manifest and lockfile — the **live** profile's own copies, not a backup. A
backup restores an older **commit of the plugin**: the backup of 2026-11-26 11:52:34 pins
`6a09345`, and the one of 2026-11-26 14:32:30 pins `6a09345` as well, while the profile that is
live now pins a later commit. Read the commit in `pnpm-lock.yaml` before you restore anything.

```
cd C:\Users\leroy\.dsh\profiles\desktop
pnpm install --frozen-lockfile --force
```

The `--force` is part of the procedure: without it pnpm answers "Already up to date" and leaves
the checkout's junction in `node_modules`, so the manifest claims the published package while the
directory is still the checkout — a fork the manifest cannot see. Deleting `node_modules` first
is the alternative.
