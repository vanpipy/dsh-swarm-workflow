# Campaign 2 — the shipped plugin against the host it runs on

*11/26/2026 · the bundle at `D:\project\dsh-plugins\dsh-swarm-workflow` · the requirement set
`.agents/requirements/campaign-2.md` (V2-01..V2-09, AC-1..AC-8)*

## 1. What this campaign tested

The first campaign tested the plugin against its own rules. This one tests it against the
host it actually runs on, and against the path a user's machine takes to install it. Three
trees were in play:

| tree | identity | role |
| --- | --- | --- |
| the installed copy | `C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow` | what the running host loads |
| the reference tree | the checkout at `D:\project\dsh-plugins\dsh-swarm-workflow` | where the fixes are written |
| the canonical | `D:\project\lazible-jcode\config` @ `f301fe05eecf69b41913efe00b6f3a33b1c2af1b` | the user's own policy text — read-only, and it stayed untouched |

The host itself was the evidence: the packed `app.asar` at `D:\software\dsh\resources\app.asar`
(231 packages) was extracted to read the real tool registry, the real client-slot contract and
the real loader path, because no shipped check had ever looked at any of it.

## 2. The rounds

| round | lane | requirement | subject | verdict |
| --- | --- | --- | --- | --- |
| A | sync-checker | V2-01 | supply-chain identity of the installed copy | MET — 168 files, byte-equal to the committed blobs |
| B | doc-lane | V2-02 | the shipped note against the 62 real host tools | MET — 13 exceptions, each with a reason; one Material found |
| C | overlay-lane | V2-03 | the capability block against the live registry | MET — the registry is 62 names; the block reports 25 grouped surfaces |
| D | client-lane | V2-04 | the client registration against the host's client API | MET — the slot contract read from the asar; the key is a wire tool name |
| E | policy-reviewer | V2-05 | composition in a real host container | NOT MET — the container cannot host the loader (accepted, §6) |
| F | engine-lane | V2-06 | core behaviour regression | MET — 8 injected defects, 8 loud failures |
| G | briefing-lane | V2-07 | the guard and the documents | MET — 37 comparisons clean; three findings |
| H | skill-lane | V2-08 | the install path and the rollback | PASS with 2 Material (both fixed) |
| I | the Lead | V2-09 | the closing audit of the adjusted tree | MET — 743 checks, 4 proofs, 1 commit |

## 3. The findings

**33 findings: 0 Blocking, 5 Material, 22 Non-blocking, 4 out of scope.**
Thirteen are fixed, sixteen are accepted with a reason, four are out of scope.

The five Material ones, and what happened to each:

1. **B-F-1 — the note could contradict itself.** The shipped checks asserted each claim on its
   own, so a note whose surface map said "a review command exists here" beside a verification
   block that said "none does" passed all 17 checks. *Fixed*: one check now compares the two
   places with each other. A mutation that flips the map's claim now fails with
   "the surface map claims a review command exists here, the verification block does not".
2. **E-F-1 — the bundle cannot run the host's loader path.** The shipped tests extract cordis
   and cosmokit from the asar, but the host's loader (`cordis-plugin-loader@1.0.6`,
   `dsh-plugin-manager@0.2.1-rc.5`, `dsh-app-boot@0.2.1-rc.5`) lives in the host process. A
   container built from the host's own packages fails because the service packages export their
   class as the package default. *Accepted*: the asar paths and the unresolved `agents` package
   name are recorded so the next lane starts from evidence. The claim is not "the plugin breaks
   in the host" — it is "the bundle cannot prove that by itself".
3. **E-F-2 — the plugin registers outside its declared `inject`.** The tools and the command are
   registered through `registerWhenAvailable`, so a missing service makes the primitive
   disappear silently. *Accepted, unproven*: the observation is recorded with file:line; the
   host's own loader is needed to show it.
4. **H-F-01 — the undo needed `--force`.** After restoring the manifest and the lockfile,
   `pnpm install --frozen-lockfile` answers "Already up to date" and leaves the checkout's
   junction in place: the manifest claims the published package while the directory is still
   the checkout — a fork the manifest cannot see. *Fixed*: the README now says so and gives
   the command that works.
5. **H-F-02 — the documented rollback downgraded the install.** The recorded backup pinned
   `6a09345` while the profile ran a later commit. *Fixed*: the decision record now says to
   restore the **live** profile's own copies, to read the commit in `pnpm-lock.yaml` first, and
   that a backup restores an older commit of the plugin.

## 4. The fix round — commit `2d03832`

Ten files, +169/−10. Every fix ships with a check that can fail.

| file | the fix | the check that holds it |
| --- | --- | --- |
| `test/host-surface.test.mjs` | compares the note's surface map with its verification block | the check itself; proved by mutation 1 |
| `test/encoding.test.mjs` | a UTF-8 byte order mark outside `docs/validation/` is a failure | 5th check; proved by mutation 3 |
| `docs/validation/…` (3 files) | the byte order marks are gone (626→623 B, 515→512 B, 516→513 B) | the same check |
| `test/client-registration.test.mjs` | the registered tool-view key is compared with the bundle's wire tool names | proved by mutation 4 |
| `test/method.test.mjs` | the README's suite count and ordinal are held against the runner's own list | proved by mutation 2 |
| `tools/check-policy-sync.ps1` | the adaptation record is written with LF endings | a refresh on a copy: 24,153 B/313 CR → 23,840 B/0 CR, and a second refresh changed no bytes |
| `README.md` | the branch/commit pin, the hard-linked store, the `--force` undo, the locale files that no code path reads | `test/method.test.mjs` |
| `index.js` | the capability table's comment says what the table is | — (a wording fix) |

## 5. The proofs

A check that passes whatever happens is not verification, so every fix was injected into a
throwaway copy and the suite was asked to fail. All four bit:

| # | the mutation | the failure it produced |
| --- | --- | --- |
| 1 | the map row's claim cell → "a review command exists here" | `FAIL the note's surface map and its verification block agree about the review command` |
| 2 | README "(11 suites," → "(12 suites," | `FAIL inventory: the README states the number of suites the runner runs -> the README states 12 suites; the runner runs 11` |
| 3 | `EF BB BF` prepended to `docs/host-adaptation.md` | `FAIL no scanned file carries a UTF-8 byte order mark outside docs/validation/ -> docs/host-adaptation.md` |
| 4 | `key: 'swarm_task'` → `key: 'swarm_taks'` | `FAIL the tool view key is one of the bundle's own wire tool names -> the tool view is keyed "swarm_taks"` |

One proof caught theatre in the Lead's own work: the new host-surface check was written in the
`check(label, fn)` idiom, but that file's helper is `check(label, ok, detail)` — a function is
truthy, so the check passed always. The first proof run caught it (exit 0), the check was
rewritten to compute a disagreement string, and the same mutation then failed.

## 6. What is left open, and why

- **The host loader path (E-F-1, E-F-2).** The bundle cannot reproduce the host's composition
  on its own. The honest position is recorded rather than papered over: the shipped suite says
  what it can and cannot prove, and the asar paths are written down.
- **The manifest names a branch, the lockfile names the commit.** The host's own plugin manager
  writes the branch form. The commit-pinned form is documented and used for this install.
- **The installed copy is hard-linked into the pnpm store.** Editing the installed copy would
  pollute every project on that version. Edit the checkout.
- **The client card renders English literals** and the shipped `locale/*.json` files are read by
  no code path. Carried for the face that is not wired up yet.
- **The running host still has the previous package loaded.** The DSH app has to restart for a
  new `index.js`/`client.js` to load; the prompt markdown is read per session.

## 7. The verification

Both trees, after the fix round:

| check | reference tree | installed copy |
| --- | --- | --- |
| `node test\run.mjs` | `ALL SUITES PASSED (11 suites, 743 checks)`, exit 0 | `ALL SUITES PASSED (11 suites, 743 checks)`, exit 0 |
| `node tools\check-policy.mjs` | `RESULT: CLEAN` — 37 passed, 0 failed, 0 not comparable, 0 skipped | — |
| `node tools\check-policy.mjs --self` | `RESULT: CLEAN` — 27 passed, 0 failed, 2 skipped by design | `RESULT: CLEAN` — 27 passed, 0 failed, 2 skipped by design |
| canonical | pinned `f301fe05…` == HEAD, working tree clean | — |

The 743 checks: render-prompt 155, method 179, swarm-tools 79, gating 121, verbatim 46,
skill-stamp 108, encoding 5, capability-probe 22, client-registration 10, host-surface 18.
The policy self-check is step 11 of 11 and prints its own counters.

## 8. The install

```
cd C:\Users\leroy\.dsh\profiles\desktop
pnpm add "github:vanpipy/dsh-swarm-workflow#2d0383209f6251d986cab4a5d22dfd4d82e61471"
→ Done in 4s using pnpm v11.28.5   (exit 0)
```

- `node_modules\dsh-swarm-workflow` is a **real directory** (`LinkType` empty, attributes
  `Directory`) — not a junction.
- **168 files, byte-equal to commit `2d03832`'s blobs** (0 mismatched, 0 extra). The only
  tracked files not present are `.gitattributes` and `.gitignore`, which the `files`
  allowlist excludes.
- The manifest names the commit; `pnpm-lock.yaml` pins the tarball of `2d03832…`.
- `cordis.patch.yml` is unchanged (same SHA-256 as the pre-install backup) and
  `dsh.profile.bundles` still lists `dsh-swarm-workflow`.
- Rollback material: `%TEMP%\dsh-profile-backup-20261126-145853`. Read the commit in
  `pnpm-lock.yaml` before restoring anything, and use `pnpm install --frozen-lockfile --force`.

## 9. Artefacts

- Requirements: `.agents/requirements/campaign-2.md`
- Findings and dispositions: `.agents/decisions/2026-11-26-campaign-2-findings-dispositions.md`
- The round reports: `.agents/reports/campaign-2-round-a-provenance.md`,
  `campaign-2-round-b-note-vs-host.md`, `campaign-2-round-c-capability-probe.md`,
  `campaign-2-round-d-client-registration.md`, `campaign-2-round-e-host-composition.md`,
  `campaign-2-round-f-core-behavior.md`, `campaign-2-round-g-guard-and-docs.md`,
  `campaign-2-round-h-install-path.md`
- The fix round's lane report: `.agents/reports/campaign-2-fix-round-nb.md`
- The closing audit of the adjusted tree: `.agents/reports/campaign-2-closing-audit.md`
- The campaign's records live in the local `.agents/` directory, which is deliberately not
  committed.
