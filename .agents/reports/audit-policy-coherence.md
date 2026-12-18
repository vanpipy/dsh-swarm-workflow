# Audit A — cross-document coherence of the shipped policy text

**Lane:** Reviewer, `audit-policy-coherence` · **Requirement:** `task-9` (R-A1, R-A2, R-A3 of
`.agents/requirements/swarm-plugin-consistency-audit.md`) · **Bundle:** `D:\project\dsh-plugins\dsh-swarm-workflow`
@ HEAD `7653903` (14 modified files + untracked `docs/host-adaptation.{md,json}` and `.agents/`).

**Read-only:** no file in the bundle was modified except this report. Canonical counterparts at
`D:\project\lazible-jcode\config` were read only; the canonical commit named by the adaptation record
(`docs/host-adaptation.json:5` → `f301fe0`) was used for the inherited-vs-introduced judgement.

**Board:** this lane is not a team member, so `swarm_task` refused the claim on `task-9`
("This session is not a team member, so it cannot change the shared board"). The task is therefore
still `pending`/unowned and the **Coordinator must close it**; the result was delivered by
`send_message` to the parent session `session-9db56cb5-e0d6-4c5f-a1a3-4b1df5bac80e`.

---

## VERDICT

**0 Blocking · 2 Material · 3 Non-blocking · 1 Out of scope.**

The shipped policy text is **largely coherent**: every budget number that appears in the audited
documents appears with exactly one value, every `§`-style and named-section reference resolves, and
no Jcode-only surface leaks into the three shipped policy files. Two headings in
`skills/swarm-engineering/swarm-engineering.md` no longer say what their bodies say — both were
**introduced by the adaptation round**, which rewrote the body and left the heading. Three
non-blocking items (one undefined role synonym, one incomplete surface list, two constants that no
audited document states) round out the report.

**Threshold that ended the investigation:** *verdict established* — every requirement (R-A1, R-A2, R-A3)
has a verdict with `file:line` citations. The 40-call evidence budget was **not** reached (27
investigation calls used).

---

## Requirement verdicts

### R-A1 — One coherent fact set across the shipped documents → **met** (with two non-blocking qualifications)

Every numeric constant that appears in more than one audited document appears with **exactly one
value** across `prompt-overlay.md`, `swarm-prompt.md`, `skills/swarm-engineering/swarm-engineering.md`
and `runtime-note.md` (full table below). Every named host surface is the same surface in every
document that names it. Two qualifications are recorded as findings **F3** (undefined role synonym
"Team Lead") and **F4** (two delegation surfaces missing from the coordination-call exemption list),
and two constants of the requirement's own list — "5 s TTL" and "8000" — appear in **no** audited
document (**F5**, out of scope for verification).

### R-A2 — Titles agree with their bodies → **not met**

Two headings in `skills/swarm-engineering/swarm-engineering.md` contradict their own bodies
(**F1** §14, **F2** §14.1). Both are **introduced by the adaptation round**: in the canonical at
`f301fe0` the same headings matched their bodies. No heading in `prompt-overlay.md` contradicts its
body; `swarm-prompt.md` has **no headings at all** (heading count 0), so it offers no title/body
pair to contradict.

### R-A3 — Internal cross-references resolve → **met**

All 12 section references in `prompt-overlay.md`, all 19 in `skills/swarm-engineering/swarm-engineering.md`
and all 6 in `runtime-note.md` resolve against the actual headings of the file they name; every
file reference resolves against the tree; the nine `{{swarm:*}}` placeholders and the nine registered
craft-skill names map one-to-one onto the nine craft files that exist. Full tables below.

---

## FINDINGS

### F1 — MATERIAL — skill §14's heading names the thing its body says does not exist

- **Heading (introduced mismatch):** `skills/swarm-engineering/swarm-engineering.md:845` —
  `## 14. Native Verification Surfaces`
- **Body (contradicts it):** `skills/swarm-engineering/swarm-engineering.md:847-851` —
  "This host has no native review command. No review or judge command exists here, no tool exposes
  one to a model, and the session flags that would report one as enabled have no counterpart either.
  A flag that reads "enabled" can never mean a review ran, so there is no native reviewer to prefer
  over a worker."
- **Canonical (the heading matched its body there):**
  `git show f301fe0:config/skills/swarm-engineering/SKILL.md:812-815` —
  `## 14. Native Verification Surfaces` / "Jcode verifies independently without a worker; prefer these
  over spawning a critic." — followed by the four native commands at `:817-826`
  (`/autoreview`, `/autojudge`, `/review`, `/judge`).
- **Why they cannot both hold:** the title asserts that native verification surfaces exist and are
  what the section is about; the body asserts that none exist on this host and that the section is
  about the two substitute paths instead.
- **Inherited or introduced:** **introduced.** The adaptation record lists this section as adapted
  (`docs/host-adaptation.md:74`; `docs/host-adaptation.json:260-269`, reason: "No native review or
  judge command exists here and no tool exposes one, so the section says so and gives the two paths
  this host supports") — the body was rewritten and the heading was not.
- **Smallest fix:** rename the heading to match the body (e.g. "## 14. Verification Without a Native
  Review Command"), or restore a body that the title fits. (No patch proposed beyond the naming.)

### F2 — MATERIAL — skill §14.1's heading asserts a mode-dependence the body denies in every mode

- **Heading (introduced mismatch):** `skills/swarm-engineering/swarm-engineering.md:866` —
  `### 14.1 The end-of-turn trigger is mode-dependent`
- **Body (contradicts it):** `skills/swarm-engineering/swarm-engineering.md:868-871` —
  "There is no end-of-turn trigger on this host, so the question this subsection answers does not
  arise: no local turn path exists to hang a hook on, and no remote mode bails out of one. Nothing
  fires automatically at the end of a turn, in any mode."
- **Canonical (the heading matched its body there):**
  `git show f301fe0:config/skills/swarm-engineering/SKILL.md:832-839` —
  `### 14.1 The end-of-turn trigger is mode-dependent` / "The automatic end-of-turn hook sits at the
  TUI's local turn path and bails out in remote mode, so the flag is set but no reviewer spawns."
- **Why they cannot both hold:** "mode-dependent" claims the trigger behaves differently in different
  modes; the body says the trigger does not exist in any mode, so there is no dependence left to state.
- **Inherited or introduced:** **introduced** — `docs/host-adaptation.md:75`;
  `docs/host-adaptation.json:270-279` (reason: "No end-of-turn trigger exists here in any mode: the
  headless, worker and background-job cases are stated, and both verification paths substitute for a
  Reviewer worker.").
- **Smallest fix:** rename the heading (e.g. "### 14.1 No end-of-turn trigger exists in any mode").

### F3 — NON-BLOCKING — the delegating role has two names, one of them undefined

- `swarm-prompt.md:27` — "Only the Coordinator delegates. The delegation surfaces are `subagent` …
  `workflow` … and `spawn_teammate` (a durable native teammate, which only the Team Lead may call)."
- `swarm-prompt.md:30-31` — "… `spawn_teammate` (a durable native teammate, which only the Team Lead
  may call)."
- `runtime-note.md:58` — the surface-map row for the `swarm` tool: "`spawn_teammate` (a durable native
  teammate, and only the Team Lead may call it)".
- Against: `runtime-note.md:204` — "You are the session's main agent and the Coordinator.";
  `prompt-overlay.md:431-436` — "The policy below is the Coordinator's operating manual … The primary
  agent is the **Coordinator**"; `swarm-prompt.md:32` — "reports back to the Coordinator, who owns the
  delegation."; `skills/swarm-engineering/swarm-engineering.md:687` — "## 11. Coordinator Practice".
- **Why they cannot both hold:** no shipped document defines "Team Lead". Read literally,
  `swarm-prompt.md:27` ("Only the Coordinator delegates") and `swarm-prompt.md:30-31` (only the Team
  Lead may call `spawn_teammate`) assign the same act to two different roles, and
  `runtime-note.md:213-222` lists `spawn_teammate` among the surfaces the **Coordinator** is offered.
- **Note (not a finding):** `runtime-note.md:52-54` explains that the surface map is "not a list of
  what this session has" — that is about registration, not about the role's name.
- **Smallest fix:** use one name for the delegating role in `swarm-prompt.md:30` and
  `runtime-note.md:58`, or state that "Team Lead" is the Coordinator.

### F4 — NON-BLOCKING — the coordination-call exemption list omits two of the four delegation surfaces

- `prompt-overlay.md:73-78` — "**Coordination calls are not reads.** Spawning a lane, messaging a
  lane, waiting on a lane, and writing a ledger row or a board task do not consume the read budget.
  Those are `subagent`, `spawn_teammate`, `send_message`, `swarm_child`, `wait_agent`, `job_output`,
  `todo_write` and the shared board's `team_task_create` …"
- `swarm-prompt.md:27-31` names the delegation surfaces as `subagent`, `subagent_fork`, `workflow`,
  `spawn_teammate`; `runtime-note.md:210-212` names the same four.
- `subagent_fork` and `workflow` are **absent** from the exemption list at `prompt-overlay.md:75-77`.
  `interrupt_agent`, `list_agents`, `swarm_task` and `job_kill` are also absent, although the overlay
  and the skill use them as coordination calls (`prompt-overlay.md:518-523`, `:532-539`;
  `skills/swarm-engineering/swarm-engineering.md:732-752`).
- **Why it matters:** the rule itself survives — the sentence before the list names the categories
  ("Spawning a lane, messaging a lane, waiting on a lane, and writing a ledger row or a board task"),
  and spawning covers forking and fan-out generically — but a coordinator matching the tool list
  literally would charge a `workflow` fan-out or a `subagent_fork` against the 45-call read budget
  stated at `prompt-overlay.md:60-62`.
- **Smallest fix:** add `subagent_fork` and `workflow` to the list at `prompt-overlay.md:75-77`, or
  mark the list as illustrative.

### F5 — OUT OF SCOPE (recorded for the parent) — the constants "5 s TTL" and "8000" are stated nowhere in the audited documents

- The requirement's own list (`swarm-plugin-consistency-audit.md:31-33`) names "5 s TTL / 8000"
  among the numeric constants to check.
- Searched, with no match in any audited document: `prompt-overlay.md`, `swarm-prompt.md`,
  `skills/swarm-engineering/swarm-engineering.md`, `runtime-note.md` — and also in the canonical
  `config/prompt-overlay.md`, `config/swarm-prompt.md`, `config/skills/swarm-engineering/SKILL.md`
  (pattern `(?i)(ttl|8000|8,000)`; the only hits in the four shipped files were the unrelated words
  "settled"/"stall": `prompt-overlay.md:501`, `skills/swarm-engineering/swarm-engineering.md:662`).
- **Consequence:** there is no divergence to report among the four documents, and the constants cannot
  be verified from this lane's scope — the surface that owns them (`index.js`) is excluded from this
  audit by the requirement set. No verdict is claimed for them.

---

## Numeric constants — one value per document (R-A1)

| constant | `prompt-overlay.md` | `swarm-prompt.md` | `skills/swarm-engineering/swarm-engineering.md` | `runtime-note.md` | verdict |
| --- | --- | --- | --- | --- | --- |
| read budget 45 | `:60-62` "soft default of 45 tool calls … with a floor of 20 and a cap of 45" | `:98-99` "soft default of 45 tool calls, scaled at 5 tool calls per target item, floor 20, cap 45, set before the first read" | `:719-721` "The soft default is 45 tool calls before the first edit, scaled to the target set at 5 tool calls per target item, with a floor of 20 and a cap of 45" | not stated | **one value** |
| 5 per target item | `:61-62` | `:98` | `:720` | — | **one value** |
| floor 20 | `:61-62` | `:99` | `:720-721` | — | **one value** |
| cap 45 | `:61-62` | `:99` | `:721` | — | **one value** |
| lane budget 20 | `:62-63` "An investigation lane runs on 20 tool calls." | `:72-73` "20 tool calls, unless the brief says otherwise" | `:78` "An investigation lane's budget is 20 tool calls."; `:93-94` "the default of 20 fits a narrow lane" | — | **one value** |
| verification 2 per criterion | `:63-64`, `:144` | `:120` "2 tool calls per acceptance criterion, cap 20" | `:143` "2 tool calls per acceptance criterion, capped at 20 tool calls" | — | **one value** |
| verification cap 20 | `:64`, `:144` | `:120` | `:143` | — | **one value** |
| corpus 168 / 2–202 / median 70 | `:79-81` | — | — (canonical wording without the corpus at `:93-94`) | — | single-source; **no divergence** (canonical `f301fe0` SKILL.md `:93-94` is identical, so the asymmetry is inherited) |
| corpus 334 sessions | `:84`, `:132`, `:138` | `:84` | `:98`, `:129`, `:137` | — | **one value** |
| corpus 1,953 | `:84-85` | — | `:98` | — | **one value** |
| corpus 78 % | `:85` | `:84` | `:99` | — | **one value** |
| corpus 77 % | `:86` | — | `:100` | — | **one value** |
| corpus 774 | `:87`, `:139` | `:84` | `:101`, `:138` | — | **one value** |
| corpus 43 % of 7,269 | `:132-133` | — | `:129-130` | — | **one value** |
| corpus 44 % of sessions | `:133` | — | `:130` | — | **one value** |
| median 14 calls after last mutation | `:138` | `:110` | `:137` | — | **one value** |
| "5 s TTL", "8000" | absent | absent | absent | absent | see **F5** |

**Carriers (R-A1's third clause) — one story across the four documents:** the requirement lives in the
board task's `description` and its durable copy is `.agents/requirements/<work-item>.md`, with the file
winning a disagreement — `prompt-overlay.md:122-126` (where the target set is written),
`swarm-prompt.md:41-53` ("where the file and the task disagree, the file wins and the disagreement is
reported"), `skills/swarm-engineering/swarm-engineering.md:651-653`, `:775-779`, `:803-807`,
`runtime-note.md:76-101`, `:254-257`. The round ledger is `todo_write` everywhere
(`prompt-overlay.md:123`, `swarm-prompt.md:35`, `skills/swarm-engineering/swarm-engineering.md:712-713`,
`runtime-note.md:215`).

---

## Surfaces (R-A1) — one surface per name

| surface | named in | verdict |
| --- | --- | --- |
| `subagent`, `subagent_fork`, `workflow`, `spawn_teammate` | `swarm-prompt.md:27-31`; `runtime-note.md:58`, `:210-213`; `prompt-overlay.md:75-76` (list omits `subagent_fork`, `workflow` — **F4**) | same four surfaces; see F4 |
| `send_message`, `swarm_child`, `wait_agent`, `job_output` | `prompt-overlay.md:75-77`, `:518-523`, `:532-539`; `swarm-prompt.md:122-142`; `skills/swarm-engineering/swarm-engineering.md:708-711`, `:732-752`; `runtime-note.md:62-65` | consistent |
| `interrupt_agent`, `list_agents`, `job_kill` | `prompt-overlay.md:518-523`, `:532-539`; `skills/swarm-engineering/swarm-engineering.md:749-752`; `runtime-note.md:65`, `:217` | consistent |
| `todo_write` | `prompt-overlay.md:123`, `:75-77`; `swarm-prompt.md:35`; `skills/swarm-engineering/swarm-engineering.md:112`, `:172`, `:712-713`; `runtime-note.md:60`, `:215` | consistent |
| `team_task_create` / `team_task_get` / `team_task_list` / `team_task_update` / `swarm_task` | `prompt-overlay.md:76-77`; `swarm-prompt.md:41-53`; `skills/swarm-engineering/swarm-engineering.md:775`, `:804`, `:838-843`; `runtime-note.md:70`, `:214`, `:218` | consistent (board vs. team-member split identical in `swarm-prompt.md:51-53` and skill `:838-840`) |
| `create_goal` / `get_goal` / `update_goal` | `runtime-note.md:216` only | single-source, no divergence |
| `swarm_worktree` | `runtime-note.md:220`, `:239` only | single-source; not named by the policy files (no contradiction) |
| `ask_user_question` | `runtime-note.md:221` only | single-source |
| `list_subagent_models` | `swarm-prompt.md:9`, `:13`; `runtime-note.md:61` | consistent |
| `wait_agent` / `job_output` in the wait-and-collect rule | `prompt-overlay.md:518-523`; `skills/swarm-engineering/swarm-engineering.md:708-711`; `runtime-note.md:62` | consistent |
| `/autoreview`, `/autojudge`, `/review`, `/judge` | **not named as live surfaces** in the three policy files; named only as "no such command" in `prompt-overlay.md:472-474`, `skills/swarm-engineering/swarm-engineering.md:847-851`, `:874-877`, `swarm-prompt.md:18-24`, and in the surface-map left column of `runtime-note.md:68` | consistent |
| Jcode-only surfaces (`swarm list_models`, `swarm list`, `swarm message`, `swarm stop`, `swarm await_members`, `[agents] swarm_stall_*`, `~/.jcode/…`, `jcode run`, `jcode ambient run-visible`) | **zero occurrences** in `prompt-overlay.md`, `swarm-prompt.md`, `skills/swarm-engineering/swarm-engineering.md`; they appear only in `runtime-note.md`'s documented left column (`:58-72`), whose right column states the counterpart or "no such path exists here" | consistent |

---

## Cross-reference resolution (R-A3)

### `prompt-overlay.md` — 12 section references, all internal, all resolve

| reference | resolves to |
| --- | --- |
| `:34` "section 2.2.1" | `:36` "#### 2.2.1 Evidence Thresholds" ✓ |
| `:35` "section 2.2.3" | `:83` "#### 2.2.3 The End Event Binds the Next Action" ✓ |
| `:42` "section 2.2.2" | `:57` "#### 2.2.2 Tool-Call Budgets" ✓ |
| `:69` "section 2.2.3" | `:83` ✓ |
| `:112` "section 2.2.2" | `:57` ✓ |
| `:174` "section 2.2.1" | `:36` ✓ |
| `:221` "section 2.2.1" | `:36` ✓ |
| `:261` "section 7.0" | `:288` "### 7.0 Code Health and Change Risk Policy" ✓ |
| `:427` "section 12 below" | `:430` "## 12. Swarm Orchestration" ✓ |
| `:436` "section 1" | `:2` "## 1. Mission and Ownership" ✓ |
| `:507` "section 2.2.1" | `:36` ✓ |
| `:527` "section 9" | `:398` "## 9. Evidence-Driven Recovery" ✓ |

File references: `:428`, `:432` → `swarm-prompt.md` (exists at bundle root) ✓; `:429` → the
`swarm-engineering` Skill (`skills/swarm-engineering/swarm-engineering.md`, frontmatter
`name: swarm-engineering` at `:2`) ✓.

### `skills/swarm-engineering/swarm-engineering.md` — 19 references, all internal, all resolve

`:39`, `:48`, `:179`, `:329`, `:420`, `:533`, `:721` → `2.3.1` (`:45`) ✓ · `:59` → `2.3.2` (`:75`) ✓ ·
`:89`, `:180`, `:721` → `2.3.3` (`:96`) ✓ · `:135-136` → `(2.3.1)`, `(2.3.3)` ✓ · `:721` → `2.3.4`
(`:123`) ✓ · `:181`, `:340`, `:432`, `:441`, `:725` → `2.3.5` (`:133`) ✓ · `:653`, `:779` → `section 13`
(`:801`) ✓.
File references: `:10` → `prompt-overlay.md` ✓, with "its section 12" = `prompt-overlay.md:430` ✓;
`:12` → `swarm-prompt.md` ✓; `:198` → `prompt-overlay.md` ✓.

### `runtime-note.md` — 6 references, all resolve

`:36` "sections 1 to 11 into every worker's prompt" → overlay `## 1`–`## 11` ✓ · `:37` "Section 12,
Swarm Orchestration" → `prompt-overlay.md:430` ✓ · `:86`, `:111`, `:256` "section 13 of the skill" →
`skills/swarm-engineering/swarm-engineering.md:801` "## 13. Requirement Handover" ✓ · `:204` "Section 12
of `prompt-overlay.md`" → `:430` ✓.
File references: `:7`, `:23`, `:248` → `docs/host-adaptation.md` (present) ✓ · `:14-16` → the three
shipped files ✓ · `:147` `skills/swarm-engineering/` ✓ · `:150-158` the nine `{{swarm:*}}` placeholders →
`shared.md`, `developer.md`, `tester.md`, `reviewer.md`, `languages/{python,java,go,typescript,rust}.md`
✓ one-to-one · `:160` `swarm-engineering.md` ✓ · `:163-171` the nine registered craft-skill names ✓
(matching `skills/swarm-engineering/swarm-engineering.md:672-675`) · `:72` `~/.jcode/swarm-prompt.md`,
`./.jcode/swarm-prompt.md` — this is the **left column** of the surface map ("The canonical text
named"), whose right column says "no such path exists here" (`runtime-note.md:72`), i.e. a recorded
non-counterpart, not a live reference ✓.

### `swarm-prompt.md` — 0 section references, 0 headings, 0 `.md` file references

Nothing to resolve; the file names no other document (it is composed into the Coordinator's prompt
alongside them). Its brief-field list (`:58-79`) is what `prompt-overlay.md:490-491` and
`skills/swarm-engineering/swarm-engineering.md:643-644` point at, and all three agree that a brief
without a target list, an evidence budget or a stop condition is not ready to dispatch
(`swarm-prompt.md:79`, `prompt-overlay.md:497-498`, `skills/swarm-engineering/swarm-engineering.md:643-644`).

---

## Consistent areas checked (no finding)

- **Budget numbers** — the read budget (45/5/20/45), the lane budget (20) and the verification budget
  (2 per criterion, cap 20) are stated identically wherever they appear (table above).
- **The end-event rule** — overlay `:94-107` and skill `:106-121` carry the same closed set (four
  actions), the same prohibition ("It must not be another read, search, or browse of the same
  subject"), the same one-exception-per-phase clause and the same incompleteness clause.
- **The frozen target set and the re-read rule** — overlay `:115-133` and skill `:51-54`, `:125-127`
  agree on "written before the first read and frozen when it is written", on the one logged change
  counting against the budget, and on "The second read of a path needs a reason and the third stops it".
- **The four verification end conditions** — overlay `:151-162` and skill `:144-151` are the same four
  conditions with the same required actions.
- **Severity vocabulary** — overlay `:379` and skill `:505-511` use the same four classes
  (Blocking / Material / Non-blocking / Out of scope).
- **Requirement verdicts vocabulary** — skill `:781-788` (`met` / `not met` / `not demonstrated` /
  `not in scope`) and the Tester mapping are consistent with `runtime-note.md:76-101`.
- **No Jcode surface leaks** into the three shipped policy files (grep over
  `jcode|swarm list|swarm message|swarm stop|swarm await|swarm_stall|autoreview|autojudge|/review|/judge|force|ambient`
  → 0 hits in `prompt-overlay.md`, `swarm-prompt.md`, `skills/swarm-engineering/swarm-engineering.md`;
  all hits are in `runtime-note.md`, which documents the change by design, `:47-54`).
- **Overlay §11 / §12 preamble** — `prompt-overlay.md:427-433` names `swarm-prompt.md` and the
  `swarm-engineering` Skill, both of which exist and are shipped.
- **Skill §1** — "its section 12 is the swarm orchestration policy" (`skills/swarm-engineering/swarm-engineering.md:10-11`)
  matches `prompt-overlay.md:430` exactly in title and content.
- **Craft inventory** — nine craft files on disk, nine `{{swarm:*}}` placeholders, nine registered
  skill names; the skill's §10 list (`skills/swarm-engineering/swarm-engineering.md:672-675`) is
  byte-identical to the canonical (`f301fe0` SKILL.md `:667-670`), so the craft-skill names are
  inherited, not introduced.
- **Canonical comparison** — the working-tree canonical equals `f301fe0` for all three files
  (552 / 110 / 862 lines at `git show f301fe0:…`, identical to the working tree), so the
  inherited-vs-introduced judgement rests on the commit the adaptation record names.

---

## Target-list coverage

| # | target item | status |
| --- | --- | --- |
| 1 | `prompt-overlay.md` — numerics, surfaces, §-references | **covered** (all 12 §-refs resolved; numeric table above; surfaces table above) |
| 2 | `skills/swarm-engineering/swarm-engineering.md` — same + heading/body mismatches | **covered** (all 19 §-refs resolved; every heading read against its body — two mismatches, F1/F2) |
| 3 | `swarm-prompt.md` — brief fields, surfaces, budget match | **covered** (0 headings; brief fields `:58-79`; budget `:72-73`, `:98-99`, `:120`; surfaces `:8-13`, `:18-24`, `:27-38`, `:41-53`, `:122-142`) |
| 4 | `runtime-note.md` — surfaces, numbers, file references | **covered** (6 §-refs; every file reference resolved; no numeric constant stated here) |
| 5 | `docs/host-adaptation.md` + `.json` — what was deliberately adapted | **covered** (24 rows read; used to classify F1 and F2 as *introduced*) |
| 6 | headings of the nine craft files | **covered** (headings only, for reference resolution) |
| 7 | canonical counterparts (inherited vs introduced) | **covered** (`f301fe0` for all three; §14/§14.1 and §10 compared) |

**Not covered (and why):** `index.js`, `test/**`, `README.md` and `docs/validation/**` are excluded by
the requirement set, so the composed views, the test suites and the bundle README were not read;
`docs/validation/**` is out of scope by the shared constraints. The canonical's `README.md` was not
read. `docs/host-adaptation.md`'s per-section hashes were not recomputed — that is R-B2's check, not
mine (I used the record only to classify deliberate adaptations). The `.agents/requirements/` and
`.agents/reports/` trees were read only as far as my own requirement set and the board task.

---

## Checks that could not be performed, and why

- **The "5 s TTL" and "8000" constants cannot be verified** from the audited scope: they appear in
  none of the four documents and in none of the canonical files (**F5**); the surface that owns them
  (`index.js`) is excluded from this audit.
- **No runtime check was performed.** The host was not asked to run anything; every statement above
  is a reading of shipped text, so "the shipped text says X" is verified, "the host behaves like X"
  is not.
- **The mojibake at `docs/host-adaptation.md:1`** (bytes `e9 88 a5 3f` where an em dash belongs; also
  at `:5`, `:7`) was observed while reading the adaptation record. It is **R-E1's** finding, not mine;
  it is noted here only so the parent has it in one place.

---

## Files and commands used

Read: `prompt-overlay.md` (559 lines), `swarm-prompt.md` (142), `skills/swarm-engineering/swarm-engineering.md`
(889), `runtime-note.md` (262), `docs/host-adaptation.md` (100), `docs/host-adaptation.json` (281),
`.agents/requirements/swarm-plugin-consistency-audit.md` (195), canonical `config/prompt-overlay.md`,
`config/swarm-prompt.md`, `config/skills/swarm-engineering/SKILL.md`, plus the headings of the nine
craft files. Commands: `git -C D:\project\lazible-jcode show f301fe0:<path>` (canonical sections 14,
14.1, 10, 2.2.2, 2.3.2); `Select-String` over the four shipped files for budgets, corpus figures,
`§`/section references, `.md` file references and Jcode surfaces; a heading inventory of
`skills/swarm-engineering/**`; byte/line counts of the three shipped files and the three canonical
files.

**Investigation tool calls: 27 of 40.** No file in the bundle was modified except this report.
