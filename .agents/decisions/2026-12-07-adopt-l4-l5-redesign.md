# Adopt the L4/L5 redesign packages (U5 A+C, U6 B+A+C)

Date: 2026-12-07
Work item: graph-redesign-impl — implementation of the two evaluated designs.
Designs: `.agents/designs/graph-l4-discovery-redesign.md` (U5),
`.agents/designs/graph-l5-path-redesign.md` (U6).
Requirement set: `.agents/requirements/graph-redesign-impl.md`.

## The decision

The user evaluated both designs together with the coordinator and adopted
(AskUserQuestion, 2026-12-07):

- **U5: A+C as one package.** Ops-side 7-class partition with an honest
  headline (actionable count, all evidence preserved), plus promotion
  activation: a ready-to-paste `promationToken` per actionable entry and a
  coordinator convention of carrying `discovers:` tokens at task creation.
  B (derive-side exclusion) and D (lifecycle convention) are deferred —
  reconsidered on evidence after one round of actual use.
- **U6: B+A+C full package.** Tool-side: a first-class
  `boardDependencyFinding` in both answers, plus correct gate semantics
  with three-state openness and `firstActionable`. Coordinator-side:
  actually write `blocked_by` edges via `swarm_task set_dependencies` and
  recapture the board snapshot. D deferred.

## Open-question defaults (design recommendations, accepted with the packages)

U5 design §6:
1. Headline = the actionable count with its notion, raw denominator kept
   alongside (not the raw count alone).
2. `table-row` excluded wholesale today (all 36 are verdict tables); the
   partition keeps every excluded node listed with its class and examples.
3. No stricter marker-separator rule for now; the measured line-wrap false
   positive stays visible in the actionable list (labelled structural class,
   not a live/handled verdict).
4. C's forcing function: a ledger-row convention — a round that promotes a
   discovery into a task records the token in its ledger row; the brief
   template carries the token line. The graph tool cannot enforce it.
5. Promotion-only closure for now; D revisited only if handled-without-task
   staleness proves material after a round of use.

U6 design §5:
1. `firstActionable` considers only `open` (conservative); `unknown` stays
   visible, never guessed into either bucket.
2. `closed` via report-evidence requires ALL blocks evidenced (no threshold).
3. The finding belongs in BOTH `critical_path.result` and `frontier.result`.
4. Snapshot recapture: per round, after edges are written, by the
   coordinator (the graph tool never writes).
5. C's forcing function: the round's plan names blockers; the coordinator
   writes them via `set_dependencies` before dispatch, recorded in the
   ledger row.

## The coordinator conventions (C halves — process, zero tool code)

- **Promotion (U5-C):** when a round promotes a discovery into a task, the
  task description carries `discovers: discovered:<report-file>:<line>`
  (the exact `promationToken` the expansion answer emits — task creation is
  the only write path, `index.js:1348` has no description-edit action).
  The round ledger row records the token.
- **Dependencies (U6-C):** at round planning, for each task that must wait,
  the coordinator reads its revision (`swarm_task get`) and writes
  `blocked_by` via `swarm_task set_dependencies` with `expected_revision`
  (CAS) before dispatch; after writing, recapture
  `.agents/graph/board-snapshot.json` so the cache path carries the edges.
  The host refuses self-blocks, nonexistent blockers and cycles; semantic
  correctness of an edge is the coordinator's responsibility — a wrong
  blocker becomes the critical path authoritatively.
- Both conventions take effect on the next multi-task round; this round is
  a single implementation lane with no blockers to write. Adoption into the
  local plugin copy (`C:\Users\Administrator\.qoder\plugins\swarm-workflow`)
  is a separate follow-up the user has not yet requested.

## Boundaries

- Tool-side changes are ops-only (no derive change, no rule-count change,
  no cache rebuild expected); the contract doc gains minimal §6-style rows.
- Every behavioural change ships a check that can fail; the full suite
  stays green; the two pinned fixture checks named in the designs stay
  green by construction (raw keys untouched; empty-DAG pins preserved).
- No commits unless the user asks.