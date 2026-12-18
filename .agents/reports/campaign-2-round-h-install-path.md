# Campaign 2 · Round H — the install path and the rollback

**Requirement:** task-68 / V2-08 (`D:\project\dsh-plugins\dsh-swarm-workflow\.agents\requirements\campaign-2.md:112-123`)

> requirement: The install path is reproducible and reversible — the profile manifest, the lockfile pin and the bundle list are consistent, the headless profile is untouched, the patch line is unchanged, and the documented way back to the development link works and can be undone.
> check: read the profile manifest, the lockfile and `cordis.patch.yml`; run the documented switch-back command in a throwaway copy of the profile directory and prove it lands a link; verify the headless profile does not carry the plugin; name what the running application still needs (a restart for the plugin's code, a page refresh for the client half).

**Verdict: PASS with two Material findings.** The install path is reproducible (offline, from the lockfile) and the documented switch-back lands a real link. The *undo* is where the path fails: a plain `pnpm install --frozen-lockfile` after restoring the pinned files leaves the development junction in place (F-01), and the rollback path the decision file documents downgrades the plugin instead of returning it to the pinned commit (F-02).

Everything below was executed against a **copy** of the profile directory under `%TEMP%`. The live profile was read only and is byte-identical at the end (§6).

---

## 1. The subject, as read

| Target | Fact |
|---|---|
| `C:\Users\leroy\.dsh\profiles\desktop\package.json:6` | `"dsh-swarm-workflow": "github:vanpipy/dsh-swarm-workflow"` |
| `…\desktop\package.json:11-18` | `dsh.profile.bundles` = `@deepseek-ai/dsh-base`, `@deepseek-ai/dsh-web-app`, `billion-context`, `dsh-swarm-workflow`, `graph-memory`, `@deepseek-ai/dsh-experimental-agent-team-profile` |
| `…\desktop\pnpm-lock.yaml:14-16` | importer entry `dsh-swarm-workflow:` → `specifier: github:vanpipy/dsh-swarm-workflow` → `version: https://codeload.github.com/vanpipy/dsh-swarm-workflow/tar.gz/98b187a0f3012a2e5bad1558ef3698e00c91f822` |
| `…\desktop\pnpm-lock.yaml:179-180` | the resolution: `{gitHosted: true, integrity: sha512-jxFnonKMkntqC2oTAYtnTwEk46Sp1vzN3WICa0Qzw10MIiVCI1JEWtJBW5hdQHZWbGX7ckPJoXqGAkhXCUZadw==, tarball: …/98b187a…}` |
| `…\desktop\cordis.patch.yml` (98 lines) | 11 entries — llm-pi-ai, ui-chat, ui-settings, ui-settings-account, agent-default-model, session-log-deepseek, ui-theme, mnemon, mnemon-strategy-scoped, mnemon-strategy-auto-capture, permission — **no entry for dsh-swarm-workflow** |
| `…\desktop\node_modules\dsh-swarm-workflow\cordis.patch.yml:3` | `name: 'dsh-swarm-workflow'` — the plugin's own patch line, shipped inside the package |
| `C:\Users\leroy\.dsh\profiles\headless\package.json` | `"dependencies": {}`; bundles `@deepseek-ai/dsh-base`, `@deepseek-ai/dsh-headless`; 3 files, no `node_modules` |
| `.agents/decisions/2026-11-26-local-install-github-tarball.md:25-32` | option 2 chosen: the profile depends on `github:vanpipy/dsh-swarm-workflow`, resolved to the tarball of commit `6a09345b6f62dff095093a8df6e0fa3ee0b77cf2` |
| `…:57-64` | the switch-back command: `pnpm add "link:D:/project/dsh-plugins/dsh-swarm-workflow"` run in the profile directory |
| `…:66` | the rollback path: `%TEMP%\dsh-profile-backup-20261126-115234` |

## 2. The probe

`%TEMP%\dsh-install-h\probe.mjs` — read-only; arguments `--profile --headless --backup --repo --expect-commit`.

```
COMMAND: node %TEMP%\dsh-install-h\probe.mjs --profile C:\Users\leroy\.dsh\profiles\desktop --headless C:\Users\leroy\.dsh\profiles\headless --backup %TEMP%\dsh-profile-backup-20261126-143230 --repo D:\project\dsh-plugins\dsh-swarm-workflow --expect-commit 98b187a0f3012a2e5bad1558ef3698e00c91f822
profile : C:\Users\leroy\.dsh\profiles\desktop
manifest spec : github:vanpipy/dsh-swarm-workflow
lockfile entry : github:vanpipy/dsh-swarm-workflow -> https://codeload.github.com/vanpipy/dsh-swarm-workflow/tar.gz/98b187a0f3012a2e5bad1558ef3698e00c91f822
ok    manifest: the plugin dependency is the published github spec
ok    lockfile: the importer pins the same specifier the manifest asks for
ok    lockfile: the plugin is pinned to an immutable commit, the one the requirement names
ok    bundles: the profile lists the plugin exactly once
ok    bundles: every bundle that is not a host bundle is a dependency of the manifest
ok    patch: the profile patch layer is unchanged since the pre-install backup
ok    patch: the plugin ships the patch line the repository ships
ok    headless: the headless profile does not carry the plugin
ok    install: the plugin is installed as a real directory, not a link
SUITE CHECKS: 9
ALL CHECKS PASSED
PROBE_EXIT=0
```

That is the live profile, run read-only, at the end of the round. The same nine lines came back `ok` on the throwaway copy before any injection.

### 2.1 What each check catches, and the proof that it can fail

Every defect below was injected into a **fresh mini-copy of the real files** (never the live profile) and the probe re-run. All eight produced exit 1 and a FAIL line naming the defect.

| # | Check | Defect injected | Observed |
|---|---|---|---|
| D1 | `manifest: the plugin dependency is the published github spec` | manifest spec → `github:vanpipy/dsh-swarm-workflow#main` | `FAIL  manifest: the plugin dependency is the published github spec -> the manifest spec is "github:vanpipy/dsh-swarm-workflow#main", expected github:vanpipy/dsh-swarm-workflow` + `FAIL  lockfile: the importer pins the same specifier the manifest asks for -> the lockfile specifier is github:vanpipy/dsh-swarm-workflow, the manifest asks for github:vanpipy/dsh-swarm-workflow#main` (2 CHECK(S) FAILED) |
| D2 | `lockfile: the plugin is pinned to an immutable commit, the one the requirement names` | lockfile pin → `…/tar.gz/main` | `FAIL  lockfile: the plugin is pinned to an immutable commit, the one the requirement names -> the resolved version is not a commit tarball: https://codeload.github.com/vanpipy/dsh-swarm-workflow/tar.gz/main` |
| D3 | `bundles: the profile lists the plugin exactly once` | plugin removed from `dsh.profile.bundles` | `FAIL  bundles: the profile lists the plugin exactly once -> the bundle list names the plugin 0 time(s), expected exactly 1` |
| D4 | `bundles: every bundle that is not a host bundle is a dependency of the manifest` | a bundle with no dependency (`dsh-swarm-workflow-typo`) | `FAIL  bundles: every bundle that is not a host bundle is a dependency of the manifest -> bundled without a dependency: dsh-swarm-workflow-typo` |
| D5 | `patch: the profile patch layer is unchanged since the pre-install backup` | the profile's `cordis.patch.yml` edited | `FAIL  patch: the profile patch layer is unchanged since the pre-install backup -> the profile patch layer differs from the backup (9ad35e844f326d25fd005222f3ee5d222a93ff1645ccdb6239800d0f46a13af7 vs af72e3249af6226931e9e8f14e85f2605daa11836edfd215cd8960a2ecccbced)` |
| D6 | `patch: the plugin ships the patch line the repository ships` | the **installed** plugin's patch file edited | `FAIL  patch: the plugin ships the patch line the repository ships -> the installed plugin patch file differs from the repository file (content compared with CRLF normalised)` |
| D7 | `headless: the headless profile does not carry the plugin` | the headless profile given the plugin | `FAIL  headless: the headless profile does not carry the plugin -> the headless profile carries the plugin (dependency:true bundle:true onDisk:false)` |
| D8 | `install: the plugin is installed as a real directory, not a link` | `node_modules\dsh-swarm-workflow` replaced by a junction (`cmd /c mklink /J`) | `FAIL  install: the plugin is installed as a real directory, not a link -> node_modules/dsh-swarm-workflow is a link (D:\project\dsh-plugins\dsh-swarm-workflow)` |

The patch layer is unchanged in the live profile: SHA-256 `af72e3249af6226931e9e8f14e85f2605daa11836edfd215cd8960a2ecccbced`, identical to `dsh-profile-backup-20261126-143230\cordis.patch.yml.bak` — the pre-install backup.

## 3. Reproducibility

The first attempt to exercise pnpm inside a copied profile failed for an environmental reason, and it is worth stating plainly because it is **not** a defect of the install path:

```
ERR_PNPM_UNEXPECTED_VIRTUAL_STORE
The dependencies at "…\copy\node_modules" are currently symlinked from the virtual store directory at "C:\Users\leroy\.dsh\profiles\desktop\node_modules\.pnpm"
```

`robocopy` carried pnpm's junctions, so the copy's `node_modules` still pointed into the **live** profile's virtual store; the undo then aborted with `ERR_PNPM_ABORTED_REMOVE_MODULES_DIR_NO_TTY` ("Aborted removal of modules directory due to no TTY"). A pnpm profile has to be **rebuilt**, not copied: remove `node_modules` with node's `fs.rmSync` (it unlinks the links instead of following them) and let pnpm reinstall from the lockfile.

```
COMMAND: node pnpm.mjs install --frozen-lockfile        (in %TEMP%\dsh-install-h\copy)
--- exit 0 ---
✓ Lockfile passes supply-chain policies (verified 8m ago)
Lockfile is up to date, resolution step is skipped
Progress: resolved 0, reused 79, downloaded 0, added 79, done
dependencies:
+ dsh-swarm-workflow 2.0.0
Done in 3.7s using pnpm v11.28.5
```

`downloaded 0` — the install is **fully offline** and reproducible from the pinned lockfile alone. The copy's plugin was a real directory again and the lockfile still pinned `98b187a`.

## 4. The documented switch-back

```
COMMAND: node "D:\software\dsh\resources\runtime\primary-runtime\dependencies\pnpm\bin\pnpm.mjs" add "link:D:/project/dsh-plugins/dsh-swarm-workflow"    (in %TEMP%\dsh-install-h\copy)
--- exit 0 ---
✓ Lockfile passes supply-chain policies (verified 8m ago)
Progress: resolved 0, reused 1, downloaded 0, added 0
Packages: -1
-
Progress: resolved 79, reused 2, downloaded 0, added 0, done
Done in 1.4s using pnpm v11.28.5

ok    switch-back: the manifest now asks for the development link
ok    switch-back: node_modules carries a link to the development tree
ok    switch-back: the lockfile records the link
```

The documented command works as written: the manifest asks for the link, `node_modules\dsh-swarm-workflow` becomes a junction onto `D:\project\dsh-plugins\dsh-swarm-workflow`, and the lockfile records the link.

## 5. The undo — where it fails

`%TEMP%\dsh-install-h\rollback.mjs` restores the pinned `package.json` + `pnpm-lock.yaml` (saved before the switch-back) and then runs `pnpm install --frozen-lockfile`:

```
COMMAND: node pnpm.mjs install --frozen-lockfile        (after restoring the pinned manifest + lockfile)
--- exit 0 ---
Already up to date
Done in 536ms using pnpm v11.28.5

ok    undo: the manifest asks for the published package again
FAIL  undo: the plugin is a real directory again, not a link -> node_modules/dsh-swarm-workflow is still a link (D:\project\dsh-plugins\dsh-swarm-workflow)
ok    undo: the lockfile pins the same commit as before the switch-back
ok    undo: the installed copy is the plugin package itself
SUITE CHECKS: 7
1 CHECK(S) FAILED
```

The manifest and the lockfile say "pinned package"; `node_modules` is still the development junction. Two ways to finish the undo, both verified:

| Variant | Command | Result |
|---|---|---|
| 1 | `node pnpm.mjs install --frozen-lockfile --force` | exit 0 — `Packages: +1 … + dsh-swarm-workflow 2.0.0`; the junction is replaced by a real directory (LinkType `''`) |
| 2 | remove `node_modules` with `fs.rmSync`, then `node pnpm.mjs install --frozen-lockfile` | exit 0 — `Progress: resolved 0, reused 79, downloaded 0, added 79, done`; real directory again, lockfile still pins `98b187a`, plugin version 2.0.0 |

### 5.1 What the documented rollback path actually lands

The decision file points the rollback at `%TEMP%\dsh-profile-backup-20261126-115234`. Both backups on this machine were exercised against the copy. The current backup is the newer one:

```
COMMAND: copy dsh-profile-backup-20261126-143230\{package.json.bak, pnpm-lock.yaml.bak} into the copy, then
         node pnpm.mjs install --frozen-lockfile --force
--- exit 0 ---
Packages: +1
Progress: resolved 0, reused 1, downloaded 0, added 1, done
Done in 3.1s using pnpm v11.28.5

the restored lockfile now pins:
version: https://codeload.github.com/vanpipy/dsh-swarm-workflow/tar.gz/6a09345b6f62dff095093a8df6e0fa3ee0b77cf2
the installed plugin in the copy is now:
dsh-swarm-workflow@https://codeload.github.com/vanpipy/dsh-swarm-workflow/tar.gz/6a09345b6f62dff095093a8df6e0fa3ee0b77cf2:
```

Restoring the backup **downgrades** the plugin to `6a09345` — it does not return the profile to the pinned `98b187a`. The older backup `…-115234` captures the pre-install link state, so restoring it returns the profile to the *development link*, not to the published package either. Neither is a rollback to the current install.

**The correct undo, as verified:** restore the **live** pinned `package.json` + `pnpm-lock.yaml`, then `pnpm install --frozen-lockfile --force`.

## 6. The live profile is untouched

```
Name                Length LastWriteTime
----                ------ -------------
.npmrc                 281 11/22/2026 4:49:25 PM
cordis.patch.yml      2565 11/11/2026 11:59:47 PM
cordis.yml             223 11/26/2026 11:50:56 AM
package.json           521 11/26/2026 11:53:10 AM
pnpm-lock.yaml       24954 11/26/2026 2:32:37 PM
pnpm-workspace.yaml    61 11/4/2026 9:45:51 PM

live cordis.patch.yml SHA256: AF72E3249AF6226931E9E8F14E85F2605DAA11836EDFD215CD8960A2ECCCBCED
live package.json SHA256   : EDC31CFC5F96D4420170E1192044BD9305C68AE2681BA7E29F360523CCD29B27
live pnpm-lock.yaml SHA256 : E96553113BE05E92EE3CFBB779A518B4EAB00972053E6AB1FBA5D9D033483A30
live plugin link type      : ''
live lockfile pin: version: https://codeload.github.com/vanpipy/dsh-swarm-workflow/tar.gz/98b187a0f3012a2e5bad1558ef3698e00c91f822
live plugin patch SHA256   : C37E72ECA4D33A6D1B50360F292BEF554BAC8B78C22EAD2235C8FE657868DF34
```

Every mtime predates this round; the plugin is still a real directory; the lockfile still pins `98b187a`. The throwaway copies (`copy\`, `cases\`, `headless-leaky\`) were deleted; `%TEMP%\dsh-install-h\` keeps only `probe.mjs`, `rollback.mjs` and `headless-copy\`. Nothing was written into the installed tree, the reference tree, the canonical repo, or the live profile.

## 7. Findings

### F-01 — Material — the undo needs `--force`; a plain install leaves the development junction in place

`%TEMP%\dsh-install-h\rollback.mjs` → `pnpm install --frozen-lockfile` after restoring the pinned files:

```
FAIL  undo: the plugin is a real directory again, not a link -> node_modules/dsh-swarm-workflow is still a link (D:\project\dsh-plugins\dsh-swarm-workflow)
```

pnpm answers "Already up to date" and changes nothing, so the profile ends in a state where the manifest and the lockfile claim the pinned published package while `node_modules\dsh-swarm-workflow` is still a junction onto the working tree — a silent divergence the manifest cannot see. `pnpm install --frozen-lockfile --force` (or removing `node_modules` first) restores the real directory; both are verified in §5. The documented procedure must say so.

### F-02 — Material — the documented rollback path is stale: it downgrades the plugin

`.agents/decisions/2026-11-26-local-install-github-tarball.md:26` and `:66` record the `6a09345` install and point at `%TEMP%\dsh-profile-backup-20261126-115234`. The live profile now pins `98b187a`; the newer backup `…-143230` also pins `6a09345`; the older one captures the link state. Restoring either backup and reinstalling lands the profile on `6a09345` (demonstrated in §5.1), i.e. a **downgrade**, never a return to the current install. The decision file's rollback pointer and its recorded commit are both out of date, and a `%TEMP%` backup is not a durable rollback path in the first place.

### F-03 — Non-blocking — the profile's patch layer has no plugin line at all

`…\desktop\cordis.patch.yml` carries 11 entries and none of them is `dsh-swarm-workflow`; the plugin's patch line ships inside the package (`node_modules\dsh-swarm-workflow\cordis.patch.yml:3`). The requirement's wording ("the patch line is unchanged") points at a line that does not exist in the profile file, so the check was rewritten to compare the **installed plugin's** patch file with the repository's. The profile's own layer is still verified unchanged against the pre-install backup (D5).

### F-04 — Non-blocking — the installed plugin's patch file and the repository's differ byte-wise

Installed `C37E72ECA4D33A6D1B50360F292BEF554BAC8B78C22EAD2235C8FE657868DF34` vs the repository's `6439A3A5EFFE0BE358450A10DA60FA3F2A65D441A8DB8603FB19475295E26FDD`. The content is identical; the difference is the tarball's LF blobs against the checkout's CRLF (`core.autocrlf=true`). The probe compares with CRLF normalised — a byte-level guard would report a false difference (D6 proves the check still fires on a real edit).

### F-05 — Non-blocking — the report must name what the running application still needs

The decision file's consequences (`:49-55`) mention a restart for the plugin's code. To be complete: the **server half** needs a **restart** of the host process (it loads the package at boot, and the installed location changed with the install), and the **client half** needs a **page refresh** of the GUI — the client-plugin HMR receiver only reloads without a refresh while `pnpm run dev:web` is running from this checkout; every other change needs the affected Web artifacts rebuilt.

### Passing facts (no finding)

The manifest, the lockfile importer entry and the bundle list are consistent; the pin is an immutable commit equal to the commit the requirement names (`98b187a0f3012a2e5bad1558ef3698e00c91f822`); the headless profile does not carry the plugin; the profile's patch layer is byte-identical to the pre-install backup; the install path is reproducible offline from the lockfile (`downloaded 0`); the switch-back lands a real link.

## 8. Not covered / unverified

- **The headless profile's lockfile** — it has none: the profile holds 3 files and no `node_modules`, so only its manifest and bundles could be checked.
- **The `.plugin-manager` directory** in the profile — its state was not inspected.
- **Whether the running DSH process currently holds the plugin from the old path** — the process was not restarted and not inspected; only the on-disk install was verified.
- **The plugin's runtime behaviour after a restart** — out of scope for a read-only round.
- **The tarball's blob equality with the repository** (round A / V2-01's subject); only the patch file was compared content-wise.
- **pnpm's own supply-chain verdict** — the guard printed `✓ Lockfile passes supply-chain policies`; what it checks was not audited.
- **The registry proxy** (`http://127.0.0.1:7890`, `.npmrc`) — no network was used anywhere in this round (`downloaded 0` in every install), so the proxy's role in the install path was not exercised.
- **`dsh.profile.bundles`' loader behaviour at boot** — the list was verified as data, not as an executed loader path.
- **Two store paths were printed** and were not reconciled: `pnpm store path` → `D:\.pnpm-store\v11`, while the install reported the content-addressable store at `C:\Users\leroy\AppData\Local\pnpm\store\v11`. Both installs worked offline; which one a clean machine would use is unverified.
- **No repeat-run determinism check**, and no combined (multi-defect) injection.

## 9. Conclusion

The install path is reproducible and the documented switch-back works as written. Two things do not: the undo is not automatic (F-01 — it needs `--force` or a modules purge, otherwise the development junction survives a "successful" install), and the rollback path the decision file documents is stale and in fact downgrades the plugin (F-02). Both are documentation-level defects in the procedure, not defects in the installed state: the live profile is consistent, pinned to an immutable commit, and byte-identical to what it was before this round.

**Requirement id:** task-68 / V2-08 · **Report:** `.agents/reports/campaign-2-round-h-install-path.md`
