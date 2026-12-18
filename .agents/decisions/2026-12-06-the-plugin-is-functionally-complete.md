# The plugin is functionally complete after the two deletions

Date: 2026-12-06
Work item: plugin functional completeness (the second confirmation, after the
`docs/` removal `816cec6` and the `runtime-note.md` removal `7822207`).
Branch: `004-graph-task-capability`.

## The question

Did removing `docs/` (167 files) and `runtime-note.md` (26,273 bytes) break the
plugin, or cost it behaviour it must keep? The two removals deleted a tree the
bundler's loader never read and the one file the prompt composition read for
its host facts. The question is whether anything that still ships depends on
either.

## The decision

The plugin is functionally complete. Every surface it registers still works,
nothing shipped still refers to a deleted file, and the two documents that
describe the bundle now point at the code that is actually there. One item
is outside the repository's reach: the running host process still holds the
pre-removal module and needs a restart.

## The evidence

**The surfaces still register.** A runtime probe imported `index.js` and
composed both prompts from the shipped files: the Coordinator prompt is
44,039 characters and carries the overlay's section 12, the delegation
briefing, and the probed-live capability block as its last block; the worker
prompt is 32,372 characters and carries the skill's sections 8, 12 and 13
with the Coordinator's section 12 absent, which is the intended cut. The
bundle's own surfaces are unchanged: one system-prompt section, ten skills,
four tools (`swarm_worktree`, `swarm_task`, `swarm_graph`, `swarm_child`),
the `/swarm` command, and two client registrations.

**Nothing shipped refers to a deleted file.** A residual scan over the
repository for `runtime-note`, `host-adaptation`, `check-policy`, `docs/` and
`graph-lab` returns hits in exactly three places, and all three are honest:
`test/method-report.md` (a dated record whose own head declares that it
describes its own round, not the bundle today), and two test comments that
say in words that the host note is gone. `test/gating.test.mjs:532` asserts
the module never mentions `runtime-note`, and it is green.

**The pack is whole.** `npm pack --dry-run` lists 39 files, and every file the
loader reads is present in the package.

**The suite is green.** `node test/run.mjs` → `ALL SUITES PASSED (10 suites,
744 checks)`, exit 0.

## What was repaired

The `runtime-note.md` removal shortened `index.js` by 106 lines (2165 → 2059;
the `docs/` removal did not touch that file), and the shipped documents kept
citing the old line numbers. Eight citations had gone stale and were
re-measured against the current file:

| Citation | Was | Now |
| --- | --- | --- |
| `swarm_graph` registration | `index.js:1617` | `index.js:1526` |
| the memoised `loadTaskGraph()` | `index.js:1275-1283` | `index.js:1184-1192` |
| the `swarm_graph` call site | `index.js:1694` | `index.js:1603` |
| the read-only board relay | `index.js:1699-1713` | `index.js:1618-1622` |
| the tool description that states the five questions | `index.js:1618-1619` | `index.js:1527-1528` |
| the board tool's wire name | `index.js:1417` | `index.js:1340` |

Four corpus-dependent numbers in `GRAPH-CAPABILITY.md` were also a snapshot
that had moved: the requirement blocks (153 → 158 in 17 sets), the
discovered-work nodes (122 → 133), the board size ("twelve" → sixteen), and a
header caveat that claimed the anchors had not been re-measured. A closing
paragraph now records the fresh measurement and says the table below it is a
dated reading.

A check now resolves every `index.js:NNN` and `client.js:NNN` citation in the
shipped text and prints the line it names. Run it after any change that moves
a line.

## What it costs

These are the real losses, recorded so nobody rediscovers them as bugs.

1. **No machine check compares the shipped text to a canonical source.** The
   surface map (`.agents/decisions/`) records which passage was adapted and
   why, but nothing compares the two sides. A silent divergence would not be
   caught.
2. **The gating engine is inert for shipped text.** The marker engine
   (`swarm:requires`, `swarm:capabilities`) still works and is still covered
   by 110 checks, but no shipped markdown carries a marker, so the engine has
   nothing to gate. The capability block is the only surface signal.
3. **The prompts carry no host facts beyond the capability block.** The note
   held the host identity, the surface map, the handover path and the craft
   list. A session that does not know the host now learns it from the
   capability block alone.
4. **The graph-lab proof bed went with `docs/`.** The shipped suite still
   proves that the five answers are true; it no longer proves that each fix is
   separately discriminating.

## The one thing outside the repository

The host process imported the plugin module once, at startup, and the running
instance started before both removals. The proof is in this session's own
skill catalog: it still reads "the live surfaces are the ones the runtime note
names", which is the pre-removal text. The running host is therefore serving
the old code, and it needs a restart to load the new one.

The old code degrades safely. Its missing-file notice is dropped by the note
scope resolver, so the live prompt is not broken; what is stale is the skill
catalog line and the `/swarm` prose, which still name the removed note. The
restart was not performed from this session because it would end the session
that is asking.

## Boundaries

- This record covers the bundle's own surfaces. The pinned plugin defects
  (KD-01…KD-06 and the follow-ups) remain the user's call on timing; the
  order is fixed by `2026-12-06-the-capability-is-establishing-the-task-graph.md`.
- The graph capability's own work (W4 and the corpus at scale) is untouched by
  this round.
- Branch `004-graph-task-capability` is still unpushed; that is the user's
  call.
