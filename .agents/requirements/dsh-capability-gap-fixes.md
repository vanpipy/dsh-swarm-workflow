# dsh-capability-gap-fixes — the requirement set

Work item: `dsh-capability-gap-fixes`. The source of truth for what this round
fixes is `.agents/reports/dsh-capability-gap.md` §5 (the ranked proposals
R-1, R-2, R-3 and the check each one names). This file states the requirements
the lanes must satisfy, the observable check that proves each one, and where the
evidence lives. A requirement copied into a chat message drifts; a requirement
here has a stable id to cite.

The round implements R-1, R-2 and R-3 (plus R-5, which is R-1's standing
check). R-4..R-12 are deliberately OUT of this round — see §4.

---

## CF-01 — The shipped host note names the surfaces this host actually has

requirement: The shipped host note (`runtime-note.md`) names every
model-facing tool the host ships, with one explicit, per-tool exception list for
the tools it does not name. The note must not claim a surface the host does not
have, and must not stay silent about a surface the host does have.

check: A shipped test enumerates the host's model-tool names from the packed
asar (`test/lib/asar.mjs`) and asserts that every name is either named in the
note or listed in the test's exception list with a reason. The check fails on a
throwaway copy of the note with one name removed (negative proof), and it
skips — and says that it skipped — when the host asar is not present on the
machine. It also runs in reverse: a tool name the note names must exist in the
host's tool inventory.

source: `.agents/reports/dsh-capability-gap.md` §5 R-1 and §5 R-5;
`.agents/reports/gap-b-model-tools-and-services.md` (the tool inventory with
the INSTALLED / NOT-INSTALLED column); `D:\software\dsh\resources\app.asar`
(`dsh/node_modules/@deepseek-ai/dsh-tool-*`, `dsh-experimental-tool-*`).

## CF-02 — The note's own claims are true

requirement: The note states the true skill count (ten skills are registered:
`swarm-engineering` plus the nine craft skills), restates the review claim
accurately (the host ships NO review command and NO review tool; what it ships
is a per-call LLM **authorization** review that runs under the **Auto**
permission preset, and the switch is the preset — not an `[autoreview] enabled`
flag), separates the bundle's OWN primitives (`swarm_task`, `swarm_child`,
`swarm_worktree`) from the host's surfaces and names the host's own
`create_worktree`, names the `/swarm` command, and adds the capability areas the
note omitted (MCP, the workflow engine seam, the goal and job services, session
search, the client UI surfaces). The six claims the investigation could not
confirm are scoped to what was read; the remaining 239 host packages are not
chased to close them.

check: A shipped test asserts each corrected claim against the note's text and
against the host's own source for the facts it states (the skill count, the
absence of a review command/tool, the presence of the auto-review authorization
gate under the Auto preset, the `/swarm` command). Each assertion is proven to
discriminate on a throwaway copy of the note.

source: `.agents/reports/dsh-capability-gap.md` §5 R-1 (with the file:line
evidence it cites) and §6; `.agents/reports/gap-d-bundle-footprint.md` F-1..F-4,
F-7, F-9.

## CF-03 — The live capability block reports what the note claims

requirement: The live capability block reports every surface the note names.
The fourteen named-but-unprobed surfaces (`wait_agent`, `list_agents`,
`send_message`, `interrupt_agent`, `job_output`, `job_kill`, `job_list`,
`list_subagent_models`, `get_goal`, `update_goal`, `team_task_get`,
`team_task_list`, `team_task_update`, `schedule_list`, `schedule_update`,
`schedule_delete`) are probed from the live registry and appear in the block
when present, and in the absent line when not.

check: A unit test drives `capabilityBlock()` with a fake registry: with every
surface present each group appears; with the fourteen missing each of them
appears in the absent line; the full-host model in the render-prompt suite
carries every probed surface so a full host still prints no absent line.

source: `.agents/reports/dsh-capability-gap.md` §5 R-2; `index.js:229-249`
(`CAPABILITY_GROUPS`), `index.js:623-653` (`probeToolNames`), `index.js:663-703`
(`capabilityBlock`); `test/render-prompt.test.mjs:560-631`.

## CF-04 — The board becomes visible to the human

requirement: The plugin's board renders as a card in the transcript: the client
half registers a `tool.call.toolview` keyed by the plugin's own wire tool name
`swarm_task`, and the composer-dock registration carries a human-readable
label. The registration uses the host's real API, read from the host's own
source — not an invented shape.

check: A shipped test asserts the client half registers a toolview whose key is
`swarm_task` and that the dock registration carries a non-empty label; the
test fails against a copy of the client half with the registration removed
(negative proof). The host API call the client makes is cited with the host
package's `file:line`.

source: `.agents/reports/dsh-capability-gap.md` §5 R-3; §4.2 rows b2 and b3;
`.agents/reports/gap-c-client-surface.md` (the client extension points and the
toolview key); `client.js:8-19`.

## CF-05 — The drift guard stays true

requirement: The shipped policy drift guard reports CLEAN after this round, and
the adaptation record (`docs/host-adaptation.json`, `docs/host-adaptation.md`)
is refreshed for every adapted passage the round changed.

check: `node tools/check-policy.mjs` exits 0 with `failed: 0`; the record's rows
agree with the shipped files after the refresh.

source: `tools/check-policy-sync.ps1`, `tools/check-policy.mjs`,
`docs/host-adaptation.json`, `docs/host-adaptation.md`.

## CF-06 — No regression, and nothing outside the bundle is touched

requirement: The full shipped suite passes and the encoding scan is clean. The
canonical repo (`D:\project\lazible-jcode`, pin
`f301fe05eecf69b41913efe00b6f3a33b1c2af1b`) and the installed copy
(`C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow`) are
byte-identical before and after the round.

check: `node test/run.mjs` exits 0; `node test/encoding.test.mjs` exits 0; the
canonical `git status --porcelain` is empty and its HEAD is unchanged; the
installed copy's sorted `rel|len|sha256` manifest digest is unchanged from
`8D09EFAC648754340886756464061441D6A29D2A931E715DEE3B79297C74D37E`.

source: `.agents/reports/dsh-capability-gap.md` §7.1 AC-5 (the pinned digest);
`.agents/requirements/verification-campaign.md` (the campaign's shared
constraints, which this round inherits).

## CF-07 — No scope creep

requirement: The round adds no judge or review command, no re-implementation of
a host tool, no new slot namespace, no host-team-board replacement, and does
not drop the bundle's own `swarm_worktree` primitive. It adds no dependency and
no network call.

check: The diff touches only the files named by the board tasks' write scopes;
no new entry appears in `package.json` `dependencies`; the bundle's three own
tools are still registered.

source: `.agents/reports/dsh-capability-gap.md` §6 ("What the plugin should NOT
add").

---

## 4. Out of this round

R-4 (manifest fields), R-6 (locale), R-7 (host team-board bridge), R-8
(composer indicator), R-9 (sidebar tab), R-10 (host worktree delegation),
R-11 (settings), R-12 (MCP tools) are **not** in this round.

Two questions the investigation left open are decided here, by the Lead:

1. **R-7 (bridge to the host's experimental team board) is DEFERRED.** The
   host bundle is experimental and its contract may change; a dual-write into a
   moving target buys a board the plugin does not own. The plugin's `.agents/`
   board stays the source of truth.
2. **The six UNVERIFIABLE claims are scoped in place, not chased.** The
   remaining 239 unextracted host packages are not unpacked to close claims
   about them; the note says what was read and stops there (CF-02).

## 5. Shared constraints (every lane inherits these)

1. The canonical repo and the installed copy are READ-ONLY. Never write to
   either, never run git commands in them.
2. No lane commits. The Lead owns the commit.
3. No new dependency, no network access.
4. Node is not on PATH: use
   `C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`.
   The shell is Windows PowerShell 5.1 — `pwsh` and `powershell.exe` are NOT on
   PATH; only `C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe` works.
5. A test lane mutates nothing in the live bundle tree: injections happen in a
   throwaway copy under `%TEMP%`.
6. A check that passes whatever happens is not verification. Every new check
   names the defect it catches and is proven to fail with that defect present.
   SKIPPED is never reported as PASSED.
7. A lane writes only the files its board task's write scope names.
