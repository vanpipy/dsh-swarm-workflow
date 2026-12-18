# Policy resync review — the bundle's shipped prompt tiers against the canonical source

Lane: `policy-reviewer` (Reviewer) · Date: 2026-11-25 · Host runtime: DeepSeek Harness (DSH), not Jcode.

Read-only review. Neither `D:\project\dsh-plugins\dsh-swarm-workflow` nor `D:\project\lazible-jcode` was modified by this lane. All perturbation experiments were run on copies under `D:\project\.tmp-review\`, which was deleted at the end (see "Working tree" below).

---

## 1. Verdict

| Requirement | Verdict | Evidence |
|---|---|---|
| **R1** — the three shipped files are byte-identical to the canonical sources | **met** | three SHA-256 pairs, equal (§3) |
| **R2** — no prompt tells a DSH lane to run a Jcode-only command; every host-specific surface the new text names is mapped in `runtime-note.md` | **met, with one coverage gap** | worker view names no Jcode command at all; every command-shaped surface in the coordinator and skill views has a map row (§4). Two `jcode`-shaped surfaces named in the skill view have **no** map row (F1) and the automated check cannot see them (F2) |
| **R4** — the six suites pass | **met** | `node test/run.mjs` → `ALL CHECKS PASSED`, `ALL SUITES PASSED (6)`, exit 0 (§6) |
| **R3** — a drift checker exists outside the plugin repo | **out of scope** | assigned to a separate lane; not read, not checked |

No **blocking** finding. Two **material**-adjacent coverage gaps are reported as **non-blocking** with reasons below; one is a limit of the automated check rather than of the shipped text.

Acceptance criteria for this review: (1) the three hashes are in §3; (2) the views I composed and how are in §4; (3) the perturbation evidence is in §5; (4) every finding names file+line and its consequence (§7); (5) §9 is what I did not cover.

---

## 2. What was reviewed

The change re-syncs three shipped prompt tiers of the DSH bundle with the canonical sources in `D:\project\lazible-jcode\config`:

| Shipped file (bundle) | Canonical source |
|---|---|
| `D:\project\dsh-plugins\dsh-swarm-workflow\prompt-overlay.md` | `D:\project\lazible-jcode\config\prompt-overlay.md` |
| `D:\project\dsh-plugins\dsh-swarm-workflow\swarm-prompt.md` | `D:\project\lazible-jcode\config\swarm-prompt.md` |
| `D:\project\dsh-plugins\dsh-swarm-workflow\skills\swarm-engineering\swarm-engineering.md` | `D:\project\lazible-jcode\config\skills\swarm-engineering\SKILL.md` |

Plus `runtime-note.md` (the host note that carries the surface map) and the composition code in `index.js` that assembles the Coordinator, worker and skill views.

Because the canonical files are byte-identical to the shipped ones, **canonical line numbers carry over to the shipped files**; every `SKILL.md:NNN` / `prompt-overlay.md:NNN` citation below is valid in both.

---

## 3. R1 — byte identity (verified)

SHA-256 of each file, computed from the working tree on both sides:

| File | SHA-256 | Bytes | Shipped vs canonical |
|---|---|---|---|
| `prompt-overlay.md` | `A1DF15CECCDE23ABE0419A22E90441EF923383B662CCBBF1BA9427A0571BA94B` | 33,180 | **identical** |
| `swarm-prompt.md` | `F15AFFA7F63CE093EC218B388A4B654C7E333290ADB6F72098E97D8096E7449A` | 5,959 | **identical** |
| `skills/swarm-engineering/swarm-engineering.md` | `72025DB19EA8C134503C3BB837309C0C5EB8275015C6F408FF24785AB89DBD66` | 36,573 | **identical** |

Both sides hash to the same value for each of the three pairs. **R1 met.**

---

## 4. R2 — does any prompt tell a DSH lane to run something that does not exist here?

### 4.1 How I composed the views (not via the test's helper)

I wrote my own script, `D:\project\.tmp-review\compose.mjs`, which imports `composeCoordinatorPrompt` and `composeWorkerPrompt` from the bundle's `index.js` and the skill-registration path, and drives them with `test\lib/cordis-model.mjs` as the model. It wrote three dumps: `coord.txt`, `work.txt`, `skillview.txt`.

Measured: Coordinator view **55,119** chars · worker view **39,918** chars · registered skill content **48,627** chars · **10** skill registrations.

The composition is (from `index.js`):

- `composeCoordinatorPrompt` (`index.js:519-526`): note blocks scoped `coordinator` → the whole `prompt-overlay.md` → the whole `swarm-prompt.md`. The surface map is therefore **present and first** in the Coordinator's view.
- `composeWorkerPrompt` (`index.js:538-552`): note blocks scoped `worker` → `prompt-overlay.md` cut before `12. Swarm Orchestration` (`extractUntil`, `index.js:412-418`) → skill sections **8, 12, 13** (`extractSection`, `index.js:387-404`).
- The registered skill content = the note's skill-scoped blocks + the whole `skills/swarm-engineering/swarm-engineering.md`.

### 4.2 The worker view names no Jcode command — verified

Every Jcode-shaped string in the worker view, and where it comes from:

| String | Origin | Kind |
|---|---|---|
| `swarm` (bare) | `runtime-note.md:37-38` — "This host has no `swarm` tool" | negation |
| `/autoreview`, `/autojudge` | `runtime-note.md:123-125` — "do not exist here and no tool exposes one to a model" | negation |
| `swarm_child`, `swarm_task`, `swarm_worktree` | `runtime-note.md` host-identity block | **DSH surfaces that do exist here** |
| "the active Jcode version" | `prompt-overlay.md:405` (§11, inside the worker's cut) | prose; the note's block at `runtime-note.md:243-255` states "`Jcode` means this host wherever it appears" |
| "Jcode has no separate requirements file" | `SKILL.md:780` (§13, inside the worker's skill sections) | prose; translated verbatim by the note at `runtime-note.md:243-255` ("on this host the requirement set does have a file, under the workspace's `.agents/requirements/`") |

**No `swarm <verb>` command and no `jcode <verb>` command appears anywhere in the worker view.** The cut is what guarantees it: the first `swarm <word>` in the overlay is `prompt-overlay.md:514` (inside §12, Coordinator-only) and the first in the skill is `SKILL.md:703` (§11, Coordinator-only).

### 4.3 Every command-shaped surface in the coordinator and skill views has a map row — verified

Complete enumeration of `swarm <word>` / `jcode <word>` occurrences in the three shipped files (grep over the canonical files, which are byte-identical), against the surface map `runtime-note.md:51-67`:

| Surface named in the shipped text | Where | Map row |
|---|---|---|
| `swarm await_members` | `prompt-overlay.md:514`, `SKILL.md:703` | `runtime-note.md:57` |
| `swarm list` | `prompt-overlay.md:529`, `swarm-prompt.md:95`, `SKILL.md:725`, `SKILL.md:750` | `runtime-note.md:58` |
| `swarm stop` | `prompt-overlay.md:531`, `swarm-prompt.md:104`, `SKILL.md:735`, `SKILL.md:746` | `runtime-note.md:60` |
| `swarm message` | `swarm-prompt.md:99` | `runtime-note.md:59` |
| `swarm summary` | `SKILL.md:750` | `runtime-note.md:61` ("no counterpart here") |
| `swarm list_models` | `swarm-prompt.md:8` | `runtime-note.md:56` ("no `swarm list_models` command here") |
| the `swarm` tool | `SKILL.md:11` | `runtime-note.md:53` |
| `agents.agents_model`, `[agents] swarm_effort` | `swarm-prompt.md:8-10` | `runtime-note.md:56` |
| `[agents] swarm_stall_after_secs`, `[agents] swarm_stall_nudge` | `prompt-overlay.md:519` | `runtime-note.md:62` ("no such setting here") |
| `/autoreview`, `/autojudge`, `/review`, `/judge`, `/autoreview status`, `/autoreview now` | `prompt-overlay.md:457-471`, `SKILL.md:817-845`, `swarm-prompt.md:16` | `runtime-note.md:63` |
| `~/.jcode/swarm-prompt.md`, `./.jcode/swarm-prompt.md`, `config.toml` | `runtime-note.md:66` (map row itself) | `runtime-note.md:66` |
| **`jcode run`** | `SKILL.md:847` | **none** → F1 |
| **`jcode ambient run-visible`** | `SKILL.md:837-838` | **none** → F1 |

The map's left column is quoted from `runtime-note.md:51-67`; the two cells at rows 57-58 contain an em dash that the console rendered as mojibake, e.g. row 57: "`swarm await_members` | the host notifies you when a child finishes; `wait_agent` waits for the next teammate status, message or task change; `job_output` with `wait: true` collects a background job. Never poll with sleeps — that rule is unchanged."

The requirement's check — "the composed Coordinator and worker scopes name the DSH counterpart rather than the Jcode command" — is met **in substance**: the Coordinator scope necessarily contains the Jcode strings (both in the map's left column and in the shipped overlay/brief text), but the map is the first block of the Coordinator view (`index.js:519-526` puts the note blocks first) and supplies the DSH counterpart in the adjacent cell for every one of them. The worker scope names no Jcode command at all.

**R2 met**, with F1 as the one gap in the map's completeness.

---

## 5. Criterion 3 — do the two repaired checks still discriminate?

Both experiments were run on **copies** under `D:\project\.tmp-review\`. The bundle and the canonical repo were not touched. The copies resolve their own inputs (`test\render-prompt.test.mjs:32` and `test\gating.test.mjs:51` both read `new URL('../…', import.meta.url)`), so a perturbation in the copy is what the suite sees — confirmed by the failures below.

### 5.1 The gating V3 check (`test\gating.test.mjs:350-360`)

Perturbation in copy `p1`: `### 2.7 Code Health and Change Risk Assessment` → `## 2.7 Code Health and Change Risk Assessment` (one heading level changed, at `skills/swarm-engineering/swarm-engineering.md:191`). This demotes §2.7 to the same level as §2, so `extractSection` must now end §2 before it.

Result — `node test/run.mjs` in `p1`, exit **1**:

```
FAIL V3 a section of the same level ends the one before it -> false (expected true)
FAIL V3 a subsection of a deeper level stays inside its section -> false (expected true)
...
1 of 6 SUITE(S) FAILED
```

Both halves of the repaired V3 check fire, and no other suite failed. **The check discriminates.**

### 5.2 The render-prompt section 13 checks (`test\render-prompt.test.mjs:502-531`)

Perturbation in copy `p2`: one line `- perturbation: run \`swarm zzz\` to list lanes.` appended to `swarm-prompt.md` (coordinator view) and one line with the same token inserted at the end of skill §13 (worker view and skill view). `swarm zzz` is deliberately absent from the surface map.

Result — `node test/run.mjs` in `p2`, exit **1**:

```
FAIL  R2 the worker view names no Jcode command
FAIL  R2 every Jcode command the coordinator view names is mapped
FAIL  R2 every Jcode command the skill view names is mapped
...
1 of 6 SUITE(S) FAILED
```

All three R2 checks fire, and no other suite failed. **The checks discriminate.**

---

## 6. R4 — the six suites

`node test/run.mjs` in `D:\project\dsh-plugins\dsh-swarm-workflow` (Node from `C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin`):

```
ALL CHECKS PASSED
ALL SUITES PASSED (6)
EXITCODE=0
```

**R4 met.** (The lead noted the suite was green at the time of the review; my run agrees, and the perturbed copies above show the suite is not vacuously green.)

---

## 7. Findings

### F1 — non-blocking — two Jcode-only CLI surfaces are named in the newly shipped skill and have no row in the surface map

- `SKILL.md:837-838`: "The local turn path is not dead code: `jcode\nambient run-visible` builds a local, non-remote app, so the trigger fires there."
- `SKILL.md:847`: "Headless runs (`jcode run`, swarm workers, headless ambient cycles) have no TUI turn path, so the automatic trigger cannot fire there either."
- `runtime-note.md:51-67` — the surface map has no row naming `jcode run` or `jcode ambient run-visible`; row 66 covers only `~/.jcode/swarm-prompt.md`, `./.jcode/swarm-prompt.md`, `config.toml`.
- `runtime-note.md:243-255` — the note promises: "Where the text names a Jcode command or a Jcode setting, the surface that replaces it on this host is named in the surface map: in the note the Coordinator carries, and in the note the skill carries."

**Consequence.** A lane reading the skill view meets two Jcode-only command names that the host note never explains, so the note's own promise ("every Jcode command or setting is mapped") is not literally kept for this pair. The risk is bounded: both sentences are **explanatory, not instructions** — they say that headless and ambient runs have no TUI trigger — so no lane is told to run a command that does not exist here, and the note's "Independent verification on this host" block (skill-scoped) already states that no native surface exists on this host. Both surfaces appear **only in the skill view** (skill §14.1), never in the worker view, because `composeWorkerPrompt` keeps only skill §§8/12/13 (`index.js:542-545`). Fix, if the Lead wants the map to be complete: one map row naming both, e.g. "the `jcode run` / `jcode ambient run-visible` headless modes | no such CLI here; a headless run is a background job in this harness, and the automatic end-of-turn trigger does not exist on this host."

### F2 — non-blocking — the automated R2 check can only fail for backticked `swarm <word>` tokens, so a whole class of unmapped surfaces would pass silently

- `test\render-prompt.test.mjs:519` — the command pattern is /`swarm ([a-z_]+)`/gu.
- `test\render-prompt.test.mjs:525` — `mapped()` looks the command up in the map's **first** column only.

**Consequence.** The three R2 checks are blind to (a) any `jcode <verb>` surface — the exact class of F1 — (b) the config-setting forms `[agents] swarm_stall_after_secs`, `[agents] swarm_stall_nudge`, `[agents] swarm_effort`, `agents.agents_model`, (c) the flag form `[autoreview] enabled` / `[autojudge] enabled`, and (d) path surfaces such as `~/.jcode/swarm-prompt.md`. Today those are all mapped (rows 56, 62, 63, 66 — verified by hand in §4.3), so the gate is not currently hiding a defect; but a future edit that adds an unmapped `jcode …` or `[agents] …` name to any view would not be caught. The perturbation in §5.2 shows the gate works for the shape it recognises (`swarm zzz` → three FAILs); a `jcode zzz` perturbation would produce none.

### F3 — non-blocking — the flag form `[autoreview] enabled` has no literal row

- `SKILL.md:834`: "`[autoreview] enabled` and `[autojudge] enabled` are the *default* for the session flag, nothing more."
- `prompt-overlay.md:466`: "`[autoreview] enabled` does not by itself produce a review".
- `runtime-note.md:63` names the slash-command forms only.

**Consequence.** The rule survives — row 63's right cell ("no such command exists here and no tool exposes one to a model") covers the family, and `runtime-note.md:123-125` states it for the worker and skill views. But a reader doing a literal lookup for the token `[autoreview] enabled` finds nothing, and F2 explains why no automated check would notice.

### F4 — non-blocking — the surface map does not reach the worker view, yet the worker view points at it

- `runtime-note.md:43` — the map is `<!-- swarm:note coordinator skill -->`: it reaches the Coordinator and the skill view, **not** the worker.
- `runtime-note.md:243-255` — the worker-scoped block says the replacement surface "is named in the surface map: in the note the Coordinator carries, and in the note the skill carries". The worker carries **neither**.

**Consequence.** The worker view makes a promise it cannot keep. Harmless today, because the worker view names no unmapped Jcode command (§4.2) — but it is the reason a future edit to skill §8/§12/§13 that names a Jcode command would leave the worker without a translation. This is the same blind spot F2 describes, from the note's side.

---

## 8. What was checked and found consistent

- The three shipped tiers are byte-identical to the canonical sources (hashes in §3).
- The worker view is free of Jcode commands: the overlay cut at `12. Swarm Orchestration` and the skill cut at §§8/12/13 keep every command-bearing section (§11 Coordinator Practice, §12 Swarm Orchestration, §14 Native Verification Surfaces) out of it.
- Every `swarm <word>` command named anywhere in the shipped text has a map row that gives a DSH counterpart or states plainly that there is none (`swarm summary` → row 61, `[agents] swarm_stall_*` → row 62).
- The map precedes the policy and the brief in the Coordinator's view (`index.js:519-526`), so the counterpart is read before the command.
- The note translates the two Jcode-named statements that reach the worker view (`runtime-note.md:243-255`): "Jcode" as a runtime name, and "Jcode has no separate requirements file" (`SKILL.md:780`).
- The six suites pass, and the two repaired checks fail on a targeted perturbation of a copy (§5) — the gate is not vacuous.

---

## 9. What I did NOT check

- **No live run.** Nothing was executed inside a real DSH session; the views were composed by importing `index.js` and reading the resulting text. The claim "a lane reading the skill view meets `jcode run`" is a reading of the composed text, not an observation of a running agent.
- **Other suites' internals.** I ran `node test/run.mjs` and read the PASS/FAIL counts, but did not read `test\method.test.mjs`, `test\swarm-tools.test.mjs`, `test\verbatim.test.mjs`, `test\skill-stamp.test.mjs` or `test\run.mjs` (outside my target list). The lead added anchors to `test\verbatim.test.mjs` during the review; I did not re-read it and make no claim about it.
- **Not read at all:** `README.md`, `docs\`, `client.js`, `locale\`, `cordis.patch.yml`, `package.json`, and the nine craft files under `skills/swarm-engineering\` (their content is outside this re-sync's question, except where the skill view carries the file body).
- **R3** (the drift checker outside the plugin repo) — assigned to another lane; not inspected.
- **The substance of the newly synced policy.** I reviewed cross-tier host-surface consistency and the behaviour of the bundle, not whether the synced rules are the right rules.
- **Git objects.** R1 compares working-tree bytes; I did not verify that the canonical repo is at any particular commit, only that its working tree is clean (§10).
- **Craft-skill fidelity** against the DSH plugin sources — out of scope for this change.

---

## 10. Working tree and scratch

- `D:\project\.tmp-review\` (my compose script, the three view dumps, and the two perturbed copies `p1`/`p2`) was **deleted** after the experiments.
- `git -C D:\project\dsh-plugins\dsh-swarm-workflow status --porcelain` shows only the expected set of modified files plus the untracked `.agents/` directory that carries this report — no file added or deleted by this lane, and the three shipped tiers unchanged (their hashes in §3 were computed after all experiments).
- `git -C D:\project\lazible-jcode status --porcelain` is empty: the canonical repo was not touched.
- This lane created exactly one file: `.agents\reports\policy-resync-review.md`.
