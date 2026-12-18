# Decision — the graph answer is a read, so the exemption list is untouched

Date: 2026-12-06
Work item: `graph-task-capability` (Stage 1)
Requirement: `.agents/requirements/graph-task-stage1.md` I10

## The question

The plugin gained a fourth tool, `swarm_graph`. The runtime note's coordinator
section carries a "The surfaces this host offers" list, and the policy's
`prompt-overlay.md` carries a list of the coordination calls that do **not**
draw on the read budget. Two suites hold those two lists to one set
(`test/method.test.mjs:869-881`): a surface the note lists and the exemption
list omits is a call the policy charges to the read budget, and a name the
exemption list adds that the note does not list is a call this host does not
offer.

So adding `swarm_graph` to the note's surface list would have forced it into
the exemption list — and the exemption list lives in the **user's canonical
policy text**, which Stage 1 does not touch.

## The options

1. Put the tool in the note's surface list and extend the exemption list in
   the canonical policy. Cost: a Stage 2 edit smuggled into Stage 1, and the
   guard's adaptation record would have to move with it.
2. Charge the graph answer to the read budget and keep the note's surface list
   alone. The tool is still advertised to the Coordinator, in its own bullet
   with its own lead-in.
3. Keep the tool out of the prompt entirely. Cost: the Coordinator cannot know
   the tool exists, so the capability is dead on arrival.

## The choice

Option 2.

`swarm_graph` answers from the workspace's own artefacts, so its cost is a
read: it is charged to the read budget like any other read, and the policy's
exemption list is unchanged. The note's coordinator list is the list of the
**host's** surfaces (each one replaces a Jcode surface, and the note says so);
`swarm_graph` replaces none, so it does not belong in that list and sits after
it, under a lead-in that says so.

The alternative was rejected on cost, not on principle: extending the
exemption list is a defensible edit, but it edits the user's canonical text in
a stage that was scoped to the plugin, and the user has not been asked about
it. If the graph turns out to be used as a bookkeeping call often enough that
charging it to the read budget hurts, that is a Stage 2 question with the
user, and it belongs in the exemption list there.

## What it costs

- The read budget now charges for a graph query. A Coordinator that asks three
  questions spends three of its read calls. The policy's bound (45 calls,
  scaled per target item) still holds, and the graph's value is that one call
  replaces several file reads.
- The note carries a bullet outside the surface list. The suites that check the
  two lists are still green because they check the lists, not the bullets.

## How it is checked

`test/method.test.mjs` (the two lists agree), `test/host-surface.test.mjs`
(every bundle tool is marked in the note), `test/swarm-tools.test.mjs` (the
bundle builds four tools), and `test/swarm-graph.test.mjs` (the tool itself).
