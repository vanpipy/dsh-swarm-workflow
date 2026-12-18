# Campaign 2 — the closing audit of the adjusted tree

*Round I, 11/26/2026 · the Lead's own audit of what the eight rounds left behind ·
the requirement is V2-09 in `.agents/requirements/campaign-2.md`*

The eight rounds are closed. This is the Lead's own pass over the result: what the adjusted
tree actually contains, whether the fixes hold, whether the install is the code that was
audited, and what remains unproven.

## 1. The adjusted tree

`git diff --stat` for the fix round — ten files, +169/−10:

| file | +/− | what it is |
| --- | --- | --- |
| `README.md` | 35 | the branch/commit pin, the hard-linked store, the `--force` undo, the locale files |
| `index.js` | 6 | the capability table's comment says what the table is |
| `test/host-surface.test.mjs` | 63 | the surface map and the verification block are compared |
| `test/method.test.mjs` | 36 | the README's suite count and ordinal against the runner's own list |
| `test/encoding.test.mjs` | 20 | a byte order mark outside `docs/validation/` is a failure |
| `test/client-registration.test.mjs` | 8 | the tool-view key against the bundle's wire tool names |
| `tools/check-policy-sync.ps1` | 5 | the adaptation record is written with LF endings |
| `docs/validation/…` (3 files) | 2 each | the byte order marks are gone |

Commit `2d0383209f6251d986cab4a5d22dfd4d82e61471`, pushed to `origin/main`
(`98b187a..2d03832 main -> main`). `.agents/` stays untracked by design: it is the campaign's
own record, not the plugin's product.

**One conflict had to be reconciled.** While the fix round was running, a lane that had been
asked to stop had already written the same fixes: `test/method.test.mjs` ended up with three
copies of the new suite-count check and duplicate `const` declarations — a module that would
not load. The duplication was removed by line surgery against verified anchors, one copy of the
check was kept at `:705`, and the comment line the reconciliation had dropped was restored at
`:728`. The suite was run after the surgery, not before it.

## 2. Do the fixes hold?

Four defects were injected into throwaway copies, one per fix, and the suite was asked to fail.
All four bit, with the check named:

| # | the mutation | the failure |
| --- | --- | --- |
| 1 | the note's map row → "a review command exists here and one tool exposes one to a model" | `FAIL the note's surface map and its verification block agree about the review command` |
| 2 | README "(11 suites," → "(12 suites," | `FAIL inventory: the README states the number of suites the runner runs -> the README states 12 suites; the runner runs 11` |
| 3 | `EF BB BF` prepended to `docs/host-adaptation.md` | `FAIL no scanned file carries a UTF-8 byte order mark outside docs/validation/ -> docs/host-adaptation.md` |
| 4 | `key: 'swarm_task'` → `key: 'swarm_taks'` | `FAIL the tool view key is one of the bundle's own wire tool names -> the tool view is keyed "swarm_taks"` |

A fifth fix was proved by the artefact itself: with the patched guard on a copy, the adaptation
record went from 24,153 B/313 CR to 23,840 B/0 CR, and a second refresh changed no bytes.

**One proof caught theatre in the Lead's own work.** The first version of the new host-surface
check was written in the `check(label, fn)` idiom, but that file's helper is
`check(label, ok, detail)` — and a function is truthy, so the check passed whatever the note
said. The first proof run exited 0. The check was rewritten to compute a disagreement string
and pass it as the boolean, and the same mutation then failed.

## 3. The verification

| check | reference tree | installed copy |
| --- | --- | --- |
| `node test\run.mjs` | `ALL SUITES PASSED (11 suites, 743 checks)`, exit 0 | `ALL SUITES PASSED (11 suites, 743 checks)`, exit 0 |
| `node tools\check-policy.mjs` | `RESULT: CLEAN` — 37 passed, 0 failed | — |
| `node tools\check-policy.mjs --self` | `RESULT: CLEAN` — 27 passed, 0 failed, 2 skipped by design | `RESULT: CLEAN` — 27 passed, 0 failed, 2 skipped by design |
| canonical | pinned `f301fe05…` == HEAD, working tree clean | — |

The installed copy is the audited code: **168 files, byte-equal to commit `2d03832`'s blobs**
(0 mismatched, 0 extra; only `.gitattributes` and `.gitignore` are absent, because the `files`
allowlist excludes them). `node_modules\dsh-swarm-workflow` is a real directory, not a junction;
the manifest names the commit and `pnpm-lock.yaml` pins its tarball; `cordis.patch.yml` is
unchanged; `dsh.profile.bundles` still lists the plugin.

## 4. Hygiene

- Seventeen campaign scratch directories under `%TEMP%` are gone, and so are this round's
  (35 items removed: the proof copies, the guard copies, the lane scratch, and the two stale
  profile backups that pinned `6a09345` — restoring one of those is a downgrade, not a rollback).
  The current install's own backup is kept: `%TEMP%\dsh-profile-backup-20261126-145853`.
- The canonical repository was not written to: `git status` is empty, HEAD is still
  `f301fe05eecf69b41913efe00b6f3a33b1c2af1b`.
- No stray artefacts (`*.orig`, `*.rej`, `*.bak`, `*~`, `*.tmp`) in the bundle.

## 5. What this audit does NOT establish

- **That the plugin composes inside the running host.** The host's loader path
  (`cordis-plugin-loader@1.0.6` → `dsh-plugin-manager@0.2.1-rc.5` → `dsh-app-boot@0.2.1-rc.5`)
  lives in the host process; a container built from the host's own packages cannot reproduce it
  (the service packages export their class as the package default). E-F-1 and E-F-2 are accepted
  for that reason, with the asar paths written down.
- **That the client card renders in a browser.** The registration is checked against the host's
  own contract read from the packed asar; the rendering is browser-side.
- **That the running host has the new code.** The DSH app has to restart for a new
  `index.js`/`client.js` to load; the prompt markdown is read per session. The bytes were
  verified on disk, not in a live prompt.

The acceptance verdicts for V2-01..V2-09 and AC-1..AC-8 are in
`.agents/decisions/2026-11-26-campaign-2-findings-dispositions.md`; the campaign's narrative and
its numbers are in `.agents/reports/campaign-2-summary.md`.
