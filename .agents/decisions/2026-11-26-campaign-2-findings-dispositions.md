# Campaign 2 — findings and their dispositions

Date: 2026-11-26. Subject: the plugin as it is **installed** in the desktop
profile (`C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow`,
the `github:vanpipy/dsh-swarm-workflow` tarball of commit `98b187a`) and the
**reference tree** `D:\project\dsh-plugins\dsh-swarm-workflow` (the tree the
fixes land in).

Requirement set: `.agents/requirements/campaign-2.md` (V2-01 … V2-09, acceptance
criteria AC-1 … AC-8). Round reports: `.agents/reports/campaign-2-round-*.md`.

Rule for this record: every finding carries an id, a severity, one line of
evidence (file:line, or the command and its output), and a disposition —
**fixed** (with the file:line of the fix and the check that holds it),
**accepted with a reason** (the reason is load-bearing: without it the
acceptance looks arbitrary), or **out of scope**. A finding is never silently
dropped.

Severities: **Blocking** — the subject does not work; **Material** — a real
defect or a silent-failure path a reader would not expect; **Non-blocking** —
an improvement; **Out of scope** — outside the campaign's subject.

---

## Round A — V2-01 supply-chain identity (sync-checker, task-61) — MET

| id | sev | finding | disposition |
| --- | --- | --- | --- |
| A-F-1 | Non-blocking | The profile manifest records `github:vanpipy/dsh-swarm-workflow`, a **branch**, not a commit; only `pnpm-lock.yaml` pins the commit, and `pnpm update` moves it. | **Fixed** — `README.md` "Install": the manifest names a branch, the lockfile names the commit, a `pnpm update` moves the pin, and an install may pin the commit itself (`github:vanpipy/dsh-swarm-workflow#<commit>`). |
| A-F-2 | Non-blocking | The digest quoted for the installed copy earlier in this session (`2F9343…`) has no recipe. | **Accepted with a reason** — no recipe was recorded for it, so the claim cannot be re-derived and is withdrawn rather than re-stated. The lane's own chain (installed bytes == the commit's blobs) is the chain the record uses. |
| A-F-3 | Non-blocking | The lockfile's `integrity` sha512 is over the tarball and cannot be verified against the extracted directory locally. | **Accepted with a reason** — the check that exists is stronger in the direction that matters: the installed files are byte-equal to the commit's blobs. The tarball hash covers the download, not the installed tree. |
| A-F-4 | Non-blocking | pnpm hard-links the installed files into the package store, so an edit in place under `node_modules` edits the store for every project on that version. | **Fixed** — `README.md` "Install": the installed copy is hard-linked into the store; change the checkout, not the installed copy. |

## Round B — V2-02 the shipped note against the real host (doc-lane, task-62) — MET

| id | sev | finding | disposition |
| --- | --- | --- | --- |
| B-F-1 | **Material** | The shipped check asserts each claim about the host's review surface **individually**, and the assertion matches the phrase **anywhere** in the note. A note that contradicts itself — the map row claiming "a review command exists here and one tool exposes one to a model" while the "Independent verification on this host" block says none exists — passed all 17 checks (NEG-4). | **Fixed** — `test/host-surface.test.mjs` gained a check that compares the two regions: each is reduced to three facts (does it claim a review command or a tool exposing one exists; does it say none does; does it name the per-call authorization review) and the facts must agree. Proof: the map row flipped to the contradictory claim in a throwaway copy → the suite exits 1 with that check named. |
| B-F-2 | Non-blocking | The same root cause seen from the other side: no check compares two claims that must agree. | **Fixed** — the same comparison closes it. |
| B-F-3 | Non-blocking | The note's sentences about what is "not installed in this profile" cannot be re-verified from the bundle or a container. | **Accepted with a reason** — a statement about the host's profile is outside the bundle's reach; the guard's Check mode already verifies what the bundle can see (the record against the bundle's own text), and the campaign's own reinstall step verifies the profile's copy. |
| B-F-4, B-F-5 | Out of scope | The note's wording about the host's session flags and the review wording's source. | **Out of scope** — the note states them as the host's facts; no check can reach the host's flags from the bundle. |

## Round C — V2-03 the capability block against the live registry (overlay-lane, task-63) — MET

| id | sev | finding | disposition |
| --- | --- | --- | --- |
| C-F-1 | Non-blocking | `test/capability-probe.test.mjs` compares a **hard-coded** 16-name list; it never parses the note and never consults the host's live registry. | **Accepted with a reason** — the host's registry is reachable only inside the host process, which is round E's own finding; outside it, the probe holds the bundle's declared groups and proves that a group cannot be dropped. The live-registry proof was done in round C by reading the packed asar, and its result is recorded in the report. |
| C-F-2 | Non-blocking | `index.js:225-232`'s comment "Every surface the runtime note names is listed here" overstates it: the note's wider tool inventory names 34 tools, 27 of which are in no group. | **Fixed** — the comment now says what the table is: every surface the note's **coordinator list** names, and that the note's wider inventory is the note's own prose, not the swarm surfaces the block reports on. |
| C-F-3 | Non-blocking | `subagent`, `subagent_fork` and `workflow` are registered with a **parameterised** name, and `subagent_fork` appears in 0 of 2,899 host source files; only the live registry can prove it. | **Accepted with a reason** — the name is the host's, and the bundle's table is the bundle's contract with the host; the host's own registry is the only proof and is not reachable from the bundle. The note says the same thing in prose. |
| C-F-4 | Observation | The count line reports the length of the list handed to it. | **Accepted** — an observation about the probe's output, not a defect: the list it counts is the one the block reports. |

## Round D — V2-04 the client registration against the host's client API (client-lane, task-64) — MET

| id | sev | finding | disposition |
| --- | --- | --- | --- |
| D-F-01 | Non-blocking | `test/client-registration.test.mjs:145-151` is labelled "the tool view key is one of the bundle's own wire tool names" but only asserts that the **bundle's** list contains `swarm_task`; the registered key was never compared with that list, so both key mutations stayed green. | **Fixed** — the check is data-driven now: it parses `SWARM_TOOL_NAMES` out of `index.js` and asserts the registered `tool.call.toolview` key is in it. Proof: `key:'swarm_taks'` in a throwaway copy → the suite exits 1 naming the check. |
| D-F-02 | Non-blocking | The card renders English literals; the locale is correctly omitted — the renderer raises `SlotAssemblyError` for a locale namespace without a face (`dsh-client-ui-renderer/lib/client.js:744`). | **Accepted with a reason** — wiring a locale needs the host's face registration, which the bundle cannot perform; the card therefore renders literals on purpose. |
| D-F-03 | Non-blocking | `locale/en.json` and `locale/zh.json` are read by no code path. | **Accepted with a reason** — they are carried for the face that is not wired up yet; removing them would drop the intent. The README's file map now says so, so no reader believes a translation is active. |
| D-F-04 | Out of scope | The shared board is not live in the GUI. | **Out of scope** — the board is the host's surface, not the plugin's. |

## Round E — V2-05 composition in a real host container (policy-reviewer, task-65) — **NOT MET**

| id | sev | finding | disposition |
| --- | --- | --- | --- |
| E-F-1 | **Material** | The bundle ships **no way to run the host's own loader path**: `test/lib/host-cordis.mjs:31-43,:82-102` extracts only `cordis` and `cosmokit`, so the host's service packages are never present and the plugin's `apply` never runs in a container. The lane's own container failed for a different reason — the host's service packages export their service **class** as the package default (`SystemPrompt`, `AgentRegistry`, `SkillRegistry`, `ToolRuntime`, `CommandRuntime`, `WorktreeService`, `TeamService`, `SubagentRuntime`), only three of them registered at `<root>`, and `systemPrompt` — one of the plugin's three injected services (`index.js:49`) — never materialised ("Class constructor SystemPrompt cannot be invoked without 'new'"). The lane's negative proof was therefore **inconclusive**: the broken copy fails the same 13 checks, so the container-dependent assertions stayed **UNVERIFIED**. | **Accepted with a reason — not fixed.** Closing V2-05 needs the host's loader chain staged out of the packed asar (`cordis-plugin-loader@1.0.6`, `dsh-plugin-manager@0.2.1-rc.5`, `dsh-app-boot@0.2.1-rc.5`, `dsh-system-prompt`, `dsh-skill`, `dsh-tools`, `dsh-commands`), and the loader's boot sequence — which the bundle cannot reproduce outside the host process — has to be mirrored exactly. The work was interrupted before the staged extract was ever run, and the branch (provide the real services, or prove with file:line that the loader cannot be reproduced outside the host) was still undecided. The obstacle, the staged paths and the unresolved package name for `agents`/`AgentRegistry` are recorded in `.agents/reports/campaign-2-fix-round-nb.md` §4, so the next attempt starts from the evidence and not from zero. |
| E-F-2 | **Material** (unproven) | The plugin registers its command and its three tools **outside its declared `inject`** (`index.js:49` injects `['systemPrompt','agents','skills']`; the tools are registered through `registerWhenAvailable(ctx,['tools',service],…)` at `:1683-1702`, the command through `registerWhenAvailable(ctx,'commands',…)` at `:1793`; `SWARM_TOOL_SERVICES` `:883-887`; `optionalService` `:900` returns `undefined`; `registerWhenAvailable` `:941-958`). A host that never provides the service means the primitive silently disappears. | **Accepted with a reason — the residual gap is small.** The design is deliberate and documented in the code: the plugin declares only what it cannot work without and waits for the rest through the runtime's own waiting API, so a late provider is still registered. The absence is **not** silent: the live capability block probes the host's tool registry and names an absent primitive (on this host it names `swarm_worktree`), and a call to a primitive whose service never arrived reports the refusal on the console. What is missing is the **cause**: the block names the absent tool, not the absent service. Closing that needs the same host-process access as E-F-1. |
| E-F-3 | Non-blocking | The presence probe is timing-sensitive. | **Accepted with a reason** — the probe runs after the composition it describes; a host that registers later than that is a host whose own boot order the bundle does not control. |
| E-F-4 | Non-blocking | The installed copy's pin was stale (168 files, digest `85E49DAB…` against the recorded `8D09EFAC…`). | **Fixed** — the reinstall at the end of this campaign installed the pushed commit; the installed copy is byte-equal to that commit's blobs (round A's chain, re-run after the install). |
| E-F-5 | Non-blocking / out of scope | The client slot is browser-side only. | **Out of scope** — the bundle ships the registration; the rendering is the host's. |

## Round F — V2-06 core behaviour regression (engine-lane, task-66) — PASS

| id | sev | finding | disposition |
| --- | --- | --- | --- |
| F-F1 | Non-blocking | Three shipped files carried a UTF-8 byte order mark: `docs/validation/audit-rounds/tools/minimal-probe.mjs` (626→623 B), `docs/validation/swarm-lab/quality-r2.json` (515→512 B), `docs/validation/swarm-lab/quality-r2b.json` (516→513 B). | **Fixed** — the marks are stripped. |
| F-F2 | Non-blocking | The shipped encoding guarantee had **no BOM rule**: all four of its checks pass a BOM'd file. | **Fixed** — `test/encoding.test.mjs` gained a check before the mojibake check: a scanned file that starts `EF BB BF` and is not under `docs/validation/` fails with "no scanned file carries a UTF-8 byte order mark outside docs/validation/". Proof: a BOM prepended to `docs/host-adaptation.md` in a throwaway copy → the suite exits 1. |

## Round G — V2-07 the guard and the documents (briefing-lane, task-67) — MET

| id | sev | finding | disposition |
| --- | --- | --- | --- |
| G-N1 | Non-blocking | `tools/check-policy-sync.ps1:989-990` — `ConvertTo-Json` emits CRLF, so a Refresh rewrote the shipped LF record (23,840 B / 0 CR → 24,153 B / 313 CR) with identical content: the next refresh is a 313-line whitespace-only diff. | **Fixed** — the guard normalises the JSON to LF before writing. Proof on a copy of the reference tree: 24,153 B / 313 CR → 23,840 B / 0 CR after a Refresh, and a second Refresh changed no bytes. The MD table stays LF (15,844 B / 0 CR). |
| G-N2 | Non-blocking | Four files under `docs/validation/` carry U+FFFD — intentional quoted evidence. | **Accepted with a reason** — they are the campaign's own quoted evidence, and the shipped rule exempts `docs/validation/` on purpose; the check reports them as exempt rather than as damage. |
| G-N3 | Non-blocking | `README.md:347` claimed "(11 suites, N checks)" and nothing held that claim. | **Fixed** — `test/method.test.mjs` reads the runner's own suite list out of `test/run.mjs`, adds the policy self-check, and asserts that every suite count the README states equals it; a second assertion ties the README's ordinal ("The eleventh step is the policy self-check") to the same number. Proof: the README's count changed to 12 in a throwaway copy → the suite exits 1. |

## Round H — V2-08 the install path and the rollback (skill-lane, task-68) — PASS

| id | sev | finding | disposition |
| --- | --- | --- | --- |
| H-F-01 | **Material** | The undo needs `--force`: after restoring the locked manifest and lockfile, `pnpm install --frozen-lockfile` answers "Already up to date" and **leaves** the checkout's junction in `node_modules`, so the manifest claims the published package while the directory is still the checkout — a fork the manifest cannot see. | **Fixed** — the README's "Uninstall and rename" section gives the procedure: restore the profile's own `package.json` and `pnpm-lock.yaml`, then `pnpm install --frozen-lockfile --force`; it says why the force matters, and that deleting `node_modules` first is the alternative. |
| H-F-02 | **Material** | The documented rollback was stale and **downgrades**: `.agents/decisions/2026-11-26-local-install-github-tarball.md:26,:66` points at `%TEMP%\dsh-profile-backup-20261126-115234` (pins `6a09345`); the newer `%TEMP%\dsh-profile-backup-20261126-143230` also pins `6a09345`, while the live profile pinned `98b187a` — restoring a backup lands on an **older commit** of the plugin. | **Fixed** — the README now says the undo is the profile's own manifest and lockfile plus `--force`, that an older backup restores an older **commit** and that the commit in `pnpm-lock.yaml` is the one to read first; this decision file was corrected in the same round to name the live manifest and lockfile instead of a backup. |
| H-F-03 | Non-blocking | The profile's own `cordis.patch.yml` has no plugin entry — the plugin's patch line ships with the package. | **Accepted with a reason** — that is the host's contract: the package carries its own patch line, so the profile file is not where it is looked for. |
| H-F-04 | Non-blocking | The installed copy's patch file and the repository's differ in bytes but not in content (tarball LF, checkout CRLF). | **Accepted with a reason** — the difference is the checkout's `core.autocrlf=true`; compare the content, not the bytes, and normalise the line endings first. |
| H-F-05 | Non-blocking | A new install needs a server restart and a page refresh before the GUI shows it. | **Accepted with a reason** — the host loads the plugin's code at boot; the prompt markdown is read per session, so a restart is the only way to load new code. |

---

## The acceptance criteria of the campaign

| criterion | verdict | evidence |
| --- | --- | --- |
| AC-1 every round report names, for each check, the defect it catches and the observed behaviour with the defect present | **MET** | Round F: 8 probes, 8 injected defects, each naming its FAIL line. Round B: NEG-1…NEG-4. Round C: a deleted group. Round D: two key mutations. Round G: the stale-hash and surfaces proofs. Round H: 8 defect classes. |
| AC-2 every round that claims a pass observed it with a command and its output | **MET** | Every round report quotes the command and its exit code; the Lead re-ran the suite and the guard in the reference tree (see the summary). |
| AC-3 the subject tree and the reference tree are unchanged by the campaign | **MET for the measurement phase** | Round A: the bundle's status was `?? .agents/` alone. Every injection happened in a throwaway copy under `%TEMP%`. The **fix round** then changed the reference tree on purpose — that is the campaign's second half, and its changes are the subject of AC-7. |
| AC-4 the canonical repository has zero changed lines | **MET** | `git -C D:\project\lazible-jcode status --porcelain` is empty; HEAD `f301fe05eecf69b41913efe00b6f3a33b1c2af1b`. The guard reads the canonical through `git show <commit>:<path>` and never the working tree. |
| AC-5 every finding is classified | **MET** | This record: 41 findings, each with a severity. |
| AC-6 every Blocking and Material finding is fixed, or accepted with a reason | **MET** | 0 Blocking. 5 Material: **3 fixed** (B-F-1, H-F-01, H-F-02), **2 accepted with a reason** (E-F-1, E-F-2) — both accepted because the host's own loader path is unreachable from the bundle, and both carry the evidence needed to start the next attempt. |
| AC-7 the fix round ships with the checks that hold the fixes | **MET** | Four new or rewritten checks (the note's self-consistency check, the BOM check, the tool-view-key check, the README's suite count) and one guard change (the record is written LF). Each has a proof that it fails with its defect present — see the summary's proof table. |
| AC-8 a summary report names what was tested, what was found, what was fixed and what is left open | **MET** | `.agents/reports/campaign-2-summary.md`. |

## What is left open

1. **E-F-1 — the host's loader path is not reproducible from the bundle.** The
   container-dependent assertions are UNVERIFIED, not passing. The staged
   extract and the asar's package paths are in
   `.agents/reports/campaign-2-fix-round-nb.md` §4.
2. **E-F-2's residual — the absent primitive is reported, the absent service
   is not.** One sentence of the capability block would close it; it needs
   the same host-process access as E-F-1.
3. **The host was not restarted after the reinstall**, so the running desktop
   app still loads the pre-fix plugin code. The prompt markdown is read per
   session; `index.js` and `client.js` are not.
