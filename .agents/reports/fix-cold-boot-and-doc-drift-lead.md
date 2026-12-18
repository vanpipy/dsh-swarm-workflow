# Report — fix the cold-boot registration (item 5) and the craft drift (item 6)

Date: 2026-11-24
Coordinator: lead
Requirement: `.agents/requirements/fix-cold-boot-and-doc-drift.md` (R1, R2, R3)
Repo: `D:\project\dsh-plugins\dsh-swarm-workflow` — branch `main`, base commit `7653903`

## What was asked

User (m00440): "修复一下 五和六" — fix item 5 (the proven cold-boot registration
defect) and item 6 (the craft-inventory and cross-reference inconsistencies).

## Item 5 — the cold boot dropped every primitive, silently

### The defect

`index.js` sampled the host's tool registry once, at apply time:

```js
const tools = toolService(ctx)
if (tools !== undefined) { for (...) registerWhenAvailable(ctx, service, ...) }
```

`toolService` reads the registry through `ctx.get('tools')`, and cordis reads a
service **strictly**: `ReflectService._getImpl` returns undefined unless the
providing fiber is `FiberState.ACTIVE`
(`cordis/src/reflect.ts:233-243`). On a cold boot the plugin's `apply()` can
run while the tools provider's fiber is still LOADING. The registry then reads
as absent, the whole registration block is skipped, and none of
`swarm_worktree`, `swarm_task`, `swarm_child` is registered — for the whole
session, without a word.

The backend services were already handled correctly: `registerWhenAvailable`
bound each registration to a child fiber that starts when the service resolves.
The tool registry itself was never waited for.

### The fix

`registerWhenAvailable(ctx, services, name, register)` now takes one service
key or a list, and the registry joins the list:

```js
registerWhenAvailable(ctx, ['tools', service], definition.name, (childCtx) => {
  const tools = optionalService(childCtx, 'tools')
  if (tools === undefined) return undefined
  try {
    const disposer = tools.register(definition)
    return typeof disposer === 'function' ? disposer : undefined
  } catch {
    return undefined   // one host that refuses a tool must not skip the others
  }
})
```

The waiting fiber carries `inject: ['tools', service]`, so it starts only once
both providers are ACTIVE, and inside it `childCtx.tools` resolves from the
fiber's own store (`reflect.ts:157-158`). The registry is read from the
waiting fiber's context, which holds it by then.

The fallback path for a host without `ctx.inject` now requires every service of
the list to be present, and keeps the older behaviour.

`toolService(ctx)` is still used by `probeToolNames` (`index.js:614`), so it is
not dead code.

### The regression coverage

`test/gating.test.mjs` gained three scenarios and a `hostServices(..., options)`
option that can withhold the registry entirely:

- **G** — the registry arrives after the plugin was applied: nothing registers
  at first, then all three primitives register.
- **H** — the cold boot: a sibling bundle provides the registry only once it
  is itself activated; nothing registers at first, then all three register.
- **I** — every backend service present but the registry never exposed: nothing
  registers, as it must.

Every scenario runs twice — against the local model in
`test/lib/cordis-model.mjs` and against the real host runtime.

### The proof that the checks can fail

With the pre-fix `index.js` restored from HEAD, the gating suite reports:

```
FAIL [host runtime] G a late tool registry still registers every primitive -> []
FAIL [host runtime] H the primitives register once the registry is really there -> []
```

plus the two local-model equivalents — "4 CHECK(S) FAILED", exit code 1. On the
fixed file the suite passes.

## Item 6 — the craft inventory and the cross-references

### R2 — two cross-references that pointed at the wrong file

- `skills/swarm-engineering/tester.md` claimed `shared.md` holds "the review
  smells". They are in `reviewer.md` §4, "4. The review smells". The Tester's
  file now says so and names the section.
- `skills/swarm-engineering/developer.md` said a language file carries "the
  same twelve pieces". It does not: a language file carries `## 0.` and §1–§19
  (its own nineteen numbered sections); the twelve pieces (`### 3.1`–`### 3.12`)
  live in `shared.md` §3. The bullet now says the language file gives the same
  ground in that language's own idioms, under its own numbered sections, with
  the shared twelve pieces staying the rules behind them.
- `skills/swarm-engineering/shared.md:25-31` was reworded for the same reason
  ("the same nineteen sections" was true but ambiguous). No `##` heading was
  touched — the method suite asserts those titles and their order.

### R3 — the inventory said five where the bundle ships nine

Live files now state nine craft files and ten registered skills:

- `runtime-note.md:214` (the Coordinator's view) and `runtime-note.md:228` (the
  worker's view) named only five craft skills and only `swarm-craft-python` for
  "the language in play" — so a Go lane was told to read the Python pieces.
  Both bullets now name all nine skills and all nine file tokens. This was the
  most material instance of the drift: this text reaches every prompt.
- `README.md:331-339` ("each of the five") now says "each of the nine", and the
  "nineteen Python sections" clause became "the nineteen sections in each
  language file". `README.md:214` ("five languages") is about the validation
  test beds and is true; it was left alone.
- `test/method.test.mjs:10-18` header comment now says nine craft files and
  ten skills. The `CRAFT_FILES` array below it already covered all nine.
- `test/method-report.md` keeps its body — it is the record of its own round —
  and gains a banner that says what superseded it.

### The check that holds R3, and the escalation

The doc lane escalated a genuine contradiction in R3: the drafted check ("no
statement that five craft files or six skills ship, except inside the
superseded banner") cannot pass while the dated report's body states the old
inventory in the present tense — and R3 also forbids rewriting that body.

The resolution is recorded in `.agents/decisions/2026-11-24-craft-inventory-check.md`:
keep the body, let the banner mark it as a record, and make the check
mechanical.

- `test/method.test.mjs` section 6 scans the live files (the README, the
  runtime note, the method suite's own header, the nine craft files) for a
  count from an older layout, asserts the README states the current count, and
  asserts the dated report's banner names the current inventory. The stale
  phrase list is assembled word by word, because the suite scans itself.
- `test/render-prompt.test.mjs` section 12 asserts that the craft **bullet** in
  the Coordinator's view and in the worker's view names every craft skill and
  every craft file. The bullet, not the whole file: the note lists all nine
  craft files further up, in a section that reaches every view, so a
  whole-file check would pass even with the broken bullet.

Both discriminate. With the pre-fix `README.md` and `runtime-note.md` restored
from HEAD:

```
FAIL  inventory: the README states the craft count the method suite asserts
FAIL  craft: the coordinator craft bullet names every craft skill
FAIL  craft: the coordinator craft bullet names every craft file
FAIL  craft: the worker craft bullet names every craft skill
FAIL  craft: the worker craft bullet names every craft file
```

— 1 failure in the method suite, 4 in the render-prompt suite.

## What was verified

| Check | Result |
| --- | --- |
| `node test/run.mjs` (local model) | ALL SUITES PASSED (6), exit 0 |
| `node test/run.mjs` with `DSH_CORDIS_MODULE=file:///D:/project/.tmp-fix/node/node_modules/@deepseek-ai/dsh/node_modules/@deepseek-ai/cordis/lib/index.js` (the REAL cordis, extracted from the packed `app.asar`) | ALL SUITES PASSED (6), exit 0 |
| gating suite under the real runtime, scenarios G/H/I | all PASS |
| gating suite against the pre-fix `index.js` | 4 CHECK(S) FAILED — the new checks discriminate |
| method suite against the pre-fix README | 1 CHECK(S) FAILED |
| render-prompt suite against the pre-fix runtime note | 4 CHECK(S) FAILED |
| the full `git diff` (10 files, +214/−61) | read by the lead in full |

The real-runtime run needs the extracted cordis, which was a temporary
verification artifact under `D:\project\.tmp-fix\` and has been deleted. To
repeat it: extract `D:\software\dsh\resources\app.asar` (a packed archive, not
a directory) and point `DSH_CORDIS_MODULE` at the extracted
`@deepseek-ai/cordis/lib/index.js`.

## What was NOT verified

- No live session was observed. The composed prompts are asserted by
  `render-prompt.test.mjs`, and the skill catalog by `skill-stamp.test.mjs`,
  but neither was checked in a running DSH host.
- The `<!-- swarm:requires ... -->` markers and the `{{swarm:...}}` token
  resolution were verified by reading `index.js` and by the suites, not by a
  live session.
- The host's real skill catalog after the `index.js` change was not observed.
- The plugin was not reloaded into the running GUI, so this bundle's fix is not
  yet exercised by the session you are reading this in.

## Files changed

`index.js`, `test/gating.test.mjs` (lead) · `runtime-note.md`, `README.md`,
`skills/swarm-engineering/{tester,developer,shared}.md`,
`test/method.test.mjs`, `test/method-report.md` (doc lane) ·
`test/method.test.mjs` §6, `test/render-prompt.test.mjs` §12 (lead, after the
doc lane reported).

`.agents/` is untracked. It holds the requirement set, the decisions and the
reports for this round. Commit it or delete it — that call is the user's.
