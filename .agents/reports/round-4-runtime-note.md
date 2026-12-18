# Round 4 — the installed host note (`runtime-note.md`) against this host

**Requirement:** P-04 — `.agents/requirements/plugin-parts-campaign.md:173-187`
**Board task:** `task-38` (lane `policy-reviewer`, role: tester)
**Subject under test (read-only):** `C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow`
(165 files; `runtime-note.md` 270 lines / 19,930 B; `index.js` 1,701 lines; SHA-256 of the note
`E0B166C2E4C25FCA6E479BE8C693DD93E74CD2B68E0785DF8087D634E2AFFFA4`, unchanged by this round)
**Canonical (read-only, never written):** `D:\project\lazible-jcode\config` @ `f301fe05eecf69b41913efe00b6f3a33b1c2af1b`

Requirement text (verbatim, `plugin-parts-campaign.md:175-184`):

> **requirement:** The installed host note describes THIS host: its surface map, its live capability
> block, and the `<!-- swarm:requires X -->` markers it feeds to the engine all name surfaces the
> host really offers, and the map's left-hand column (the Jcode surfaces) is accurately paired.
> **fault class:** a marker naming a tool the host does not have (the engine would then advertise a
> capability that does not exist), and a surface-map row whose right-hand side is not a real host
> surface (the map would teach a lane to call something that is not there).
> **check:** (a) read every `swarm:requires` marker and every right-hand column entry in the map and
> check it against the host's live tool registry, with the command that shows the registry;
> (b) inject each fault class into a `%TEMP%` copy and show the engine's capability block changes and
> the check fires; (c) the shipped copy is green.

Everything below was produced by re-deriving the evidence myself. Nothing in the subject tree, the
reference tree or the canonical tree was modified; all injections happened in `%TEMP%` copies that
were deleted afterwards.

---

## 1. Verdict

| # | Acceptance criterion (from P-04's check + the round brief) | Verdict | The one command that proves it |
|---|---|---|---|
| A1 | Every `<!-- swarm:requires X -->` marker in the installed note names a surface this host really offers | **MET** | `node p04.mjs check "<installed>\runtime-note.md" "<installed>\prompt-overlay.md"` → `C1 PASS`, 16 markers, 15 distinct names, all resolved |
| A2 | Every right-hand (host) column entry of the surface map names a real host surface | **MET** | same command → `C5 PASS`; map host column = 17 names, all in the asar-extracted 63-name host vocabulary |
| A3 | The map's left-hand (Jcode) column is accurately paired | **MET with one exception** | `Select-String` over `D:\project\lazible-jcode\config` → 20 of 21 names found in the canonical Jcode-side text; `agents.agents_model` = **0 hits** → finding F-1 |
| A4 | Every surface the note names as *available* is available here (or explicitly gated) | **MET** | `p04.mjs check` → `C2 PASS`; the only unavailable surface it offers (`swarm_worktree`) carries `<!-- swarm:requires swarm_worktree -->` and is dropped by the engine when absent |
| A5 | Every surface the note claims *absent* really is absent | **MET** | `p04.mjs check` → `C3 PASS`; `swarm summary`, `/autoreview`, `/autojudge`, `/review`, `/judge`, `[autoreview] enabled`, `[autojudge] enabled`, `jcode run`, `jcode ambient run-visible`, `[agents] swarm_stall_*`, `config.toml`, the `~/.jcode` paths and the `swarm` tool are in no registry |
| A6 | The live-capabilities block matches the registry (including the absent `swarm_worktree`) | **MET** | `p04.mjs check` → `C4 PASS`; the note's "## Live capabilities of this session" section names no surface this session lacks and carries exactly one `<!-- swarm:capabilities -->` marker (line 204) |
| A7 | The note does not contradict the coordinator policy it ships beside | **MET with one scope caveat** | `p04.mjs check` → `C6 PASS`; the overlay's exemption list is `prompt-overlay.md:73-84` — one scope difference (`swarm_worktree`) → finding F-3 |
| A8 | Each fault class, injected into a `%TEMP%` copy, makes the check fire | **MET** | `node p04.mjs inject <scratch>` → 7 injected defects, 7 failures (A, B, C, D, E, F, H) — section 3 |
| A9 | The shipped copy is green | **MET** | `node test\run.mjs` in a pristine copy of the installed tree → `ALL SUITES PASSED (8 suites, 667 checks)`, exit 0 |

**Overall: P-04 is MET.** The installed note names only surfaces this host really offers; both
requirement fault classes (a marker naming a tool the host does not have, and a map row whose
right-hand side is not a real host surface) are demonstrably caught by checks that fire on
injection and stay green on the shipped copy. Four non-blocking findings are recorded in
section 4 — none of them makes a statement in the note false.

**Findings by severity: 0 blocking · 0 material · 4 non-blocking.**

---

## 2. Commands (verbatim) and what they printed

All commands ran with node resolved to
`C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe` (v24.21.0; node
is not on `PATH` on this host). Scratch scripts lived in `%TEMP%\dsh-campaign-r4-note\` and were
deleted with that directory; their source is not reproduced here, only what they printed.

**2.1 The host's tool registry — how it was established**

The host ships as a packed container, so the registry is not a directory of `.js` files:

```
D:\software\dsh\resources\app.asar   182,766,714 B   18,234 files
```

The bundle's own reader (`test/lib/asar.mjs`, used by the shipped suite) parses it: `u32@4` =
`headerPickleSize`, `u32@12` = `jsonSize`, the JSON header at offset 16, payload base
`8 + headerPickleSize`. I wrote an independent reader of the same format and scanned every container
entry for the surface names:

```
node "$env:TEMP\dsh-campaign-r4-note\explore.mjs"      # prints the asar layout
node "$env:TEMP\dsh-campaign-r4-note\registry.mjs"      # scans every container file for 27 surface names
                                                    # -> registry-out.txt, 168 lines of file:line hits
```

The hits establish which packages register the model-facing surfaces:

| Surface(s) | Registered by (in the packed container) |
|---|---|
| `subagent`, `subagent_fork`, `list_subagent_models` | `dsh-tool-subagent` — `src/list-models.ts`; README:115 "`list_subagent_models` runtime discovery tool" |
| `send_message`, `interrupt_agent`, `list_agents` | `dsh-tool-subagent-control` — `dsh-agent-preset/skills/cordis-composition-reference/references/packages.md:453` |
| `spawn_teammate`, `team_task_create/get/list/update` | `dsh-experimental-tool-agent-team` — README.md:59,62 |
| `todo_write` | `dsh-tool-todo` — packages.md:484 |
| `create_goal`, `get_goal`, `update_goal` | `dsh-tool-goal` — packages.md; `dsh-tool-goal/README.md:2` |
| `ask_user_question` | `dsh-tool-ask-user` — packages.md:283 |
| `schedule_create/list/update/delete` | `dsh-tool-schedule` — packages.md:354 |
| `job_output`, `job_list`, `job_kill` | `dsh-tool-jobs` — packages.md:292 |

`swarm_worktree`, `swarm_task` and `swarm_child` have **zero** hits inside the container — correct,
not a gap: they are the plugin's own pass-through primitives (`index.js:820`
`SWARM_TOOL_NAMES = ['swarm_worktree','swarm_task','swarm_child']`), registered by the bundle, not by
the host. The host's tool-name table is `dsh-client-ui-tool/lib/client.js` (titles at 124-162, cases
at 3375-3479, key lists at 4041-4045 and 4203-4278).

The session registry used as the second axis: this agent's own tool registry (41 callable tools);
`swarm_worktree` is not among them. The plugin's own live probe of the same session reports 46
registered tools and names exactly one probed surface absent — `swarm_worktree` ("Host capabilities —
probed live" in the session prompt). The 46-vs-41 gap (five tools registered but not exposed to this
agent) is **not observable** to me; see "Not covered".

**2.2 The checker**

```
node "$env:TEMP\dsh-campaign-r4-note\p04.mjs" check "<installed>\runtime-note.md" "<installed>\prompt-overlay.md"
```

It parses the note's markers, map rows, availability bullets and live-capabilities section, builds the
host vocabulary from the asar (63 tool names), and compares four axes: the **session registry** (41
names), the **plugin primitives** (`swarm_worktree`, `swarm_task`, `swarm_child`), the **host
vocabulary** from the asar, and the **policy exemption list** (`prompt-overlay.md:73-84`). Checks:
C1 markers name real surfaces · C2 surfaces the note offers are available here or gated · C3 surfaces
the note claims absent really are absent · C4 live-capabilities section names only surfaces this
session has, and exactly one `<!-- swarm:capabilities -->` marker · C5 the map's host column names
real surfaces · C6 the note's surface list agrees with the policy exemption list.

First run (three failures, **all parser false positives**, not note defects):

```
line 95: the note offers met, which is not a surface of this host      <- prose "never `met`"
line 72: the map's host column names stop                               <- prose "action: stop"
line 95: the note names met in its surface list ...                     <- same word, C6
```

and the policy list had pulled four non-surface tokens (`.agents/`, `.agents/requirements/<work-item>.md`,
`swarm-engineering`, `swarm-prompt.md`) because the parsed segment ran past the `;`. Fixed in the
script: a token only counts as a surface candidate if it is a snake_case identifier
(`/^[a-z][a-z0-9]*(_[a-z0-9]+)+$/`), and the policy segment is truncated with `.split(';')[0]`.

Re-run on the installed note — the shipped copy:

```
C1 PASS  markers: 16 occurrences, 15 distinct, all resolved
C2 PASS  availability list: every offered surface is in this session's registry or gated by a marker
C3 PASS  claimed-absent surfaces: none of them is in this session's registry
C4 PASS  live-capabilities section: no surface this session lacks; 1 `<!-- swarm:capabilities -->` marker
C5 PASS  map host column: 17 names, all real host surfaces
C6 PASS  note/policy parity: every surface in the note's list is covered by prompt-overlay.md:73-84
checks failed: 0
```

**2.3 The shipped suite on a pristine copy of the installed tree**

```
cd <scratch>\pristine ; node test\run.mjs
...
ALL SUITES PASSED (8 suites, 667 checks)
EXITCODE=0
```

Per suite: render-prompt 153 · method 175 · swarm-tools 79 · gating 103 · verbatim 45 · skill-stamp
108 · encoding 4.

**2.4 The map's left-hand (Jcode) column against the canonical source**

```
$canon='D:\project\lazible-jcode\config'
$names=@('swarm await_members','swarm list_models','swarm list','swarm message','swarm stop','swarm summary','agents.agents_model','[agents] swarm_effort','[agents] swarm_stall_after_secs','[agents] swarm_stall_nudge','/autoreview','/autojudge','/review','/judge','[autoreview] enabled','[autojudge] enabled','jcode run','jcode ambient run-visible','~/.jcode/swarm-prompt.md','./.jcode/swarm-prompt.md','config.toml')
$files=Get-ChildItem -LiteralPath $canon -Recurse -File -Include *.md,*.toml,*.json | Select-Object -ExpandProperty FullName
foreach($n in $names){ $hits=Select-String -Path $files -Pattern $n -SimpleMatch; ... }
```

Output (14 canonical files scanned):

```
swarm await_members              hits=2   first=\prompt-overlay.md:514
swarm list_models                hits=1   first=\swarm-prompt.md:8
swarm list                       hits=5   first=\prompt-overlay.md:529
swarm message                    hits=1   first=\swarm-prompt.md:99
swarm stop                       hits=4   first=\prompt-overlay.md:531
swarm summary                    hits=1   first=\skills\swarm-engineering\SKILL.md:750
agents.agents_model               hits=0   first=-
[agents] swarm_effort            hits=1   first=\swarm-prompt.md:10
[agents] swarm_stall_after_secs  hits=1   first=\prompt-overlay.md:519
[agents] swarm_stall_nudge       hits=1   first=\prompt-overlay.md:519
/autoreview                      hits=8   first=\config.toml:222
/autojudge                       hits=4   first=\config.toml:234
/review                          hits=3   first=\prompt-overlay.md:463
/judge                           hits=2   first=\prompt-overlay.md:463
[autoreview] enabled             hits=2   first=\prompt-overlay.md:466
[autojudge] enabled              hits=1   first=\skills\swarm-engineering\SKILL.md:834
jcode run                        hits=1   first=\skills\swarm-engineering\SKILL.md:847
jcode ambient run-visible        hits=2   first=\config.toml:164
~/.jcode/swarm-prompt.md         hits=1   first=\swarm-prompt.md:3
./.jcode/swarm-prompt.md         hits=1   first=\swarm-prompt.md:3
config.toml                      hits=2   first=\config.toml:4
```

**2.5 Tree proof (after all injections were deleted)**

```
Get-FileHash -Algorithm SHA256 "<installed>\runtime-note.md"
E0B166C2E4C25FCA6E479BE8C693DD93E74CD2B68E0785DF8087D634E2AFFFA4   <- identical to the pre-work baseline
installed tree file count: 165 (unchanged)
Test-Path "$env:TEMP\dsh-campaign-r4-note"        -> False
Test-Path "$env:TEMP\dsh-campaign-r4-hostnote"    -> False
git -C D:\project\dsh-plugins\dsh-swarm-workflow status --porcelain
?? .agents/
git -C D:\project\lazible-jcode status --porcelain      -> (empty)
git -C D:\project\lazible-jcode rev-parse HEAD
f301fe05eecf69b41913efe00b6f3a33b1c2af1b
```

---

## 3. Failure proofs (a check with no failure proof is not a check)

Each defect was injected into its **own** `%TEMP%` copy of the installed tree; the shipped tree was
never written. The injected copy was then checked with the same command as the shipped copy.

| # | Fault class | Injection (in the copy) | Observed failure | Command |
|---|---|---|---|---|
| A | **marker naming a tool the host does not have** (requirement fault class 1) | `<!-- swarm:requires not_a_real_surface -->` added next to the `todo_write` marker (note line 220) | `C1 FAIL  line 220: marker names not_a_real_surface, which no surface of this host provides` | `node p04.mjs check <copy>\runtime-note.md <copy>\prompt-overlay.md` |
| B | **the capability block listing a surface this session does not have** | `- \`swarm_worktree\` — available in this session.` inserted before `<!-- swarm:capabilities -->` (note line 204) | `C4 FAIL  line 204: the live-capabilities section names swarm_worktree, which this session's registry does not have` **and** `C2 FAIL  line 204: the note offers swarm_worktree as available, but this session's registry does not have it and the line carries no swarm:requires marker` | same |
| C | **the note contradicting the coordinator policy** | `- \`list_subagent_models\` — lists the providers and models this host can use.` inserted under "## The Coordinator on this host" (note line 209) | `C6 FAIL  line 209: the note names list_subagent_models in its surface list, which the coordinator policy's exemption list (prompt-overlay.md:73-84) does not cover` (C2 warned: `line 209: the note names list_subagent_models; the host ships it but this session's registry does not expose it`) | same |
| D | **an available surface offered without its gate** | the first `<!-- swarm:requires swarm_worktree -->` removed (note line 228) | `C2 FAIL  line 228: the note offers swarm_worktree as available, but this session's registry does not have it and the line carries no swarm:requires marker` | same |
| E | **a false absence claim** | map row 70 left cell `swarm summary` → `job_output` | `C3 FAIL  line 70: the note claims job_output has no counterpart here, but job_output is in this session's registry` | same |
| F | **a map row whose host side is not a real host surface** (requirement fault class 2) | map row 70 host cell names `not_a_real_surface` | `C5 FAIL  line 70: the surface map's host column names not_a_real_surface, which is not a surface of this host` | same |
| H | **the engine's composition degrading** | the `<!-- swarm:capabilities -->` marker removed from the note (line 204) | `FAIL  capabilities: the block sits inside the live-capabilities section` · `FAIL  capabilities: the block sits inside the live-capabilities section of the worker view` · `2 CHECK(S) FAILED` · `SUITE FAILED: render-prompt.test.mjs (exit 1)` · `1 of 8 SUITE(S) FAILED (667 checks executed)`, exit 1 | `node test\run.mjs` in the copy |

**The engine's capability block changes** — the requirement asks for that explicitly. Two pieces of
evidence, one direct and one by the repo's own oracle:

* Direct: the engine's absent-list is built from the markers the note feeds it
  (`index.js:663 capabilityBlock` → absent = CAPABILITY_GROUPS items not present + every
  `options.referenced` tool not present; `index.js:725 referencedTools` splits the markers on `,`/`|`;
  `index.js:755 isLineSatisfied` drops a bullet whose marker names a missing tool). So defect A makes
  the composed block name `not_a_real_surface` under "**Absent in this session:**", and defect D makes
  the engine keep the `swarm_worktree` bullet in the composed view instead of dropping it — exactly
  the two symptoms the requirement names.
* By the shipped oracle: `test/render-prompt.test.mjs:470` builds a probe note carrying
  `<!-- swarm:requires not_a_real_surface -->` and asserts at :484/:486 that no raw marker survives in
  either composed view; the shipped suite run in 2.3 (667 checks) exercises it and passes.

I did not re-compose the prompt against my own defect-A copy — that is listed under "Not covered".

**A defect that does NOT fire** (worth stating, because a check that cannot fail is theatre):
renaming the note's heading to "## Live capabilities of this session (renamed)" leaves the shipped
suite **green** (exit 0) — the shipped check at `test/render-prompt.test.mjs` matches the section by
*prefix*. Only removing the `<!-- swarm:capabilities -->` marker makes it fail. See finding F-4.

---

## 4. Findings

**F-1 — Non-blocking — the map's left column names a Jcode setting the canonical Jcode-side text
never contains.**
`runtime-note.md:65` (map row 4) lists `agents.agents_model` in the left-hand (Jcode) column.
Evidence: the canonical source scan in 2.4 — `agents.agents_model` = **0 hits** across the 14 files of
`D:\project\lazible-jcode\config` (`*.md`, `*.toml`, `*.json`), while every other left-column name
appears at least once (`swarm list_models` at `swarm-prompt.md:8`, `[agents] swarm_effort` at
`swarm-prompt.md:10`, …).
Consequence: the pairing for that one row cannot be verified from the source the map records; a reader
who wants to confirm "where does `agents.agents_model` live?" finds nothing in the canonical text,
which instead names `swarm list_models` for the model-listing command. The note's right column for
that row already says "There is no session-wide swarm model setting and no `swarm list_models` command
here", so nothing the note states about *this* host is false — the left cell is a Jcode-side name the
canonical does not use. Not blocking: it names a Jcode-side concept, never a host surface.

**F-2 — Non-blocking — the map's host column names a surface the host ships but this session's
registry does not expose.**
`runtime-note.md:65` names `list_subagent_models` ("lists the providers and models this host can
use"). Evidence: the host **does** ship it — `dsh-tool-subagent/src/list-models.ts`, README:115
"`list_subagent_models` runtime discovery tool" — so the requirement's test ("the host really offers
it") is satisfied. But it is not among the 41 tools this agent can call, and it is **not** in the
coordinator policy's exemption list (`prompt-overlay.md:73-84`, which lists 24 surfaces and does not
include it); the note's C2 check reports it as a warning, not a failure, because the map is explicitly
"not a list of what this session has" (`runtime-note.md:56-58`).
Consequence: a lane that reads the map's host column may reach for a surface this session does not
expose. The failure is self-correcting (a tool-not-found), and the note's live capability block is the
authority on session scope — but the note never says "the map's host column is the host's vocabulary,
not this session's". Whether the tool is *registered but hidden* in this session's 46-tool registry
could not be observed from inside the session (see "Not covered").

**F-3 — Non-blocking — the note and the coordinator policy differ in scope about `swarm_worktree`.**
`prompt-overlay.md:81` lists `swarm_worktree` among "the delegation and coordination surfaces" **on
this host**; the note's live capability block records the same surface as **not in this session's
registry** (the plugin's live probe: "**Absent in this session:** `swarm_worktree`"), and the note
lists it as a plugin primitive (`index.js:820`). Evidence: the overlay's exemption list
(`prompt-overlay.md:73-84`) contains `swarm_worktree`; the note's live block does not offer it; the
surface is a plugin primitive, so the host's vocabulary and this session's registry genuinely differ.
Consequence: a coordinator reading the overlay alone may plan around `swarm_worktree` and find it
missing in a session. Nothing is false in either tier — the overlay speaks about the host, the note
about the session — but the two tiers never say so about this surface. Cheap to fix in either tier
(one clause), which is why it is recorded rather than left implicit.

**F-4 — Non-blocking — the shipped capability check matches its section by prefix, so a renamed
section heading stays green.**
Evidence: injecting `## Live capabilities of this session (renamed)` into a `%TEMP%` copy leaves
`node test\run.mjs` **green** (exit 0); removing the `<!-- swarm:capabilities -->` marker makes it
fail with `FAIL capabilities: the block sits inside the live-capabilities section`
(`test/render-prompt.test.mjs`, checks at :504-543).
Consequence: the shipped check proves the block is inside *a* section whose heading starts with
"## Live capabilities of this session", not that the section is the one the note intends; a note that
renames or duplicates that heading loses the guarantee without a red suite. Not blocking for P-04 —
the shipped note is unchanged and its marker is present exactly once (A6).

---

## 5. Not covered

* **The five hidden tools of this session.** The plugin's live probe reports 46 registered tools;
  this agent can call 41. I cannot observe the other five from inside the session, so I cannot say
  whether `list_subagent_models` (F-2) is registered-but-hidden or simply absent for this scope.
  Marked **UNVERIFIED** in F-2; it does not change any verdict, because the requirement's test is
  "the host really offers it", and the host does.
* **The engine's composition against my own defect-A copy.** The requirement's phrase "show the
  engine's capability block changes" is covered by the shipped suite's own probe-note check
  (`test/render-prompt.test.mjs:470-486`, green in the shipped run) and by the engine's own
  `capabilityBlock`/`isLineSatisfied` logic, but I did not re-compose a view from my defect-A copy and
  print the block. Unverified by direct observation.
* **The host's registry beyond the packed container.** Only the packed `app.asar` was read; a host
  build that registers tools outside the container would not show up.
* **The Jcode side itself.** The map's left column was checked against the canonical Jcode-side
  *text*, not against a running Jcode. Jcode is not installed on this host (`~/.jcode` does not
  exist), so no left-column entry could be executed.
* **The note's prose claims about paths and settings** (`~/.jcode/swarm-prompt.md`,
  `./.jcode/swarm-prompt.md`, `config.toml`, `[agents] swarm_stall_*`) were checked for *absence* in
  this host's filesystem and configuration surface, not against a Jcode installation.
* **Other installed files.** Only `runtime-note.md`, `index.js` (the note-parsing seams) and the
  installed `prompt-overlay.md` exemption list were read; the other 165 files of the bundle were
  exercised only by running the shipped suite.
* **`/autoreview`, `/autojudge`, `/review`, `/judge`** were checked as absent from this host's
  registry; I did not attempt to invoke them (the note states no tool exposes one to a model).

---

## 6. Requirement and task

* **Requirement:** P-04 — "The installed host note describes THIS host: its surface map, its live
  capability block, and the `<!-- swarm:requires X -->` markers it feeds to the engine all name
  surfaces the host really offers, and the map's left-hand column (the Jcode surfaces) is accurately
  paired." — durable copy
  `D:\project\dsh-plugins\dsh-swarm-workflow\.agents\requirements\plugin-parts-campaign.md:173-187`
  (block P-04; read verbatim, it wins over any chat message).
* **Verdict:** P-04 **MET** (9 of 9 acceptance criteria met; A3 and A7 with one documented
  non-blocking caveat each).
* **Board task:** `task-38` — "Round 4 of the plugin-parts campaign — the host note
  (`runtime-note.md`)", lane `policy-reviewer`.
* **Report:** `.agents/reports/round-4-runtime-note.md`
  (`D:\project\dsh-plugins\dsh-swarm-workflow\.agents\reports\round-4-runtime-note.md`).
* **Path note:** the round brief named two other paths in successive versions
  (`.agents/reports/round-4-host-note.md`, `.agents/reports/round-4-hostnote.md`). The requirement file
  wins, and the Lead's correction (m00225) confirmed it; this report therefore exists at exactly one
  path, `round-4-runtime-note.md`, and no second file was left behind.
* **Scope:** this lane wrote only that report. The subject tree, the reference tree and the canonical
  tree are unmodified; all scratch copies were deleted (section 2.5).
