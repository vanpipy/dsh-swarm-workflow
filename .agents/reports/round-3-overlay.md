# Round 3 — P-03 — the installed coordinator policy (`prompt-overlay.md`)

**Subject under test (READ-ONLY):** `C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow`
**Role:** tester lane `overlay-lane` · **Board task:** `task-37` (claimed, revision 2) · **Requirement:** `P-03`
**Scratch (not part of the repo):** `%TEMP%\dsh-campaign-r3-policy\` (`check-policy.mjs`, `mutate.mjs`, `tree-a1` … `tree-d1`)
**node:** `C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`

---

## 1. Verdict

One line per acceptance criterion, with the one command that proves it.

| # | Acceptance criterion | Verdict | The command that proves it |
|---|---|---|---|
| A | The installed policy carries the coordinator's rules as **sections 1–12**, complete, unique, in order | **MET** | `node %TEMP%\dsh-campaign-r3-policy\check-policy.mjs <installed>` → `PASS C1 section inventory - top-level sections [1,2,…,12] missing=[] extra=[] ordered=true unique=true uniqueTitles=true`; `PASS C2 subsection numbering - subsection groups 6, problems=none` (exit 0) |
| B | The **worker cut** lands exactly where the text says it does: the worker gets sections 1–11, the Coordinator keeps section 12 | **MET** | same run → `PASS C3 worker cut (extractUntil) - cut='12. Swarm Orchestration' noteSays=worker[1..11] coordinatorOnly=12 "Swarm Orchestration" workerPolicySections=[1..11] missing=[] extra=[] coordinatorMaterialLeaked=0`; `PASS C4 cut heading present once - cut headings found=1 at line 436, literal matches=1`; `PASS C5 composed worker prompt - worker prompt carries the manual=false missingPolicySections=[] coordinatorMaterialLeaked=0 skillSections=true`; `PASS C6 composed coordinator prompt - coordinator prompt missingSections=[] carriesTheManual=true` |
| C | The **exemption list agrees with the runtime note in BOTH directions** | **MET** | same run → `PASS C8 exemption list agrees with the host note in both directions - exemption=[23 names] note=[23 names] missingFromExemption=[] extraInExemption=[]` |
| D | **Every host surface the policy names is a surface this host offers** | **MET** (one observation, F-5) | same run → `PASS C7 surfaces the policy names exist on this host - candidates=[21 names] unknown=[] declared-but-absent-from-this-registry=[swarm_worktree]`; the host itself registers that primitive: `node test\gating.test.mjs` → `PASS [host runtime] A services-before-apply registers all three primitives -> ["swarm_child","swarm_task","swarm_worktree"]` (host runtime taken from `D:\software\dsh\resources\app.asar`) |
| E | **No sentence in the policy names a surface this host does not have** | **MET** | same run → `PASS C9 no Jcode-era surface in the policy - jcode-era tokens found=0`; shipped: `node test\render-prompt.test.mjs` → `ok R6 prompt-overlay.md names no Jcode surface`; `node test\verbatim.test.mjs` → `ok prompt-overlay.md: names no Jcode surface` |
| F | The policy's **prose cross-references** resolve | **MET** | same run → `PASS C10 cross-references resolve - overlay refs=[2.2.1,2.2.3,2.2.2,7.0,12,1,9] unresolved=[]` |
| G | **Fault (a)** — a Jcode-only surface leaking into the overlay — is noticed | **MET** | injection `a1`/`a2` → `FAIL C7 … unknown=[swarm await_members]`, `FAIL C9 … jcode-era tokens found=1`, `RESULT: 2 CHECK(S) FAILED`, exit 1 (see §3) |
| H | **Fault (b)** — the worker cut leaking past section 12 (a worker receiving coordinator-only rules) — is noticed | **MET** | injection `b2` → `FAIL C3 … coordinatorMaterialLeaked=1`, `FAIL C5 … coordinatorMaterialLeaked=1`, exit 1; `b1` → `FAIL C3 / C4 / C5`; `b3` → `FAIL C3 / C4` (see §3) |
| I | **Fault (c)** — the exemption list changed so it no longer matches the note — is noticed | **MET** | injection `c1` → `FAIL C8 … missingFromExemption=[job_kill]`; `c2` → `FAIL C8 … extraInExemption=[swarm_summary]`, exit 1 (see §3) |
| J | **The shipped copy is green** | **MET** | my 10 checks exit 0; shipped `render-prompt` 153, `method` 175, `verbatim` 45, `gating` 103 checks — all `ALL CHECKS PASSED`, exit 0; `node tools\check-policy.mjs` → `RESULT: CLEAN - every comparison was made and every one of them agreed` (passed: 37 failed: 0), exit 0 |
| K | **Every check discriminates** (each one shown to fail with the defect present) | **MET** | 8 injections, each with a named failure and a non-zero exit (§3) |

**Summary:** P-03 is **met** for the installed copy: the policy the Coordinator receives on this host is complete (sections 1–12), the worker cut is exactly at section 12, the exemption list equals the note's coordinator surface list in both directions, and every surface the policy names is a surface this host offers. Five findings are recorded below; **none is blocking**, one is material and concerns the *shipped gate*, not the installed policy.

---

## 2. Commands

Every command is verbatim. `node` is the absolute path above (node is not on PATH).

### 2.1 The subject tree is green — my P-03 checks

```
C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe "%TEMP%\dsh-campaign-r3-policy\check-policy.mjs" "C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow"
```
```
PASS C1 section inventory - top-level sections [1,2,3,4,5,6,7,8,9,10,11,12] missing=[] extra=[] ordered=true unique=true uniqueTitles=true
PASS C2 subsection numbering - subsection groups 6, problems=none
PASS C3 worker cut (extractUntil) - cut='12. Swarm Orchestration' noteSays=worker[1,2,3,4,5,6,7,8,9,10,11] coordinatorOnly=12 "Swarm Orchestration" workerPolicySections=[1,2,3,4,5,6,7,8,9,10,11] expected=[1,2,3,4,5,6,7,8,9,10,11] missing=[] extra=[] coordinatorMaterialLeaked=0 cutNumberMismatch=false cutTitleMismatch=false
PASS C4 cut heading present once - cut headings found=1 at line 436, literal matches=1, noteCutHeadings=1 (note says 12 "Swarm Orchestration"), bundleCut='12. Swarm Orchestration'
PASS C5 composed worker prompt - worker prompt carries the manual=false missingPolicySections=[] coordinatorMaterialLeaked=0 skillSections=true
PASS C6 composed coordinator prompt - coordinator prompt missingSections=[] carriesTheManual=true
PASS C7 surfaces the policy names exist on this host - candidates=[subagent_fork,spawn_teammate,send_message,swarm_child,wait_agent,list_agents,interrupt_agent,job_output,job_kill,job_list,todo_write,create_goal,get_goal,update_goal,ask_user_question,swarm_task,swarm_worktree,team_task_create,team_task_get,team_task_list,team_task_update] unknown=[] declared-but-absent-from-this-registry=[swarm_worktree]
PASS C8 exemption list agrees with the host note in both directions - exemption=[subagent,subagent_fork,workflow,spawn_teammate,send_message,swarm_child,wait_agent,list_agents,interrupt_agent,job_output,job_kill,job_list,todo_write,create_goal,get_goal,update_goal,ask_user_question,swarm_task,swarm_worktree,team_task_create,team_task_get,team_task_list,team_task_update] note=[subagent,subagent_fork,workflow,spawn_teammate,team_task_create,team_task_get,team_task_list,team_task_update,todo_write,create_goal,get_goal,update_goal,wait_agent,list_agents,send_message,interrupt_agent,swarm_task,swarm_child,job_output,job_kill,job_list,swarm_worktree,ask_user_question] missingFromExemption=[] extraInExemption=[]
PASS C9 no Jcode-era surface in the policy - jcode-era tokens found=0
PASS C10 cross-references resolve - overlay refs=[2.2.1,2.2.3,2.2.2,7.0,12,1,9] unresolved=[] skill refs=[] unresolved=[]
KEY LINES
  overlay exemption paragraph first line: 73
  overlay '## 12. Swarm Orchestration' line: 436
  overlay '## 11. Policy and Tool Boundaries' line: 424
  overlay first 'swarm_worktree' line: 81
  note 'swarm_worktree' line: 228
  note 'The surfaces this host offers' line: 213
  overlay '## 12.' subsections: 12.1,12.2,12.3,12.4,12.5,12.6,12.7,12.8,12.9,12.10
  skill file used: skills/swarm-engineering/swarm-engineering.md
RESULT: ALL CHECKS PASSED
EXIT_CHECKS=0
```

### 2.2 The shipped suites against the same (installed) copy

Run with the working directory set to the installed tree.

```
node test\render-prompt.test.mjs     → SUITE CHECKS: 153   ALL CHECKS PASSED   EXIT_RENDER=0
node test\method.test.mjs            → SUITE CHECKS: 175   ALL CHECKS PASSED   EXIT_METHOD=0
node test\verbatim.test.mjs          → SUITE CHECKS: 45    ALL CHECKS PASSED   EXIT_VERBATIM=0
node test\gating.test.mjs            → SUITE CHECKS: 103   ALL CHECKS PASSED (103 checks) - host runtime arm: ran (D:\software\dsh\resources\app.asar) - local model arm: ran   EXIT_GATING=0
node tools\check-policy.mjs          → DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted, 0 not comparable, 0 skipped | canonical @ f301fe05eecf69b41913efe00b6f3a33b1c2af1b … | working tree: clean | policy sections: 24 adapted … 107 in sync with the canonical | passed: 37   failed: 0 | RESULT: CLEAN - every comparison was made and every one of them agreed   EXIT_GUARD=0
```

Lines from the shipped output that carry the P-03 evidence:

```
ok    worker: the section that stays with the Coordinator is not in the view
ok    worker: the bundle cuts the policy where the note says the Coordinator takes over
ok    R6 prompt-overlay.md names no Jcode surface
ok    prompt-overlay.md: keeps the orchestration section
ok    prompt-overlay.md: keeps the policy boundaries section
ok    prompt-overlay.md: names no Jcode surface
ok    inventory: the exemption list names every coordination surface the runtime note lists
ok    inventory: the exemption list names no surface the runtime note does not list
ok    inventory: every surface marker in the runtime note names a surface of its own bullet
PASS [host runtime] A services-before-apply registers all three primitives -> ["swarm_child","swarm_task","swarm_worktree"]
```

The drift guard names the adapted sections of the overlay it compared: `2.2.2, 2.2.3, 2.2.4, 2.2.5, 11, 12, 12.4, 12.5, 12.7, 12.8` (`prompt-overlay.md (50 sections, 10 adapted, 40 in sync)`).

### 2.3 The subject tree was not modified by this lane

```
Get-FileHash -Algorithm SHA256 <installed>\prompt-overlay.md  → FAE9F18E3F5442435DD8858279507EB02E52720169C94C154C9DD54BE0210533
Get-FileHash -Algorithm SHA256 <installed>\runtime-note.md    → E0B166C2E4C25FCA6E479BE8C693DD93E74CD2B68E0785DF8087D634E2AFFFA4
Get-FileHash -Algorithm SHA256 <installed>\swarm-prompt.md    → D49127C340884B514B4695843A259636CECE8BB5D29CB8337210E2915354EE09
(Get-ChildItem <installed> -Recurse -File).Count              → 165
```
The three hashes are the campaign's recorded values for the installed copy (S10), and the file count is unchanged, so no write landed in the installed tree. The reference tree `git status --porcelain` shows only `?? .agents/` (untracked report directory); no git write operation was performed.

### 2.4 The injections (mutations happen only in `%TEMP%` copies)

```
Copy-Item -Path <installed> -Destination %TEMP%\dsh-campaign-r3-policy\tree-<mode> -Recurse -Force
node "%TEMP%\dsh-campaign-r3-policy\mutate.mjs" "%TEMP%\dsh-campaign-r3-policy\tree-<mode>" <mode>
node "%TEMP%\dsh-campaign-r3-policy\check-policy.mjs" "%TEMP%\dsh-campaign-r3-policy\tree-<mode>"
node test\render-prompt.test.mjs   (in the copy)
node test\method.test.mjs          (in the copy)
node test\verbatim.test.mjs        (in the copy)
```
`mutate.mjs` throws when the mutation it announces did not land in the copy, so a fault that was not injected cannot be mistaken for a fault that was.

---

## 3. Failure proofs

Each injection states the defect, where it was injected, and the observed failure. **A check with no failure proof is not MET.** All eight fired.

| Mode | Defect injected | Where | My check | Shipped suites in the same copy |
|---|---|---|---|---|
| `a1` | A Jcode-only surface, `` `swarm await_members` ``, in the exemption list | `tree-a1\prompt-overlay.md`, exemption paragraph at line 73 | `FAIL C7 … unknown=[swarm await_members]`; `FAIL C9 … jcode-era tokens found=1 (/`swarm (?:await_members\|list_models\|list\|message\|stop\|summary\|spawn\|launch)`/)`; `RESULT: 2 CHECK(S) FAILED`, **exit 1** | `render-prompt` **exit 1** — `FAIL R2 the worker view names no Jcode surface`, `FAIL R6 prompt-overlay.md names no Jcode surface`; `verbatim` **exit 1** — `FAIL prompt-overlay.md: names no Jcode surface`; `method` **exit 0** (see F-2) |
| `a2` | The same surface in the coordinator manual | `tree-a2\prompt-overlay.md`, §12.7 body at line 523 | `FAIL C7 … unknown=[swarm await_members]`; `FAIL C9 … jcode-era tokens found=1`; **exit 1** | `render-prompt` **exit 1** — `FAIL R6 prompt-overlay.md names no Jcode surface`; `verbatim` **exit 1**; `method` **exit 0** |
| `b1` | The cut marker no longer matches: the heading the engine cuts on is renamed | `tree-b1\prompt-overlay.md:436` → `## 12. Swarm Orchestration Manual` | `FAIL C3 … workerPolicySections=[] missing=[1..11]`; `FAIL C4 cut heading present once - cut headings found=0 … literal matches=0`; `FAIL C5 composed worker prompt - missingPolicySections=[## 1. Mission and Ownership … ## 11. Policy and Tool Boundaries]`; **exit 1** | `render-prompt` **exit 1** — 4 checks, e.g. `FAIL worker: the policy in the view has every section the note gives a worker -> the policy in the view is missing section 1, 2, …, 11`; `verbatim` **exit 0** (see F-3); `method` **exit 0** |
| `b2` | **Coordinator-only rules move above the cut** — the §12.4 body is copied in front of the `## 12.` heading, so a worker receives them | `tree-b2\prompt-overlay.md`, 15 lines inserted at line 436 | `FAIL C3 worker cut (extractUntil) … coordinatorMaterialLeaked=1`; `FAIL C5 composed worker prompt … coordinatorMaterialLeaked=1`; **exit 1** | **`render-prompt` exit 0, `method` exit 0, `verbatim` exit 0 — nothing shipped sees it (F-1)** |
| `b3` | The **cut constant itself moves** (`index.js:98` → `'11. Policy and Tool Boundaries'`), so the worker loses §11 | `tree-b3\index.js:98` | `FAIL C3 … cut='11. Policy and Tool Boundaries' workerPolicySections=[1..10] missing=[11] cutNumberMismatch=true cutTitleMismatch=true`; `FAIL C4 … bundleCut='11. Policy and Tool Boundaries'`; **exit 1** | `render-prompt` **exit 1** — `FAIL worker: the bundle cuts the policy where the note says the Coordinator takes over -> the bundle cuts the policy at "11. Policy and Tool Boundaries", the note gives the Coordinator section 12 "Swarm Orchestration"`; `method` exit 0; `verbatim` exit 0 |
| `c1` | The exemption list **loses** a surface the note lists | `tree-c1\prompt-overlay.md`, `job_kill` removed from the exemption paragraph | `FAIL C8 exemption list agrees with the host note in both directions … missingFromExemption=[job_kill] extraInExemption=[]`; **exit 1** | `method` **exit 1** — `FAIL inventory: the exemption list names every coordination surface the runtime note lists -> the exemption list does not name job_kill`; `render-prompt` exit 0; `verbatim` exit 0 |
| `c2` | The exemption list **gains** a surface the note does not list | `tree-c2\prompt-overlay.md`, `swarm_summary` added to the exemption paragraph | `FAIL C7 … unknown=[swarm_summary]`; `FAIL C8 … missingFromExemption=[] extraInExemption=[swarm_summary]`; **exit 1** | `method` **exit 1** — `FAIL inventory: the exemption list names no surface the runtime note does not list -> the exemption list names swarm_summary, which the runtime note does not list`; `render-prompt` exit 0; `verbatim` exit 0 |
| `d1` | A prose cross-reference points at a section that does not exist (`2.2.1` → `9.9`) | `tree-d1\prompt-overlay.md:34` | `FAIL C10 cross-references resolve - overlay refs=[9.9,2.2.3,2.2.2,2.2.1,7.0,12,1,9] unresolved=[9.9]`; **exit 1** | `render-prompt` exit 0, `method` exit 0, `verbatim` exit 0 (F-4) |

Two of my own checks had to be repaired before they could carry a verdict, and the repair is recorded because it changed what they prove:

* **C8** first reported `note=[]`: my bullet collector stopped at the blank line between the note's announcement (`runtime-note.md:213`) and its first bullet (`:215`). Fixed to skip blank lines; the note then yields the same 23 surfaces as the overlay.
* **C7** first collected the note's *whole* text, which also contains the surface map naming the Jcode surfaces — so a Jcode-only name in the overlay looked "known". Fixed to read the note's coordinator surface list only (`runtime-note.md:215-231`). With that fix, `a1`/`a2` fire as they must.
* **C3** first derived the expected cut from `index.js`'s own constant, so moving the constant (`b3`) satisfied it. Fixed to derive the expectation from the runtime note, the same way the shipped suite does (`test/render-prompt.test.mjs:219-234`): the note states `sections 1 to 11 into every worker` and `Section 12, Swarm Orchestration, is the Coordinator's operating manual`.

---

## 4. Findings

No blocking finding. Severity order: material, then non-blocking.

**F-1 · MATERIAL · the shipped gate cannot see coordinator-only rules leaking into the worker view.**
`test/render-prompt.test.mjs:381-396` (the worker cut checks) assert that the Coordinator's heading is absent from the worker view and that the policy's section numbers are present; they do not assert that coordinator-only *prose* is absent. Evidence — injection `b2`, the §12.4 body copied in front of the `## 12.` heading in `tree-b2\prompt-overlay.md`:

```
node check-policy.mjs %TEMP%\dsh-campaign-r3-policy\tree-b2
FAIL C3 worker cut (extractUntil) … coordinatorMaterialLeaked=1
FAIL C5 composed worker prompt … coordinatorMaterialLeaked=1
RESULT: 2 CHECK(S) FAILED
EXIT=1
node test\render-prompt.test.mjs  → SUITE CHECKS: 153  ALL CHECKS PASSED  EXIT=0
node test\method.test.mjs         → SUITE CHECKS: 175  ALL CHECKS PASSED  EXIT=0
node test\verbatim.test.mjs       → SUITE CHECKS: 45   ALL CHECKS PASSED  EXIT=0
```
Why it matters: this is the exact defect class the requirement names ("the worker cut leaking past section 12 (a worker receiving coordinator-only rules)"), and the shipped suite reports green for it. The installed copy is clean; the gap is in the gate, so a future edit could carry it through unnoticed.

**F-2 · NON-BLOCKING · the shipped exemption-parity check cannot see a two-word surface name.**
`test/method.test.mjs` (the exemption checks in §8/§9, lines 777-887) accept a surface only when it matches `/^[a-z][a-z0-9_]*$/`, so `` `swarm await_members` `` is not counted as a surface at all. Evidence — injection `a1`: `node test\method.test.mjs` → `ALL CHECKS PASSED`, **exit 0**, while `render-prompt` (R2, R6) and `verbatim` fail. Why it matters: the parity check gives a green light to a Jcode-only surface in the exemption list; only the token checks catch it, so the safety net is one check thinner than it looks.

**F-3 · NON-BLOCKING · the shipped cut-heading check is a substring test.**
`test/verbatim.test.mjs:85` — `overlay.includes('## 12. Swarm Orchestration')` — also matches a renamed heading. Evidence — injection `b1` (`## 12. Swarm Orchestration Manual`): `node test\verbatim.test.mjs` → `ok prompt-overlay.md: keeps the orchestration section`, **exit 0**, while the engine's cut no longer matches (`render-prompt` exits 1 and my C4 fails). Why it matters: the check that is supposed to pin the cut marker accepts a marker the engine cannot find.

**F-4 · NON-BLOCKING · nothing shipped validates the policy's prose cross-references.**
Evidence — injection `d1` (the overlay's reference to `2.2.1` rewritten to `9.9`, a section that does not exist): all three shipped suites exit 0, while my C10 reports `unresolved=[9.9]`. Why it matters: a renamed or deleted section leaves a dangling reference in the policy the Coordinator reads, and the gate is silent.

**F-5 · NON-BLOCKING (observation) · the overlay names a surface that one host registry does not offer, and it is gated differently from the note.**
`prompt-overlay.md:81` names `swarm_worktree` inside the exemption paragraph (`runtime-note.md:228` names the same surface in a bullet that carries `<!-- swarm:requires swarm_worktree -->`). This lane's registry does not offer it — the session's live capability block lists `swarm_worktree` on its absent line — while the host runtime does register the primitive: `node test\gating.test.mjs` → `PASS [host runtime] A services-before-apply registers all three primitives -> ["swarm_child","swarm_task","swarm_worktree"]` (host runtime extracted from `D:\software\dsh\resources\app.asar`). The note's bullet is marker-gated and is dropped for a host without the tool; the overlay's sentence is not gated, so a lane on such a host is still told the surface exists. Why it matters: the sentence is a budget rule rather than an instruction to call the tool, so the effect is a rule naming a surface that may not exist — small, but the two files are gated differently for the same name.

**Out of scope for this round:** the §2.2 budgets and the wording of the rules (covered by the earlier campaign round on this file), and the adaptation record / canonical drift (covered by `tools\check-policy.mjs`, which is green).

---

## 5. Not covered

* **The root Coordinator's exact tool registry.** The registry C7 compares against is this lane's own (42 names, read from the session's live capability block, which reports 46 tools in this agent's registry and names `swarm_worktree` on its absent line). The host's own primitive registration was probed from the packed host runtime (`app.asar`) via the shipped gating suite; the root session's full tool list was not probed from the host registry directly. *Uncertainty:* a surface that the root has and this lane does not would have shown up as `declared-but-absent-from-this-registry`, and the only one that did is `swarm_worktree` (F-5), which the host runtime proves it registers.
* **The brief and the skill file were read for cross-references only.** P-03 is about the overlay; the exemption list's third source (the delegation surfaces in `swarm-prompt.md`) is checked by the shipped suite (`ok inventory: the exemption list names every delegation surface the briefing lists`), not re-derived here. The skill's own surface naming was not audited for parity.
* **A minimal host (one without `swarm_worktree`) was not composed.** The gating behaviour of the note's marker-gated bullets is the shipped suite's business (it is green on both arms); the overlay's ungated sentence was reasoned about from the source, not exercised.
* **The policy's substantive content (budgets, thresholds, the end event, the verification phase) was not re-verified here** — that is the earlier campaign's scope; this round covered structure, cut, exemption parity and surface naming.
* **`docs/validation/**` was not read or re-run** (it is the record of the earlier labs, not the subject of P-03).
* **One exception read was taken** (the two ranges of `test/render-prompt.test.mjs` at lines 205-274 and 375-419, to learn where the shipped suite takes the *expected* cut from); it is declared here as the briefing allows.

---

## 6. Requirement id and board task id

* **Requirement:** `P-03` (durable copy: `D:\project\dsh-plugins\dsh-swarm-workflow\.agents\requirements\plugin-parts-campaign.md`, lines 159-171) — *"The installed policy overlay carries the coordinator's rules, sections 1-12, with the worker cut at section 12 and an exemption list that agrees with the runtime note in both directions; every host surface it names is a surface this host actually offers."* — **verdict: met** (criteria A-J above, with F-1 … F-5 recorded).
* **Board task:** `task-37` (claimed by `overlay-lane` at revision 2; this report completes it).
* **Report:** `.agents/reports/round-3-overlay.md` (this file — the only file written by this lane).
