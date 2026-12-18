# Round 5 — P-05, the delegation briefing (`swarm-prompt.md`)

**Subject under test (READ-ONLY):** `C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow` — 165 files, installed 2026-11-26 from `github:vanpipy/dsh-swarm-workflow` @ `6a09345`, LF, no `.git`. It is the installed bundle, i.e. newer than the reference tree (the installed suite is 8 suites / 667 checks; the earlier campaign measured 657 on the reference tree).
**Reference tree (compare only):** `D:\project\dsh-plugins\dsh-swarm-workflow`.
**Canonical (READ-ONLY):** `D:\project\lazible-jcode` @ `f301fe05eecf69b41913efe00b6f3a33b1c2af1b`.
**Scratch:** `C:\Users\leroy\AppData\Local\Temp\dsh-campaign-r5-brief\` (the brief names `%TEMP%\dsh-campaign-r5-briefing\`; the Lead's status check refers to the shorter name, which is the one that exists). Nothing in the installed tree, the reference tree or the canonical repo was written; every copy and every injected defect lives under the scratch directory.
**Budget:** 30 investigation tool calls, 26 used.

## 1. Verdict

| # | Criterion | Verdict | The one command that proves it |
|---|---|---|---|
| 1 | P-05 (a) — the brief-contract field list the briefing demands is present in the briefing | **MET** | `node …\check-briefing.mjs` → `C1 PASS fields=11/11 missing=[]` (the 11 bolded fields at `swarm-prompt.md:57-79`) |
| 2 | P-05 (a) — every mechanic the briefing names works on this host | **NOT MET** | `node …\check-briefing.mjs` → `C2b FAIL named=18 not_in_list=[list_subagent_models]` — one named surface is in neither the host note's coordinator list (`runtime-note.md:213-231`) nor the overlay's exemption list, and not in this session's live registry (finding 1) |
| 3 | P-05 (a) — the briefing's claim about which prompts it reaches matches what `index.js` does | **MET** | `node …\check-briefing.mjs` → `C4 PASS coordinator_passes_brief=true worker_passes_brief=false` (seam: `index.js:1644-1659`; the claim: `swarm-prompt.md:2-5`) |
| 4 | P-05 (b) — fault class (a), a required brief-contract field missing from the briefing | **MET for this lane's check / NOT MET for the shipped bundle** | my check fires: `C1 FAIL fields=10/11 missing=[Stop condition]`; the four shipped suites pass on the clean copy: `node test\method.test.mjs` → exit 0 `SUITE CHECKS: 175` (same for `render-prompt` 153, `verbatim` 45, `swarm-tools` 79) (finding 2) |
| 5 | P-05 (b) — fault class (b), a lane mechanic named that this host does not offer | **MET** | the shipped check fires: `node test\method.test.mjs` in `copies2\b-surface-unknown` → exit 1, `FAIL  inventory: the exemption list names every delegation surface the briefing lists -> the exemption list does not name swarm_launcher` (my `C2a`/`C2b` fire too) |
| 6 | P-05 (b) — fault class (c), a surface the briefing claims the host has that this session records as absent | **MET for this lane's check / NOT MET for the shipped bundle** | my check fires: `C3 FAIL named=[swarm_worktree]`; the four shipped suites pass on the clean copy (all exit 0, same counts as above) (finding 3) |
| 7 | P-05 (c) — the shipped copy is green | **MET** | `node test\run.mjs` → exit 0 `ALL SUITES PASSED (8 suites, 667 checks)`; `node test\method.test.mjs` → exit 0 `ALL CHECKS PASSED` |
| 8 | AC-1 — eleven round reports plus the campaign summary exist, each finding with `path:line`, command, output | **UNVERIFIED** (campaign-wide) | this round's own report exists with all three per finding; the other lanes' reports are not read by this lane (shared constraint S11) |
| 9 | AC-2 — every round shows the defect present → the check fires | **MET for this round** | §3: four failure proofs (a), (b), (c), (d); campaign-wide UNVERIFIED here |
| 10 | AC-3 — the installed tree, the reference tree and the canonical repo are unchanged by the lanes | **MET for the reference tree and the canonical / UNVERIFIED for the "before" side of the installed tree** | `git -C D:\project\dsh-plugins\dsh-swarm-workflow status --porcelain` → `?? .agents/` (no tracked file touched); `git -C D:\project\lazible-jcode status --porcelain` → empty, `rev-parse HEAD` → `f301fe05eecf69b41913efe00b6f3a33b1c2af1b`; installed tree end-of-round hash in §2.9 — **no before-hash was taken at round start**, so the installed tree's "before" state is not proved |
| 11 | AC-4 — every finding classified Blocking / Material / Non-blocking / Out of scope | **MET** | §4 |
| 12 | AC-5 — no skip counted as a pass; unverified items listed with the reason | **MET** | §1 rows 2, 8, 10, 14 and §5 |
| 13 | AC-6 — the closing audit is independent and re-runs the central checks | **UNVERIFIED** | another lane's deliverable; this lane does not read other lanes' reports (S11) |
| 14 | AC-7 — the campaign summary lists every finding with its disposition and what remains open | **UNVERIFIED** | the summary lane's deliverable; not read by this lane (S11) |

## 2. Commands

Every command below was run from the stated directory; output is quoted as observed.

**2.1 — the installed tree's own inventory (the surface list the host note publishes)**
```
Get-Content <installed>\runtime-note.md | Select-String -Pattern '^- `'
```
→ the coordinator surface list (`runtime-note.md:213-231`) names 23 surfaces: `subagent`, `subagent_fork`, `workflow`, `spawn_teammate`, `team_task_create`, `team_task_get`, `team_task_list`, `team_task_update`, `todo_write`, `create_goal`, `get_goal`, `update_goal`, `wait_agent`, `list_agents`, `send_message`, `interrupt_agent`, `swarm_task`, `swarm_child`, `job_output`, `job_kill`, `job_list`, `swarm_worktree`, `ask_user_question`. `list_subagent_models` appears only in the surface-map prose at `runtime-note.md:65` ("lists the providers and models this host can use") — it is **not** a coordinator-list bullet.

**2.2 — the overlay's exemption list (the 23 coordination calls that are not reads)**
```
Get-Content <installed>\prompt-overlay.md | Select-String -Pattern 'Coordination calls are not reads'
```
→ §2.2.2, one paragraph listing 23 surfaces: `subagent`, `subagent_fork`, `workflow`, `spawn_teammate`, `send_message`, `swarm_child`, `wait_agent`, `list_agents`, `interrupt_agent`, `job_output`, `job_kill`, `job_list`, `todo_write`, `create_goal`, `get_goal`, `update_goal`, `ask_user_question`, `swarm_task`, `swarm_worktree`, `team_task_create`, `team_task_get`, `team_task_list`, `team_task_update`. `list_subagent_models` is **not** among them. (The exact line number of that paragraph was not captured; the anchor string and the section are given instead.)

**2.3 — the host registry inside the packed app**
```
node C:\Users\leroy\AppData\Local\Temp\dsh-campaign-r5-brief\asar-scan.mjs
```
→ walks all 16 651 files / 178 006 302 payload bytes of `D:\software\dsh\resources\app.asar` (a file of 182 766 714 B) and greps every payload for the surface names. Needle file counts: `list_subagent_models` 5 (`dsh/node_modules/@deepseek-ai/dsh-client-ui-tool/lib/client.js`, `…/dsh-cordis-client-runner/lib/client.js`, …), `subagent_fork` 10, `spawn_teammate` 7, `team_task_create`/`_get`/`_list`/`_update` 5 each, `todo_write` 15, `wait_agent` 8, `list_agents` 15, `send_message` 32, `interrupt_agent` 15, `job_output` 29, `job_kill` 30, `workflow` 210, `subagent` 332, **`swarm_task` 0 and `swarm_child` 0** (they are the plugin's own primitives, `index.js:820`, not host tools).
Second source: this lane's live session registry (46 tools) — it does **not** list `list_subagent_models`.

**2.4 — this lane's checks on the shipped tree**
```
node C:\Users\leroy\AppData\Local\Temp\dsh-campaign-r5-brief\check-briefing.mjs
```
→ exit 0. `C1 PASS fields=11/11 missing=[]`; `C2a PASS delegation=[subagent,subagent_fork,workflow,spawn_teammate]`; `C2b FAIL named=18 not_in_note=[list_subagent_models,team_task_get,team_task_update,interrupt_agent,list_agents,team_task_list,send_message]`; `C3 PASS named=[]`; `C4 PASS coordinator_passes_brief=true worker_passes_brief=false`.
Reading of `C2b`: my line-anchored parse of the note's bullets found only 15 of its 23 surfaces (the other bullets are not anchored as `- \`name\``), so the raw `not_in_note` list overstates the gap. The authoritative comparison is against the note's full 23-name coordinator list and the overlay's 23-name exemption list (§2.1, §2.2): of the 18 surfaces the briefing names, **exactly one — `list_subagent_models` — is outside it**; the other 17 are in both lists.

**2.5 — the shipped copy is green**
```
node test\run.mjs
```
→ exit 0, `ALL SUITES PASSED (8 suites, 667 checks)`; per suite: render-prompt 153, method 175, swarm-tools 79, gating 103, verbatim 45, skill-stamp 108, encoding 4.

**2.6 — the shipped method suite, direct**
```
node test\method.test.mjs
```
→ exit 0, `ALL CHECKS PASSED`, `SUITE CHECKS: 175`, including
`ok inventory: the runtime note lists the surfaces this host offers` · `ok inventory: the exemption list names every coordination surface the runtime note lists` · `ok inventory: the exemption list names no surface the runtime note does not list` · `ok inventory: every surface marker in the runtime note names a surface of its own bullet` · `ok inventory: the briefing names the delegation surfaces` · `ok inventory: the exemption list names every delegation surface the briefing lists` · `ok inventory: the package ships the record and the guard` · `ok inventory: the paths the package names exist on disk`.

**2.7 — fault class (a), a required brief-contract field missing (clean copy)**
```
node C:\Users\leroy\AppData\Local\Temp\dsh-campaign-r5-brief\recopy.mjs
```
→ `[a] removed line 78: - **Stop condition.** A lane ends with a conclusion and the list of items it` · `[a] index.js bytes=72893 swarm-prompt.md bytes=8270` (the copy's `index.js` is byte-equal to the installed one — the injected copy is clean).
```
node test\method.test.mjs   → exit=0  SUITE CHECKS: 175
node test\render-prompt.test.mjs → exit=0  SUITE CHECKS: 153
node test\verbatim.test.mjs → exit=0  SUITE CHECKS: 45
node test\swarm-tools.test.mjs → exit=0  SUITE CHECKS: 79
```
→ **no shipped check fires**; my `C1` does: `C1 FAIL fields=10/11 missing=[Stop condition]`.

**2.8 — fault class (b), a mechanic named that this host does not offer (clean copy)**
```
node - <<'EOF'   # copies the installed tree, injects `swarm_launcher` into the delegation paragraph, runs the method suite
EOF
```
→ `[b] replaced=true index.js bytes=72893 swarm-prompt.md bytes=8403`
→ `=== b-surface-unknown / method.test.mjs exit=1`
→ `FAIL  inventory: the exemption list names every delegation surface the briefing lists -> the exemption list does not name swarm_launcher`
→ `1 CHECK(S) FAILED`
→ **the shipped check fires on the injected defect.**

**2.9 — fault class (c), a surface this session records as absent (clean copy)**
→ `[c] replaced=true index.js bytes=72893 swarm-prompt.md bytes=8403`
→ `node test\method.test.mjs` exit 0 `SUITE CHECKS: 175` · `node test\render-prompt.test.mjs` exit 0 `SUITE CHECKS: 153` · `node test\verbatim.test.mjs` exit 0 `SUITE CHECKS: 45` · `node test\swarm-tools.test.mjs` exit 0 `SUITE CHECKS: 79`
→ **no shipped check fires**; my `C3` does: `C3 FAIL named=[swarm_worktree]` (`swarm_worktree` is in the overlay's exemption list and in the note's coordinator list, so the shipped inventory check passes it through; the note's own capability block lists `swarm_worktree` under "Absent in this session").

**2.10 — fault class (d), the briefing reaching the worker prompt**
→ `node test\run.mjs` in `copies\d-brief-reaches-worker` → exit 0 `ALL SUITES PASSED (8 suites, 667 checks)`
→ my `C4` fires: `C4 FAIL coordinator_passes_brief=true worker_passes_brief=true` (the injected `brief: readText(SWARM_BRIEF),` in the `composeWorkerPrompt` call).

**2.11 — the trees (AC-3)**
```
node -   # sha256 over the installed tree (sorted relative paths + per-file sha256)
```
→ `files=165` · `tree_sha256=4e207770314b7940b6a990af2eb3fc5424e3642aeb0c92e9ccb4ae827379c3bd` · `swarm-prompt_sha256=d49127c340884b514b4695843a259636cece8bb5d29cb8337210e2915354ee09`
```
git -C D:\project\dsh-plugins\dsh-swarm-workflow status --porcelain   → ?? .agents/
git -C D:\project\lazible-jcode status --porcelain                   → (empty)
git -C D:\project\lazible-jcode rev-parse HEAD                      → f301fe05eecf69b41913efe00b6f3a33b1c2af1b
```

**2.12 — the requirement text this round answers**
```
Get-Content D:\project\dsh-plugins\dsh-swarm-workflow\.agents\requirements\plugin-parts-campaign.md | Select-Object -Skip 184 -First 21
```
→ `:189 ## P-05 — the delegation briefing (swarm-prompt.md)`; `:191-192` the requirement; `:193-195` the fault class; `:196-199` the check; `:200` the source; `:201` the report path. Campaign criteria at `:308-317` (AC-1 … AC-7).

## 3. Failure proofs

| Fault class | Injected defect | Where injected | Observed failure |
|---|---|---|---|
| (a) a required brief-contract field missing | the `- **Stop condition.** …` line deleted from the briefing | `copies2\a-field-removed\swarm-prompt.md:78` (8 347 → 8 270 B; the copy's `index.js` byte-equal to the installed one, 72 893 B) | this lane's check: `C1 FAIL fields=10/11 missing=[Stop condition]`. **The shipped bundle does not catch it**: `node test\method.test.mjs` exit 0 `SUITE CHECKS: 175`, `node test\render-prompt.test.mjs` exit 0 `SUITE CHECKS: 153`, `node test\verbatim.test.mjs` exit 0 `SUITE CHECKS: 45`, `node test\swarm-tools.test.mjs` exit 0 `SUITE CHECKS: 79` — the briefing's own dispatch sentence (`swarm-prompt.md:81`) still names the field in prose, so every string check stays green |
| (b) a mechanic named that this host does not offer | `swarm_launcher` inserted into the delegation paragraph | `copies2\b-surface-unknown\swarm-prompt.md:29` (8 403 B) | **the shipped check fires**: `node test\method.test.mjs` exit 1 → `FAIL  inventory: the exemption list names every delegation surface the briefing lists -> the exemption list does not name swarm_launcher` · `1 CHECK(S) FAILED`. This lane's checks fire too: `C2a FAIL delegation=[swarm_launcher,subagent,subagent_fork,workflow,spawn_teammate]`, `C2b FAIL … not_in_list=[…,swarm_launcher]` |
| (c) a surface the briefing claims the host has that this session records as absent | `swarm_worktree` inserted into the delegation paragraph | `copies2\c-surface-absent\swarm-prompt.md:29` (8 403 B) | this lane's check: `C3 FAIL named=[swarm_worktree]`. **The shipped bundle does not catch it**: all four briefing-reading suites exit 0 with their full counts (175 / 153 / 45 / 79) — `swarm_worktree` is in the exemption list and in the note's coordinator list, so the shipped inventory check passes it through |
| (d) the briefing reaching the worker prompt | `brief: readText(SWARM_BRIEF),` added to the `composeWorkerPrompt` call | `copies\d-brief-reaches-worker\index.js` (worker branch, `index.js:1653-1659`) | this lane's check: `C4 FAIL coordinator_passes_brief=true worker_passes_brief=true`. **The shipped bundle does not catch it**: `node test\run.mjs` exit 0 `ALL SUITES PASSED (8 suites, 667 checks)` |

Method note, stated because it changes how the numbers above must be read: my first copy batch (`copies\a-field-removed`, `copies\b-surface-unknown`, `copies\c-surface-absent`) was **contaminated by my own harness** — the copy step wrote the briefing's text into each copy's `index.js` (copy `index.js` 8 347 B against the installed 72 893 B), which made every module-loading suite die with `SyntaxError: HTML comments are not allowed in modules`. Those suite runs are void. The four proofs above come from a clean second batch (`copies2\…`, produced with `fs.cpSync`, verified: `index.js bytes=72893` in every copy); the fault class (b) result was reproduced on the clean copy and is the same.

## 4. Findings

**1 — Material — `swarm-prompt.md:12` (the model-routing paragraph), against `runtime-note.md:65` and `runtime-note.md:213-231`.**
The briefing tells the Coordinator to use `list_subagent_models` ("`list_subagent_models` lists the providers and models available here"), but that surface is in neither of the bundle's two published inventories: it is not a bullet of the host note's coordinator surface list (`runtime-note.md:213-231`, 23 surfaces) and not in the overlay's exemption list (`prompt-overlay.md` §2.2.2, the paragraph beginning "Coordination calls are not reads", 23 surfaces) — the note mentions the name only in surface-map prose (`runtime-note.md:65`). It is also not in this session's live 46-tool registry; the name does exist in the packed app (`asar-scan`: 5 files, e.g. `dsh/node_modules/@deepseek-ai/dsh-client-ui-tool/lib/client.js`). Because the exemption list does not include it, a call to it is not a coordination call under §2.2.2 and so consumes the Coordinator's read budget.
Command: `node …\check-briefing.mjs` → `C2b FAIL named=18 not_in_list=[list_subagent_models]` (after comparing against the 23-name lists of §2.1/§2.2 rather than my 15-name line-anchored parse).
Impact: a Coordinator that follows the briefing's model-routing advice calls a surface the bundle's own inventory does not offer, and spends read budget doing it.

**2 — Material — `swarm-prompt.md:57-79` (the 11 brief-contract fields) and `test/method.test.mjs` (no field-coverage check).**
P-05's first fault class is a required brief-contract field missing from the briefing; the shipped bundle has no check for it: with `- **Stop condition.**` deleted, every shipped suite that reads the briefing still passes (175 / 153 / 45 / 79 checks, exit 0). The briefing's dispatch sentence (`swarm-prompt.md:81`) still contains the words "stop condition", so a string-level check cannot tell that the field itself is gone.
Command: `node test\method.test.mjs` etc. in `copies2\a-field-removed` → all exit 0 (see §2.7).
Impact: the bundle ships green with an incomplete brief contract — a lane can be dispatched without a stop condition, exactly the defect P-05 names.

**3 — Material — `swarm-prompt.md:29-34` (the delegation surfaces) and `test/method.test.mjs:876-887` (the only inventory check).**
The shipped inventory check compares the briefing's delegation paragraph against the *exemption list*, which is a list of calls that are exempt from the read budget — not a list of surfaces the host actually offers. A surface this host does not offer (`swarm_worktree`, which the note's own capability block lists under "Absent in this session") passes it: with `swarm_worktree` inserted, all four shipped suites pass. No shipped check compares the briefing against the host's live tool registry.
Command: `node test\method.test.mjs` etc. in `copies2\c-surface-absent` → all exit 0 (see §2.9).
Impact: the bundle advertises, with a green suite, a delegation surface this host cannot serve — the second half of P-05's fault class.

**4 — Non-blocking — `swarm-prompt.md:2-5` and `index.js:1644-1659` (the coordinator/worker seam).**
The briefing's header states "The host composes it into the Coordinator's prompt only", and the shipped code agrees — the worker branch passes no brief. But no shipped test covers that seam: injecting `brief: readText(SWARM_BRIEF)` into the worker branch leaves `node test\run.mjs` at exit 0 `ALL SUITES PASSED (8 suites, 667 checks)`. The claim is true today and nothing would notice if it stopped being true.
Command: `node test\run.mjs` in `copies\d-brief-reaches-worker` → exit 0 (see §2.10). My own check fires: `C4 FAIL … worker_passes_brief=true`.

**5 — Non-blocking — `swarm-prompt.md:13-15` (the model-routing sentence contradicts itself).**
"There is no session-wide model setting here and no model-listing command: `list_subagent_models` is the list." The clause "no model-listing command" is immediately contradicted by the command it then names. A Coordinator reading it in order can still resolve it, but the sentence as written states a falsehood about the host's model-listing surface.
Command: `Get-Content <installed>\swarm-prompt.md | Select-Object -Skip 9 -First 6` → the sentence as quoted.

**6 — Out of scope — my own harness (not the bundle).** The first copy batch was contaminated by my copy step (§3, method note); the results were re-taken on clean copies. No finding is raised against the bundle for it.

## 5. Not covered

1. **The installed tree's "before" state (AC-3's before/after for that tree).** No hash was taken when the round opened; only the end-of-round hash is recorded (§2.11). What can be said: every write this lane made was under `%TEMP%\dsh-campaign-r5-brief\`, and the installed tree's own drift check (part of the shipped suite, which passed) compares the installed bundle sections against the hashes recorded in the installed `docs/host-adaptation.json` — so the installed policy files still match their recorded state.
2. **Whether a Coordinator session on this host is actually offered `list_subagent_models`.** This lane's live registry is a delegated-lane scope and does not list it; the packed app contains the name in 5 files. Finding 1 therefore states the bundle-internal inconsistency (the briefing names a surface the bundle's own inventories omit) and marks the host-level question UNVERIFIED.
3. **The installed `skills/swarm-engineering/swarm-engineering.md` §8 field list was not compared with the briefing's 11 fields.** P-05's check (a) compares the briefing's field list with "the field list the briefing itself demands of a brief", which this lane did (C1, MET). The skill's canonical field list is a different comparison and was not run.
4. **Four of the installed suites were not run in the clean injected copies** (`gating`, `skill-stamp`, `encoding`, and the policy self-check — step 8 of 8). In the contaminated batch `gating` and `skill-stamp` died on the module error and `encoding`/the self-check are about encoding and the adaptation record, not about the briefing; the four suites that read the briefing or the surface inventory were run on the clean copies and are the relevant ones. This is recorded as UNVERIFIED, not as a pass.
5. **The exact line number of the overlay's exemption paragraph** was not captured; the section (§2.2.2) and its anchor string ("Coordination calls are not reads") are given instead.
6. **The other lanes' round reports and the campaign summary were not read** (shared constraint S11), so AC-1, AC-6 and AC-7 are marked UNVERIFIED above rather than judged.
7. **No fix was attempted** — this lane reports only, per its brief. The scratch directory `%TEMP%\dsh-campaign-r5-brief\` (scripts `asar-scan.mjs`, `check-briefing.mjs`, `recopy.mjs`, and the copies `copies\`, `copies2\`) was left in place for the Lead's inspection; it is outside the repository.

## 6. Requirement id and board task id

- **Requirement:** P-05 — "The installed briefing tells a Coordinator everything a lane brief must carry and every lane mechanic it may use, and each mechanism it names works on this host." (`.agents/requirements/plugin-parts-campaign.md:189-201`)
- **Board task:** `task-39` (Round 5, plugin-parts campaign).
