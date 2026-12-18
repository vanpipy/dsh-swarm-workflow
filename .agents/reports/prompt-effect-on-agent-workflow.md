# The effect of the prompt bundle on the agent's working flow

Work item: the plugin `dsh-swarm-workflow` (bundle `D:\project\dsh-plugins\dsh-swarm-workflow`, git HEAD `2d03832`).
Question: how does the shipped prompt text change the way an agent works, and where does that effect fail to land.

Evidence base: the bundle's own files, the composition functions in `index.js`, a direct run of those functions against the shipped files, and the prompt this session is itself running on.

Everything below was measured or read on 2026-11-26. Where a fact could not be established from the bundle, it is marked **unresolved** and the evidence that would settle it is named.

> **Correction (later the same day).** The findings in §4 were re-checked against
> the served prompt, and **F1 was wrong**: the prompt an agent reads carries no
> raw gating marker and no bullet for a surface the session does not have. The
> earlier text quoted the *source* file `runtime-note.md` and read it as the
> served prompt. **F2 was real and is now fixed** — the worker's skill headings
> carry the document they belong to. §4 below carries the corrected text; the
> evidence, the probe and the mutation proofs are in
> `.agents/reports/prompt-effect-followup.md`.

---

## 1. How the text reaches an agent

Four markdown files ship in the bundle (`index.js:60-86`):

| File | Lines | Bytes | Role |
| --- | ---: | ---: | --- |
| `prompt-overlay.md` | 565 | 34 256 | the global execution policy (§1–§12) |
| `swarm-prompt.md` | 146 | 8 458 | the delegation briefing (Coordinator only) |
| `runtime-note.md` | 322 | 24 038 | this host's facts — the only file written for the host |
| `skills/swarm-engineering/swarm-engineering.md` | 889 | 38 527 | the role methods (§1–§14) |
| plus 9 craft files | 1 286 | 66 047 | `shared` + 4 roles + 5 languages, registered as skills |

The plugin composes two audiences, and the split is enforced in code, not by convention:

- `composeCoordinatorPrompt` (`index.js:581-588`) = note blocks scoped `coordinator` → **the whole overlay** → **the whole briefing**.
- `composeWorkerPrompt` (`index.js:600-614`) = note blocks scoped `worker` → the overlay **cut at `## 12. Swarm Orchestration`** (`WORKER_OVERLAY_CUT`, `index.js:98`) → **three** skill sections verbatim (`WORKER_SKILL_SECTIONS`, `index.js:109-113`: "8. Assignment and Reporting Contract", "12. Requirement Matching", "13. Requirement Handover").

Which audience an assembly belongs to is decided by `isCoordinator` (`index.js:638-645`): an assembly that names no agent is the session's own prompt and therefore the Coordinator's; a delegated worker resolves to an agent that is not a root and therefore never takes that branch.

The audience scoping inside the note is done by scope markers (`<!-- swarm:note coordinator worker skill -->`, `index.js:121`, `noteBlocks` at `index.js:488-493`). The note carries 13 blocks; the coordinator gets 10 of them, a worker gets 8, and the skill registration gets the `skill`-scoped ones (`index.js:1644`).

The live capability block is generated while the prompt is assembled (`capabilityBlock`, `index.js:719-759`), from the tool registry probed for that agent (`probeToolNames`, `index.js:675-705`). It replaces the `<!-- swarm:capabilities -->` placeholder in the note.

## 2. What each audience actually receives (measured)

Running the shipped functions against the shipped files (synthetic registry of 22 names):

| | bytes | lines | policy §12 | delegation briefing | coordinator note block | worker note block |
| --- | ---: | ---: | --- | --- | --- | --- |
| Coordinator prompt | 64 522 | 992 | yes | yes | yes | no |
| Worker prompt | 46 450 | 784 | **no** | **no** | no | yes |

Both prompts are rendered through `renderPrompt` (`index.js:838-866`), which

1. drops every line whose `<!-- swarm:requires … -->` marker names a tool the registry does not offer (`isLineSatisfied`, `index.js:811-825`),
2. strips the markers themselves (`index.js:851`),
3. appends the live capability block.

Gate proof (worker scope, the worker block's own bullets):

- `swarm_worktree` present → the bullet "gives you a tree of your own" is kept; absent → **dropped**.
- `swarm_task` present → the bullet "The shared board holds your assignment" is kept; absent → **dropped**.

Context cost: the Coordinator prompt alone is ≈16 k tokens, a worker prompt ≈11 k tokens, and every skill load re-pays the note because the note's skill-scoped blocks are prepended to each skill's registered description (`index.js:213-224`, `index.js:1644`).

## 3. The rules that change the working flow

These are the directives that alter behaviour rather than describe it.

| Rule (source) | What it changes | Evidence it is aimed at |
| --- | --- | --- |
| A frozen target set, a tool-call budget, four end-events (`prompt-overlay.md` §2.2.1–2.2.3) | *when to stop reading* | 334 sessions, 1 953 sufficiency declarations; 78 % of them were followed by another read; one session ran 774 tool calls after its last file write |
| "After the end event the next call is one of four" (§2.2.3) | the declaration stops being an announcement and becomes a binding | "a sufficiency declaration is not a commitment" |
| Verification is a phase with its own budget: 2 calls per criterion, cap 20 (§2.2.5, §8) | *when to stop verifying* | "a check that passes whatever happens is not verification" |
| The brief contract — 11 named fields plus target list, budget and stop condition (`swarm-prompt.md`) | what a lane can be told without repeating the Coordinator's context | "A brief is a contract, not a summary" |
| The requirement lives on the board and in `.agents/requirements/<work-item>.md` (§12.5, skill §13) | where the work item's acceptance criteria are written | "A requirement copied into a chat message drifts" |
| A lane ends with a conclusion and the list of items it did not cover (§12.6) | what a report owes | "A lane that ends with a question has not finished" |
| Acceptance is the Coordinator's decision (§12.1, §12.9) | who closes the item | "a worker's report is evidence, not acceptance" |
| Delegation only when a workstream has its own deliverable and check (§12.2); roles are composition, not types (§12.3) | when a lane is spawned at all | "Do not delegate to reduce your own effort" |
| Never poll with sleeps (§12.7) | the wait idiom | host semantics: `wait_agent` never wakes an inactive member |
| The escalation ladder: list → message → stop (§12.8) | how a runaway lane is stopped | "A message is not a stop" |
| A worker may not spawn another generation (`runtime-note.md:301`) | the depth of the tree | "there is no delegation surface for a worker to spawn with" |
| Least privilege by audience (composition above) | a lane never reads the Coordinator's manual | the worker's prompt has no §12 and no briefing |

Net: the bundle turns "investigate until you feel ready, then report" into a **budgeted, declared, auditable** loop, and it splits the Coordinator's authority from the lane's so a lane can act without being able to re-plan the swarm.

## 4. Where the effect does not land

**F1 — REFUTED: the served prompt carries no raw marker, and no bullet for a surface the session does not have.** (was Material; the finding was a misread of the source)

- The served coordinator prompt carries **0** `<!-- swarm:requires … -->` comments. The bullets for `list_subagent_models` and `swarm_worktree` are **dropped**: each one's marker names a surface this session does not have, so the whole line goes; the live capability block names both on its "Absent in this session" line.
- What the earlier text counted was the **source**: `runtime-note.md` carries 17 marker-bearing lines, 13 of them in the coordinator block, and it is the source that promises the two absent surfaces in bullets (`:270`, `:280`). The markers live there by design; the served prompt is where they are consumed.
- The construction site is `index.js`: `apply()` → `ctx.systemPrompt.section({ …, text: (context) => … })` → `composeCoordinatorPrompt` / `composeWorkerPrompt` → `renderPrompt` (`index.js:932-966`). `renderPrompt` drops the lines whose marker is unsatisfied, strips the markers, and substitutes the generated capability block. No other path in the bundle produces prompt text for an agent.
- Proof: `.agents/probes/served-prompt-probe.mjs` (9 checks, all green) plus two mutations that make it fail — a neutered marker strip (the two marker checks fail) and a bullet marked as satisfied (the drop check fails).

**F2 — the worker's prompt carried two different §8s. FIXED.** (was Non-blocking)

Measured headings of the composed worker prompt: policy "## 8. Verification and Review Discipline" and skill "## 8. Assignment and Reporting Contract"; then policy "## 11. Policy and Tool Boundaries" is followed directly by skill "## 12. Requirement Matching" and "## 13. Requirement Handover", with no policy §12/§13 in the worker's prompt at all.

The composition now labels the skill's heading with the document it belongs to ("## Skill §8. Assignment and Reporting Contract") and puts a note between the policy and the sections that names both documents' numbers, so "section 8" resolves to one section inside one prompt. The fix is at render time (`index.js`), not in the shipped files: the three policy files stay byte-identical to the canonical and the drift guard stays clean.

**F3 — the static surface inventory and the live registry are both in the prompt, and only one of them is true.** (Non-blocking; the mechanical filter *does* run — the earlier text said otherwise)

The coordinator block lists 13 surfaces; the live block lists 46 tools and 2 absences. The prose says the live block decides, and the bullets that promise a surface defer to it in words ("a session registers it only when its tool bundle carries it, so the live capability block decides whether it can be called here"). The gating filter runs: a bullet for a surface this session does not have is dropped. What remains is that the mapping table and the delegation briefing still name those surfaces in prose, which is deliberate — they describe the surface map, and the live block decides what is callable.

**F4 — the advisory rules are not enforceable by the plugin.** (Accepted by design)

The plugin can enforce what it ships: the injected-defect proofs in the test suite, the policy guard (`tools/check-policy-sync.ps1`), and the capability gate. It cannot enforce "stop reading" in the model. The policy itself carries the measurement of that failure (78 % of declarations followed by another read), so the text knows its own weak point.

## 5. What this analysis does NOT establish

- The host-side prompt builder: whether the host composes the plugin's section is outside the bundle. What is now settled: no raw copy of the note reaches the agent — the served prompt proves it (F1, corrected above).
- The browser side: `client.js` renders the swarm card; nothing here measures it.
- Whether a *worker* prompt actually reaches a `subagent` on this host: the composition is proven, the dispatch of a composed worker prompt is not.
- The skill catalogue's effect on a native teammate: the teammate's prompt is the host's; the bundle supplies the skill, and the measured skill effect is the note's skill-scoped blocks in each skill description.

## 6. Artefacts

- The composition run: `composeCoordinatorPrompt` / `composeWorkerPrompt` from the repo HEAD `index.js`, against the shipped files, with a 22-name synthetic registry.
- The served-prompt probe (corrected): `.agents/probes/served-prompt-probe.mjs` — 9 checks, all green; two mutations make it fail.
- The live-prompt observation, corrected: the prompt of this session carries 0 raw markers and no bullet for an absent surface; the 13 markers counted in the earlier draft are in the source file `runtime-note.md:269-281`.
- Guard state at HEAD: `node tools/check-policy.mjs` → CLEAN (37/0); `node test/run.mjs` → 11 suites, 749 checks, exit 0 (743 before the F2 fix).
