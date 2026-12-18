# The DSH capability-gap fix round — the decisions

Work item: `dsh-capability-gap-fixes`. Requirement set:
`.agents/requirements/dsh-capability-gap-fixes.md` (CF-01..CF-07). Source
proposals: `.agents/reports/dsh-capability-gap.md` §5.

## 1. What this round does, and why

The investigation found that the plugin's WIRING is correct and complete: it
registers one system-prompt section, ten skills, three tools, one `/swarm`
command, one client slot and one patch row, and it consumes five host services.
The gap was in the TEXT (the shipped host note under-reported the host by 34
tools, 16 capability areas) and in the RUNTIME PROBE (the live capability block
reported 9 surfaces while the note named more) and in the CLIENT (the board was
invisible to the human).

So the round implements three proposals, each of which the gap report named as
"do first":

- **R-1 / R-5** — make `runtime-note.md` true, and ship the standing check that
  keeps it true (the check enumerates the host's model-facing tools from the
  packed asar and fails when a host tool ships unnamed).
- **R-2** — probe the surfaces the note names, so the live capability block
  reports them present or explicitly absent.
- **R-3** — register the board as a tool view in the transcript and give the
  dock entry a readable label.

R-4, R-6, R-8..R-12 stay out of this round: each needs its own decision, and
the gap report already says what each would cost.

## 2. The two open questions, answered

The investigation left two decisions to the user. The user asked for the fix and
the test, not for a questionnaire, so the Lead decided both and records them
here.

**2.1 The host's experimental team board (R-7) is NOT bridged.** The host's
team bundle is experimental, its client view is read-only, and the panel body
is not a slot. A dual-write into a moving target buys a second board the plugin
does not own, next to the `.agents/` board that is the plugin's source of truth.
The plugin's own board stays the one board; R-3 makes it visible instead.

**2.2 The six UNVERIFIABLE claims are scoped in place, not chased.** The
investigation declined to open the remaining 239 host packages. The note now
says, where a claim depends on a package that was not read, exactly that
(runtime-note.md:43-47, :116, :117, :121, :123, :125). The claims are now true
as written; chasing the packages would only make a note longer.

## 3. The lanes and their write scopes

| Lane | Task | Wrote | Requirement |
| --- | --- | --- | --- |
| doc-lane | task-58 | `runtime-note.md`, `test/host-surface.test.mjs` | CF-01, CF-02 |
| engine-lane | task-59 | `index.js`, `test/render-prompt.test.mjs`, `test/capability-probe.test.mjs` | CF-03 |
| client-lane | task-60 | `client.js`, `test/client-registration.test.mjs` | CF-04 |
| lead | — | `test/run.mjs`, `README.md`, this record | CF-05, CF-06, CF-07 |

No two lanes wrote the same file. The lead added the three new suites to the
runner's list; the suites therefore run inside the shipped suite, not beside it.

## 4. The acceptance verdict

| Requirement | Verdict | Evidence |
| --- | --- | --- |
| CF-01 — the note names the host's tools | **MET** | `test/host-surface.test.mjs` (17 checks): the host ships 62 model-facing tools (the investigation's inventory said 61 — `run_code` was missing, `dsh-tools/lib/index.js:955`); the note names 49, the other 13 carry a per-tool reason in the test's exception list; both directions are asserted (a tool the note names must exist in the host) |
| CF-02 — the note's own claims are true | **MET** | the skill count is ten (runtime-note.md:31); the review claim is restated (no review command, no review tool; a per-call LLM authorization review under the Auto permission preset, the switch being the preset — runtime-note.md:183-186, :120); the bundle's three tools are labelled as its own (runtime-note.md:275-280); the host's own `create_worktree`, the `/swarm` command, the goal/job/workflow/MCP services and the client surfaces are named (runtime-note.md:59-94) |
| CF-03 — the capability block reports what the note names | **MET** | `index.js:233-296` — eight groups now carry the sixteen previously unprobed surfaces; `capabilityBlock` is exported (index.js:717) and driven directly by `test/capability-probe.test.mjs` (22 checks) |
| CF-04 — the board is visible | **MET** | `client.js:138-144` registers `tool.call.toolview` with `key: 'swarm_task'` through the host's own API (`dsh-client-ui-tool/lib/client.js:2420-2428`; the slot's only required option is `key`, `dsh-cordis-client-runner/lib/client.js:6805-6810`); the dock entry carries `label: 'Swarm'` and the cell renders the word |
| CF-05 — the guard stays true | **MET** | `node tools/check-policy.mjs` → `0 drifted`, `passed: 37 failed: 0`, `RESULT: CLEAN`, exit 0; `--self` → `passed: 27`, `skipped: 2` (by design), exit 0. No adapted passage changed, so no record refresh was needed |
| CF-06 — no regression, nothing else touched | **MET** | `node test/run.mjs` → `ALL SUITES PASSED (11 suites, 739 checks)`, exit 0; the installed copy is 165 files with digest `8D09EFAC648754340886756464061441D6A29D2A931E715DEE3B79297C74D37E` (the pinned value); the canonical is at `f301fe05eecf69b41913efe00b6f3a33b1c2af1b` with 0 status lines |
| CF-07 — no scope creep | **MET** | the diff touches five files and adds three; `package.json` is unchanged, so no dependency was added; no judge or review command, no host tool re-implemented, no new slot namespace; the bundle's own three tools are still registered (`index.js:820`) |

## 5. The lead's own independent verification

The change is in the lead's tree, so the lead read the diff and ran the checks
instead of spending a reviewer on it. Two mutations were injected into
throwaway copies of the WHOLE tree and the shipped suite was run against each:

- the note with the `web_fetch` / `web_search` line deleted → exit 1,
  `FAIL every model-facing tool the host ships is named in the note or listed
  with a reason - not named and not excepted: web_fetch, web_search`,
  `1 of 11 SUITE(S) FAILED (739 checks executed)`;
- `index.js` with the `schedule_list` group item deleted → exit 1, three FAILs
  naming `schedule_list`, `1 of 11 SUITE(S) FAILED (739 checks executed)`.

Both copies were deleted afterwards.

**README.md.** While the round was running, a two-hunk edit appeared in the
working tree: the runner's example line `ALL SUITES PASSED (8 suites, N checks)`
became `(11 suites, N checks)`, and the suite list gained `capability-probe`,
`client-registration` and `host-surface` plus "The eleventh step is the policy
self-check". None of the three lanes claims the edit, and the lead did not make
it, so the lead reviewed the diff itself, re-ran the suite and the guard
against it (green: 11 suites, 739 checks; guard `RESULT: CLEAN`), and kept it:
the README's claim about the shipped suite has to be true, and it now is. It is
committed with the round.

## 6. What was NOT verified

- **No GUI session was run.** The tool view's registration shape, its key, the
  label and what the card renders are proven by the shipped suite; that the
  host PAINTS the card rests on the host's own source at the cited lines.
- The card renders the board AS THE TOOL REPORTED IT, not the live board: the
  live roster lives in the host's `agentTeam` projection, which this plugin
  does not consume. There is no data channel for it, and none was invented.
- The host's tool inventory is an enumeration of the host's source; a tool the
  host ships without a `defineTool({ name: … })` definition would not be found.
- The 239 unextracted host packages were not read; the note's negative claims
  are scoped instead of confirmed.
- The host's client surfaces were not read for this round; the note says so.
