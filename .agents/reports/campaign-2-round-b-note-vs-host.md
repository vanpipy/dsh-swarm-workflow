# Campaign 2 — Round B: the shipped note against the real host

- **Requirement:** V2-02 (`.agents/reports/campaign-2-round-b-note-vs-host.md` is its declared source)
- **Board task:** task-62 (claimed, revision 3, owner `doc-lane`)
- **Role:** Tester — read-only on every tree; this report and the probe scripts under `%TEMP%` are the only writes.
- **Subject under test:** the INSTALLED copy — `C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow` (the GitHub tarball of commit `98b187a0f3012a2e5bad1558ef3698e00c91f822`).
- **Reference tree** (where fixes land): `D:\project\dsh-plugins\dsh-swarm-workflow` @ `98b187a0f3012a2e5bad1558ef3698e00c91f822`.
- **Canonical:** `D:\project\lazible-jcode\config` @ `f301fe05eecf69b41913efe00b6f3a33b1c2af1b` — read-only, never written.
- **Host under test:** the packed container `D:\software\dsh\resources\app.asar`.
- **Node:** `D:\software\dsh\resources\runtime\primary-runtime\dependencies\node\bin\node.exe` (v24.21.0) — not on PATH.

## 1. Conclusion

**V2-02 is MET by the shipped note, with one gap in the shipped CHECK: the check does not assert the note's internal consistency.** The note as installed tells the truth about the host on every point the requirement names; the shipped check verifies all of them and can be made to fail; but a note that contradicts itself still passes that check, and the task's acceptance criteria name the internal consistency explicitly.

| # | Acceptance criterion | Verdict | The one command that proves it |
|---|---|---|---|
| AC-1 | Every model-facing host tool is named by the note or carries an exception with a reason | **MET** | `node.exe probe4.mjs` → `E COVERAGE=62/62`, `E UNNAMED_AND_NOT_EXCEPTED(0)=`, `E EXCEPTIONS_WITHOUT_REASON=` |
| AC-2 | The skill count is the real one | **MET** | `node.exe probe4.mjs` → `C SKILL_COUNT_WORD=ten`, `C INSTALLED_SKILL_FILES(10)` |
| AC-3 | The review/authorization wording matches the host's actual mechanism | **MET** | `node.exe probe4.mjs` → `A HOST_COMMANDS(compact,export,feedback,file,goal,permission,plan)`, `F NOTE_HAS_AUTO_PRESET_CLAIM=true`, `F NOTE_SAYS_FLAG_IS_NOT_THE_SWITCH=true` |
| AC-4 | The plugin's own three tools are labelled as the plugin's | **MET** | `node.exe probe4.mjs` → `D LABEL swarm_task => LABELLED`, and the same for `swarm_child`, `swarm_worktree` |
| AC-5 | The host's own `create_worktree` is named | **MET** | `node.exe probe4.mjs` → `F NOTE_NAMES_CREATE_WORKTREE=true` |
| AC-6 | The note does not contradict itself | **MET for the note as installed / NOT ASSERTED by the check** | `node.exe probe4.mjs` → all `F …=true` (the installed note is consistent); the counter-proof is in §3.4 NEG-3: a note that contradicts itself passes all 17 shipped checks (`ALL CHECKS PASSED`, exit 0) |
| AC-7 | The check fails on a copy of the note with one tool name deleted | **MET** | §3.4 NEG-1 → `FAIL every model-facing tool the host ships is named in the note or listed with a reason - not named and not excepted: web_fetch`, exit 1 |

**Threshold that ended the investigation:** *verdict established* — every acceptance criterion has a verdict that names its command and output. The round used 14 tool calls of the 30 budget (2 of them context compressions), so no budget-based limit was reached.

**The note and the check are the ones the Lead shipped:** the installed note and the reference note are byte-identical (24,038 bytes, CR=0, LF=322, SHA-256 `EE150D04810B9346D527946D1D50B9D299AB79BFF090DA72577546B5FF7D3E91`), and the installed check and the reference check are byte-identical (14,253 bytes, SHA-256 `C124AF25B7D2CADE60C1A6B6F345D9080C4EEC2AA57D2F94F71446A565AD334A`). Nothing in either tree was touched by this round.

## 2. Method

Four probes under `%TEMP%\dsh-c2-roundb\`, all reading the host **in place** out of the packed container (no extraction of the whole tree):

```powershell
$node = 'D:\software\dsh\resources\runtime\primary-runtime\dependencies\node\bin\node.exe'
& $node 'C:\Users\leroy\AppData\Local\Temp\dsh-c2-roundb\probe1.mjs'   # the host's tool service
& $node 'C:\Users\leroy\AppData\Local\Temp\dsh-c2-roundb\probe2.mjs'   # the installed note + the installed check
& $node 'C:\Users\leroy\AppData\Local\Temp\dsh-c2-roundb\probe3.mjs'   # the inventory, the note, the shipped check, negative proof 1
& $node 'C:\Users\leroy\AppData\Local\Temp\dsh-c2-roundb\probe4.mjs'   # the corrected inventory + the note's claims
```

The reader is the bundle's own `D:\project\dsh-plugins\dsh-swarm-workflow\test\lib\asar.mjs` (`readAsarHeader`), and every file is read with `readSync(fd, buf, 0, entry.size, base + Number(entry.offset))` — the container is never unpacked.

**Five probe defects were mine, not the host's and not the check's.** They are recorded here because three of them first produced a wrong number that would have become a false finding:

| Defect | Symptom | Fix |
|---|---|---|
| the zod-default resolver could not cross the `)` in `z.string()` | the `workflow` tool was missing (61 names instead of 62) | allow `)` before `.default("literal")` |
| the skill-count regex searched one line | "NOT FOUND" — the note wraps the phrase across a line break | match against the whitespace-flattened text |
| the label lookup took the first line mentioning the tool | "NOT LABELLED" — it found the section paragraph, not the bullet | find the line that starts `- \`swarm_task\`` |
| the exception-block regex required a `const` prefix the source does not use | 0 exceptions parsed, so four assertions were meaningless | match `EXCEPTIONS\s*=\s*\{` |
| a regex literal written where a value was expected | `SyntaxError: Unexpected token '.'` | `P('F …=' + /…/.test(flat))` |

**Byte counts:** the probes report the decoded string length; the files on disk are larger because of multi-byte characters (the note has 48 of them): the note is **24,038 bytes** on disk and 23,942 characters; the check is **14,253 bytes** on disk and 14,247 characters. Both figures are correct for their own measure.

## 3. The evidence, per check

### 3.1 What the host really exposes to the model

`probe1.mjs` extracted `dsh/node_modules/@deepseek-ai/dsh-tools/lib/index.js` from the container (161,962 bytes, 3,811 lines) and read it:

- **The host's tool registry is dynamic.** `dsh-tools/lib/index.js` holds the `ctx.tools` service — `const tool = {` (L851), `register(definition) {` (L2974), `restrict(filter) {` (L2991), `view(scope) {` (L3055), `const inherited = new Map(this.layers.global.tools.entries());` (L3058) — and carries **no static table** of model-facing tool names (`CANDIDATE_TABLE_LINES=0`: not one line carries three or more quoted snake_case tokens).
- One name is reserved rather than registered: `const RUN_CODE_NAME = "run_code";` (L955), and `if (name === "run_code") throw new Error(\`tool name "${RUN_CODE_NAME}" is reserved for the PTC mode presentation transport and cannot be registered or shadowed\`);` (L2981).

⇒ The model-facing names come from the host's own tool packages (each `ctx.tools.register(defineTool({ name: … }))`) plus the reserved transport, so the enumeration the shipped check performs is the right one. **Defect this catches:** a static table in `dsh-tools` would have meant the check's package sweep was looking in the wrong place.

`probe4.mjs` enumerates the names with the rule verified against the source (a literal name; else `const IDENT = "literal"`; else `IDENT: z.…default("literal")` for a destructured config key; plus the YAML `toolName:` rule that carries the `subagent_fork` rename):

```
A HOST_TOOL_COUNT=62
A WORKFLOW_PRESENT=true RUN_CODE_PRESENT=true
A HOST_COMMANDS(compact,export,feedback,file,goal,permission,plan)
```

- **62 model-facing tools** — the Lead's figure, independently reproduced (the 61 in the earlier inventory plus `run_code`).
- **7 host commands, none of them a review command** — `compact, export, feedback, file, goal, permission, plan`. **Defect this catches:** a host that shipped a `/review` command would make the note's "no native review or judge command" false, and this enumeration is what proves it.

The 62 names: ask_user_question, bash, cordis_inspect_list, cordis_inspect_query, create_goal, create_worktree, edit, exit_plan_mode, get_goal, glob, grep, interrupt_agent, job_kill, job_list, job_output, list_agents, list_mcp_resource_templates, list_mcp_resources, list_subagent_models, load_workspace_dependencies, plugin_manager, plugin_market, present, pwsh, ralph, read, read_image, read_mcp_resource, run_code, schedule_create, schedule_delete, schedule_list, schedule_update, send_message, session_event_read, session_event_search, session_event_trace, session_search, session_trace, skill, spawn_teammate, str_replace_editor, subagent, subagent_fork, team_task_create, team_task_get, team_task_list, team_task_update, terminal_close, terminal_list, terminal_open, terminal_read, terminal_send, terminal_signal, todo_write, update_goal, wait_agent, web_fetch, web_search, workflow, working_directory, write.

### 3.2 What the note says, and whether it is true

```
B NOTE_TOOL_NAMES(52)= host 49 bundle 3
B SECTION_NAMES_NOT_IN_HOST_OR_BUNDLE=
C SKILL_COUNT_WORD=ten
C SKILL_COUNT_CONTEXT="… a system-prompt section, ten skills and three pass-through primitives. The ten skills are"
C INSTALLED_SKILL_FILES(10)= skills/swarm-engineering/{developer,reviewer,shared,swarm-engineering,tester}.md
                            skills/swarm-engineering/languages/{go,java,python,rust,typescript}.md
D LABEL swarm_task     => LABELLED | - `swarm_task` — **this bundle's own tool, not a host surface** — the shared board in one call: read it, claim
D LABEL swarm_child    => LABELLED | - `swarm_child` — **this bundle's own tool, not a host surface** — your own child lanes: list, steer, stop.
D LABEL swarm_worktree => LABELLED | - `swarm_worktree` — **this bundle's own tool, not a host surface** — a retained Git worktree, so a lane gets …
E EXCEPTIONS_PARSED(13)= ralph session_search session_trace session_event_read session_event_search session_event_trace
                        str_replace_editor terminal_open terminal_read terminal_send terminal_close terminal_list terminal_signal
E EXCEPTED_NOT_IN_HOST_INVENTORY=
E EXCEPTED_BUT_NAMED_IN_NOTE=
E EXCEPTIONS_WITHOUT_REASON=
E UNNAMED_AND_NOT_EXCEPTED(0)=
E COVERAGE=62/62
F NOTE_HAS_NO_REVIEW_COMMAND_CLAIM=true
F NOTE_HAS_AUTO_PRESET_CLAIM=true
F NOTE_SAYS_FLAG_IS_NOT_THE_SWITCH=true
F MAP_ROW_SAYS_NO_REVIEW_COMMAND=true
F MAP_ROW_MENTIONS_THE_PERMISSION_PRESET=true
F NOTE_SAYS_THE_SCOPE=true
F NOTE_NAMES_THE_PLUGIN_OWN_TOOLS_AS_SUCH=true
F NOTE_NAMES_CREATE_WORKTREE=true
F NOTE_NAMES_SWARM_COMMAND=true
```

- **49 of the 62 host tools are named** in the note; the other **13 carry an exception with a reason**; coverage is **62/62** with nothing unnamed and unexcepted. **Defect this catches:** a host tool the note neither names nor excepts — the note would silently under-describe the host.
- **Every exception is a real host tool** (`EXCEPTED_NOT_IN_HOST_INVENTORY=` is empty — an exception for a tool that does not exist would be a fabricated reason), **none of them is also named in the note** (`EXCEPTED_BUT_NAMED_IN_NOTE=` is empty — a tool cannot be both excepted and named), and **every reason is substantial** (`EXCEPTIONS_WITHOUT_REASON=` is empty).
- The 13 reasons, verbatim from the shipped check: `ralph` — "the host ships a loop tool for a repeatable objective; it overlaps the bundle's own goal-round mechanism (create_goal), and the note names that instead"; the five `session_*` — "the session query service is installed in this profile, but the tool bundle that exposes it (dsh-tool-session-query) is not, so no session-search tool exists here"; `str_replace_editor` — "an editor variant of the file tools the note already names (read, write, edit)"; the six `terminal_*` — "the host's terminal bundle is not installed in this profile, so no terminal tool exists here".
- **The skill count is the real one**: the note says "ten skills and three pass-through primitives", the installed tree ships exactly ten skill files, and the note names all ten registered names.
- **The review wording matches the host's mechanism**: the note says the host ships no native review or judge command, and that what it does ship is a per-call LLM authorization review under the **Auto** permission preset, with "the switch is the preset, not a flag that reads \"enabled\"". The host agrees: its seven commands contain no review command, and the auto-review package registers no command and no tool of its own (it plugs into `ctx.permissionPresets`).
- **The plugin's own three tools are labelled as the plugin's** in all three coordinator bullets.
- **`create_worktree` is named**, and the note's section lead-in resolves the pair with "not installed in this profile": *"A name here means the host ships that tool, not that this session registers it."* — so naming a host tool that this profile does not install is not a contradiction.
- **The note's own claims do not contradict each other**: the surface-map row and the "Independent verification on this host" block say the same thing about the review mechanism, and the scope paragraph ("The claims this note makes about what this host does not have are scoped to the host packages that were read for it") covers the four claims that were not confirmable.

### 3.3 The shipped check — what it asserts, and that it passes

`node.exe C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow\test\host-surface.test.mjs` → **exit 0**, `SUITE ARM: host asar = ran (D:\software\dsh\resources\app.asar)`, `SUITE CHECKS: 17`, `ALL CHECKS PASSED`:

| # | The check's label | The defect it catches |
|---|---|---|
| 1 | the note states the true skill count | a note that claims one skill where the bundle registers ten |
| 2 | the note names every skill the bundle registers | a note that counts the skills but never names them |
| 3 | the note says the host has no native review or judge command | a note that promises a review command the host does not ship |
| 4 | the note states the per-call authorization review under the Auto preset | a note that hides the host's real review mechanism behind a flag that does not exist |
| 5 | the note names the `/swarm` command | a note that never tells the agent how to print the live capability block |
| 6 | the bundle registers a command of its own named swarm | the note naming a command the bundle does not actually register |
| 7 | the note marks `swarm_task` as the bundle's own tool, not a host surface | the bundle's own primitives being sold as host surfaces |
| 8 | the note marks `swarm_child` as the bundle's own tool, not a host surface | idem for `swarm_child` |
| 9 | the note marks `swarm_worktree` as the bundle's own tool, not a host surface | idem for `swarm_worktree` (and the confusion with the host's own `create_worktree`) |
| 10 | the note names the host's own `create_worktree` | the host's own worktree tool going unnamed |
| 11 | every model-facing tool the host ships is named in the note or listed with a reason | a host tool the note neither names nor excepts |
| 12 | no exception lists a tool the note names | an exception list that contradicts the note's own text |
| 13 | every exception carries a reason | an exception with no explanation |
| 14 | every tool the note's own tool section names exists in the host's inventory | the note naming a tool the host does not ship |
| 15 | the host ships no review command and no review tool | the host's own surface contradicting the note's claim |
| 16 | the host ships the per-call review gate under the Auto preset | the note's authorization claim resting on nothing in the host source |
| 17 | the auto-review gate registers no command and no tool of its own | the review gate quietly becoming a model-facing tool the note does not mention |

### 3.4 The negative proofs — the check can fail

Each proof is a throwaway copy of the installed tree under `%TEMP%`; the shipped check is run inside the copy, so the copy's note is what is tested.

**NEG-1 — one tool name deleted (the proof the requirement names).**
`runtime-note.md`: the web bullet's `` `web_fetch` `` removed (file 23,942 → 23,931 characters; the string is gone).
Result: **exit 1**, exactly one failure, and it names the tool:

```
FAIL every model-facing tool the host ships is named in the note or listed with a reason - not named and not excepted: web_fetch
1 CHECK(S) FAILED
```

The other 16 checks still pass — the failure is specific to the defect, not a collapse.

**NEG-2 — the skill count reverted.** `ten skills and three\npass-through` → `a skill and three pass-through` (the phrase wraps across a line break, so a plain string replacement misses it).
Result: **exit 1**, `FAIL the note states the true skill count - the note says no number, the bundle ships 10`, `1 CHECK(S) FAILED`.

**NEG-3 — the review wording reverted.** `per-call LLM authorization review` → `code review of the diff`.
Result: **exit 1**, `FAIL the note states the per-call authorization review under the Auto preset`, `1 CHECK(S) FAILED`.

**NEG-4 — the note made to contradict itself.** The surface-map row's second cell changed from "no such command exists here and no tool exposes one to a model" to "a review command exists here and one tool exposes one to a model", while the "Independent verification on this host" block still says "This host has no native review or judge command".
Result: **exit 0 — `ALL CHECKS PASSED`.** The contradiction is not caught. This is finding F-1 below.

## 4. Findings

**Blocking: 0. Material: 1. Non-blocking: 2. Out of scope: 2.**

### F-1 — Material — the shipped check does not assert the note's internal consistency

- **Evidence:** NEG-4 (§3.4) — a note whose surface-map row claims a review command exists while its "Independent verification" block says none exists passes all 17 checks (`ALL CHECKS PASSED`, exit 0).
- **Why it matters:** V2-02 names "the note's internal claims do not contradict each other" as part of the requirement, and this task's acceptance criteria name "the note's internal consistency" among the things that must be asserted. The shipped check asserts each claim individually (`the note says the host has no native review or judge command` matches the phrase *anywhere* in the note) and never compares two claims with each other.
- **What is NOT wrong:** the note as installed is consistent — every `F …=true` in §3.2 holds, and the review claim appears in four places that agree. The defect is in the check, not in the note.
- **Minimal fix the Lead can judge:** one assertion that reads the map row and the "Independent verification" block and fails when one says a review command exists and the other says none does — the same shape as the checks already in the file.

### F-2 — Non-blocking — the check's review-command assertion matches anywhere in the note

- **Evidence:** the check label "the note says the host has no native review or judge command" still passes in NEG-4, where the opposite statement is present in the same file.
- **Impact:** the same root cause as F-1, seen from the other side: the assertion is a presence test, not a consistency test.

### F-3 — Non-blocking — the note's profile-availability sentences are not re-verifiable from the container

- **Evidence:** the note says the bundle carrying `create_worktree` "is not installed in this profile", the `terminal_*` exceptions say the terminal bundle "is not installed in this profile", and the `session_*` exceptions say the session-query tool bundle "is not". The container (`app.asar`) carries the host's packages; it does not carry the desktop profile's enabled-bundle list, so these sentences can only be checked against the profile's patch files, which are outside this round's frozen target list.
- **Impact:** the note's own scope paragraph already covers this ("The claims this note makes about what this host does not have are scoped to the host packages that were read for it"), and the section lead-in ("A name here means the host ships that tool, not that this session registers it") keeps the pair consistent — so this is a limit on what this round could check, not a defect found in the note.

### F-4 — Out of scope — the 239 host packages that were never extracted

- The tool inventory was derived from every JS file under `dsh/node_modules/@deepseek-ai/` in the container (1,612 scoped JS files, 8 YAML `toolName:` lines), which is the whole scope; but the *service* seams behind those tools (`ctx.*`) were not re-enumerated in this round, so the note's sentences about the goal service, the job service, the workflow engine and the MCP resource service rest on the earlier round's evidence rather than on a fresh read here.

### F-5 — Out of scope — the drift guard, the runner and the other suites

- This round checked one file and one check. `node test/run.mjs`, `node tools/check-policy.mjs` and the note's other consumers (`test/method.test.mjs`'s surface-list comparison, `test/render-prompt.test.mjs`'s capability-block placement, `test/skill-stamp.test.mjs`'s re-registration count) were not re-run against the installed copy.

## 5. Not covered

- **The profile's enabled-bundle list** (which bundles this desktop profile actually installs) — outside the frozen target list; it is the only way to re-verify the note's "not installed in this profile" sentences (F-3).
- **The host's service seams** (`ctx.goals`, `ctx.jobs`, `ctx.workflowEngine`, `ctx.mcpResources`, `ctx.sessionQuery`, `ctx.authorization`) — the names behind the tools are stated in the note; this round checked the tool names, not the seams (F-4).
- **The `dsh-tools` service's own tool-schema content** — only the registry's shape was read (the absence of a static name table); no tool's parameters were inspected.
- **`ctx.authorization` and the exact call path of the per-call review** — the check asserts the Auto preset and `registerAuto` exist in the host source; the review's decision path was not traced end to end in this round (the earlier round's evidence carries that detail).
- **The other 16 bundle files that ship in the installed tree** — only `runtime-note.md` and `test/host-surface.test.mjs` were in the target list.
- **Whether the installed copy and the reference tree are the same revision** — the byte comparison of the two files matched (both SHA-256 values above), and the reference tree's HEAD is `98b187a0f3012a2e5bad1558ef3698e00c91f822`, which is the commit the requirements file names as the installed tarball's source.

**Tree state after this round** (nothing was written outside `%TEMP%` and this report):

```
INSTALLED_FILES=168
INSTALLED_DIGEST=A92871FB4AF96BAEC9A47A1AC666B1966B6A6804C82214CF2975DDA914A87BA0
   (recipe: relpath|posix-slash|size|uppercase-SHA256 per file, sorted, joined with LF, no final newline)
REFERENCE_STATUS=  ?? .agents/          REFERENCE_HEAD=98b187a0f3012a2e5bad1558ef3698e00c91f822
CANONICAL_STATUS=                      CANONICAL_HEAD=f301fe05eecf69b41913efe00b6f3a33b1c2af1b
```

The only entry in the reference tree is this report's own directory (`?? .agents/`), which was already untracked before the round.

## 6. Requirement and task

- **Requirement:** V2-02 — `runtime-note.md` says what the host really offers — every model-facing host tool is named or excepted with a reason, the skill count is the real one, the review/authorization wording matches the host's actual mechanism, the plugin's own three tools are labelled as the plugin's, the host's own `create_worktree` is named, and the note's internal claims do not contradict each other. (Requirement file: `.agents/requirements/campaign-2.md`; the declared source of the requirement is this report.)
- **Board task:** task-62 (revision 3, in_progress at the time of writing; completed on delivery).
- **Report:** `.agents/reports/campaign-2-round-b-note-vs-host.md`.
- **Scratch:** `%TEMP%\dsh-c2-roundb\` (four probe scripts, their outputs, the three negative-proof copies) — deleted on delivery.
