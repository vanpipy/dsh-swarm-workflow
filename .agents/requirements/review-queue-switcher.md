# Review queue switcher — the swarm plugin's own panel

- Work item: `review-queue-switcher`
- Date: 2026-12-13
- Carrier: this file. The Agent Teams board is not mounted in this session
  (`team_task_*` unregistered, `swarm_task` reports "This session is not a team
  member"), so the requirement set of record lives here and the board task, if
  one exists, follows it.
- Scope: the plugin at `D:\project\dsh-plugins\dsh-swarm-workflow`, in place.
  No new plugin, no new bundle, no profile change beyond reloading the profile
  that already links this checkout.
- Authority paths: `README.md`, `prompt-overlay.md`, `swarm-prompt.md` in the
  plugin; the host slot contract in
  `dsh-cordis-client-runner/src/client/slot-catalog.ts`; the host file API in
  `dsh-api-workspace-files/README.md`.

## Part 1 — the design, decided before the lanes start

### D1 The surface

The swarm plugin gains **one new global panel**: a left-sidebar navigation row
that switches the main column to a review-queue page. This is the same shape
the Forge bundle's "Code review" row uses, but the queue it shows is computed
from the swarm artefacts in the workspace and it is local: no GitHub, no PR.

- Sidebar row: slot `sidebar.panellist`, `id: 'swarm-review'`, `order: 20`
  (after the plugin manager at 0 and the schedule at 10), label `Review queue`.
- Main page: slot `main`, `key: 'swarm-review'`.
- Inside the page, a **segmented switcher** over the queue states:
  `All`, `Needs review`, `In review`, `Changes requested`, `Accepted`.
- The row shows the count of items that are not `accepted`, the way the Forge
  row counts the reviews that ask for the signed-in user.

### D2 The data

One file per queue item: `<workspace root>/.agents/reviews/<id>.json`.

```json
{
  "schema": "swarm.review/1",
  "id": "swarm-lab-word-frequency",
  "title": "swarm-lab word frequency",
  "subject": {
    "kind": "requirement-set",
    "path": ".agents/requirements/swarm-lab-word-frequency-review.md",
    "repo": "D:/project/swarm-lab",
    "base": null,
    "head": null
  },
  "state": "needs-review",
  "claims": [
    { "id": "AC-1", "verdict": "met", "evidence": "src/textmetrics/core.py:12" }
  ],
  "findings": [
    { "id": "F1", "severity": "material", "summary": "…", "open": true }
  ],
  "provenance": {
    "requirementSet": ".agents/requirements/swarm-lab-word-frequency-review.md",
    "report": ".agents/reports/swarm-lab-word-frequency-review-reviewer.md",
    "session": "…",
    "updatedAt": "2026-12-13T18:00:00+08:00"
  }
}
```

- `state` ∈ `needs-review`, `in-review`, `changes-requested`, `accepted`,
  `stale`.
- `claims[].verdict` ∈ `met`, `not-met`, `not-demonstrated`, `not-in-scope`
  (the four verdicts the swarm's Reviewer role already uses).
- `findings[].severity` ∈ `blocking`, `material`, `non-blocking`.
- `id` is the file's base name; it is the item's identity everywhere.
- Writes are confined to `<workspace root>/.agents/reviews/`. Nothing else in
  the workspace is written by the tool.

### D3 The host tool `swarm_review`

Registered next to the other swarm tools in `index.js`, gated the same way
(`registerWhenAvailable`), and added to `SWARM_TOOL_NAMES`.

Operations (`op` enum):

| op | reads | writes | what it answers |
| --- | --- | --- | --- |
| `scan` | `.agents/requirements/*.md`, `.agents/reports/*.md` | no | which requirement sets and reviewer reports have no queue item yet |
| `list` | `.agents/reviews/*.json` | no | the queue: every item, the state counts, the total |
| `show` | one item | no | one item with its claims and findings |
| `record` | one item | that item's file | write the claims, the findings and the state a Reviewer lane produced |

`record` is what a Reviewer lane calls when it finishes: it carries the claims
(`id`, `verdict`, `evidence`), the findings (`id`, `severity`, `summary`,
`open`) and the new `state`. `scan` proposes items; it never writes, so a
proposal cannot become a queue entry without an explicit `record`.

The tool takes an optional `root`, exactly like `swarm_graph`, and resolves the
workspace root with the existing `resolveWorkspaceRoot(ctx, args, exec)`
(index.js:2285). A `root` that holds no `.agents/` is refused with a message
that names the directories it tried.

### D4 The client page

The page is computed from the same files the tool reads, so it cannot drift
from the reports.

- The client reads the queue live from the workspace over the Remote face:
  `ctx.remote.workspaceFiles.list(sessionId, '.agents/reviews', signal)` and
  `ctx.remote.workspaceFiles.read(sessionId, path, {}, signal)`.
- A `main` panel has no session binding, so the page picks the session to read
  from the standard props (`useSessions`) and prefers a session whose
  workspace holds `.agents/reviews`. When no session can be found, the page
  says so and shows how to create an item instead of rendering an empty list
  that looks like "nothing to review".
- **Fallback**: if the Remote face is not reachable from a plugin client half,
  the page falls back to the queue the `swarm_review` tool last returned, kept
  in a client-side store fed by the tool view, and says in the page that it is
  showing the last known queue rather than the live one.
- Every row shows: the title, the subject path, the state, the claim tally
  (`met` / total), the open findings by severity, and `updatedAt`.
- The segmented switcher filters by state; `All` shows every item.
- The page never writes. Changing a state is the Reviewer lane's `record` call.

### D5 The tool view

A `tool.call.toolview` registration keyed `swarm_review` renders the tool's
result in the conversation: for `list`, the queue with its state counts; for
`record`, the claims and the findings that were written.

### D6 The gates this change must not break

- `test/module-coverage.test.mjs`: every shipped module needs a test
  reference, a baseline entry, and no span may grow past the recorded one.
  New modules therefore need a test that names them, and `index.js`,
  `client.js` and the baseline fixture must be re-recorded together, with the
  fixture's `updatedBy` / `updatedAt` / `previous` fields filled in.
- `test/client-registration.test.mjs`: the client half's registrations are
  asserted there; a new registration is asserted in the same file.
- `test/run.mjs`: a new suite file is only run when it is listed there.
- The plugin's own docs (`README.md` tool table, `prompt-overlay.md`) name the
  shipped tools; a new tool that they do not mention is an incomplete change.

## Part 2 — the requirement blocks

Each block states the requirement and the check that can fail.

### RQ-1 The panel exists and is registered

**Requirement**: the client half registers a `sidebar.panellist` entry with id
`swarm-review` and a `main` entry with key `swarm-review`, and the plugin's
client-registration suite asserts both.
**Check**: `node test/client-registration.test.mjs` exits 0 and its output
names `swarm-review` twice (sidebar row, main page).
**Source**: D1; `test/client-registration.test.mjs` (the existing pattern).

### RQ-2 The page has the segmented switcher

**Requirement**: the page renders one segment per state (`All`, `Needs review`,
`In review`, `Changes requested`, `Accepted`) and filters the rows by the
chosen segment.
**Check**: the client-registration suite renders the page with a queue of two
items in different states, selects a segment, and asserts the other item is
gone from the rendered output.
**Source**: D1, D4.

### RQ-3 The queue is read from the workspace artefacts

**Requirement**: the page reads `.agents/reviews/*.json` over
`ctx.remote.workspaceFiles` (list, then read each item) and never from a
second copy of the data.
**Check**: a test renders the page against a fake Remote face that returns two
item files and asserts both titles appear; a second render with a fake Remote
that returns one file asserts the other title is absent.
**Source**: D2, D4; `dsh-api-workspace-files/README.md`.

### RQ-4 The fallback is visible

**Requirement**: when the Remote face cannot be reached, the page shows the
last queue the tool returned and says it is not live.
**Check**: a test renders the page with no Remote face and asserts the page
names the fallback and the state of the data it shows.
**Source**: D4.

### RQ-5 The tool has the four operations

**Requirement**: `swarm_review` registers with `op` ∈ `scan`, `list`, `show`,
`record`, and it is listed in `SWARM_TOOL_NAMES`.
**Check**: the plugin's tool suite asserts the registration, the enum and the
name list.
**Source**: D3; `index.js:1097`, `index.js:1824` (the `swarm_graph` shape).

### RQ-6 `scan` proposes without writing

**Requirement**: `scan` returns the requirement sets and reviewer reports that
have no queue item, and writes nothing.
**Check**: a test runs `scan` against a fixture workspace, asserts the
proposed ids, and asserts the workspace tree is unchanged (file list and
content hashes identical before and after).
**Source**: D3.

### RQ-7 `list` and `show` read the queue

**Requirement**: `list` returns every item with the state counts and the
total; `show` returns one item with its claims and findings.
**Check**: a test writes three item files across three states, asserts the
counts and the total, and asserts `show` returns exactly the requested item.
**Source**: D2, D3.

### RQ-8 `record` writes one item and nothing else

**Requirement**: `record` writes the claims, the findings and the state into
the item's own file under `.agents/reviews/`, leaves every other file in the
workspace untouched, and refuses a path that escapes `.agents/reviews/`.
**Check**: a test records into a fixture workspace, asserts the item file's
content, asserts the rest of the tree is unchanged, and asserts a traversal
attempt (`../escape.json`) is refused and writes nothing.
**Source**: D2, D3.

### RQ-9 The gates still pass

**Requirement**: `node test/run.mjs` exits 0, the module-coverage gate is
green with the new modules recorded in the baseline fixture (with `updatedBy`,
`updatedAt` and `previous` filled in), and no shipped module exceeds its
recorded span.
**Check**: the suite run's last line reads `ALL SUITES PASSED` and the
module-coverage suite's own output reads `ALL CHECKS PASSED`.
**Source**: D6.

### RQ-10 The docs name the new surface

**Requirement**: `README.md`'s tool table and the panel list name
`swarm_review` and the review-queue panel; `prompt-overlay.md` names the tool
among the swarm tools.
**Check**: the plugin's doc suite (or a grep in the suite) finds
`swarm_review` in both files.
**Source**: D6.

## Part 3 — ownership and lanes

| Surface | Owner |
| --- | --- |
| `index.js` (the `swarm_review` tool), `tools/review/**` (new), `test/review-*.test.mjs` (new), `test/run.mjs`, `package.json`, `README.md`, `prompt-overlay.md` | Lane A (host) |
| `client.js`, `test/client-registration.test.mjs` | Lane B (client) |
| `test/fixtures/health-baseline.json` | the Coordinator, after both lanes land |

Lane A and Lane B do not edit each other's files. The baseline fixture is
re-recorded once, by the Coordinator, when both lanes have landed, so the two
lanes cannot write the same JSON at the same time.

## Part 4 - the round that landed it (Coordinator's round, 2026-12-13)

### What the lanes found between them

Two Material findings came out of the client's own review and were fixed in the
client lane before this round:

| Finding | What it was | The fix |
| --- | --- | --- |
| M1 | the client half asks the host for three services (`remote`, `remote.workspaceFiles`, `sessions`) while the registration test still asserted exactly one, so the test failed on the host's own request pattern | `test/client-registration.test.mjs` now asserts the requested names and looks the namespace up through the registry instead of counting services |
| M2 | the client half read `ctx.remote` once, at apply time. The host mounts the remote namespaces after the client connects, so the page found no Remote face and fell back to "the Remote face is not reachable" | the client waits for the namespace (`ctx.inject(['remote.workspaceFiles'], ...)`), bumps an epoch when it arrives, and the page re-reads on that epoch |

The Coordinator's own fix in the same round: the namespace is looked up on the
injected scope (`scope.get('remote.workspaceFiles')`, then `scope.remote?.workspaceFiles`,
then `scope['remote.workspaceFiles']`), because the host exposes each remote
namespace as its own Cordis service, not as a property of one carrier.

### The evidence

- The suite: `node test/run.mjs` reads `29 test suites, 2263 checks executed`
  and `ALL SUITES PASSED (29 suites, 2263 checks)`, exit 0.
- The baseline fixture was re-recorded once, by the Coordinator, after both
  lanes landed: `client.js` 829 -> 978 lines, with `previous`, `previousNote`,
  `updatedBy` and `updatedAt` naming the round and the reason.
- The running GUI: the plugin row was re-enabled and the page refreshed. The
  sidebar shows the **Review queue** row with the count of the items that are
  not accepted; opening it shows the status line
  `live - 1 items - session-12624105-fe0c-457c-9ed5-e12f1de254d7`, the item
  "swarm-lab word frequency" with its requirement set, the state
  `changes-requested`, `8 of 9 claims met`, and
  `open findings: blocking 1, material 2, non-blocking 2`. The switcher
  filters: `Needs review` reads "No item in this state."; `Changes requested`
  shows the item.

### RQ outcomes

| RQ | Verdict | Evidence |
| --- | --- | --- |
| RQ-1 | met | the sidebar row and the page are registered under one id; the GUI shows both |
| RQ-2 | met | the switcher filters in the GUI and in the client-registration suite (18 checks) |
| RQ-3 | met | the page read `.agents/reviews/` over the Remote face: the status line says `live` and names the session |
| RQ-4 | met | the fallback note was observed in the GUI before M2 was fixed ("the Remote face is not reachable") |
| RQ-5 | met | the plugin's tool suite asserts the registration, the enum and `SWARM_TOOL_NAMES` |
| RQ-6 | met | `test/review-queue.test.mjs` asserts `scan` writes nothing (tree hashes identical before and after) |
| RQ-7 | met | the same suite asserts the counts, the total and `show` |
| RQ-8 | met | the same suite asserts the one file written and the refused traversal |
| RQ-9 | met | `ALL SUITES PASSED (29 suites, 2263 checks)`, exit 0; the baseline carries the new spans |
| RQ-10 | met | `README.md` names `swarm_review` in the tool table and in the new "The review queue page" section; `prompt-overlay.md` names the tool |

### The one open item

The host half's new tool is not in the running Host's registry: the Host
imported the plugin's `index.js` at profile boot, and the host row is not
re-applied by a plugin toggle. `cordis_inspect` -> `Tool.listTools` lists
`swarm_worktree`, `swarm_task`, `swarm_graph`, `swarm_child` and `swarm_lsp`,
and no `swarm_review`. A Host restart registers it; the client half needs no
restart, because the client row loads immediately. Until then an item can
still be produced by writing its file in the shape `tools/review/item.mjs`
defines, which is how the queue item in `D:/project/.agents/reviews/` was
produced.
