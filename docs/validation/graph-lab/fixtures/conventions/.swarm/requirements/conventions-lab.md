# Conventions — the requirement set of the conventions fixture

Work item: `conventions-lab`

The conventions fixture is the bed's second corpus. It is not part of the frozen
corpus — `fixture/` is byte-pinned by `fixture-manifest.json` and must not grow —
and it exists to exercise the conventions the plugin documents:

* a requirement block carries a written id of its own, not a derived one;
* a board task names the requirement set and the ids it covers;
* two board tasks depend on each other, so the dependency graph has edges;
* a report carries a follow-up marker, and a board task promotes that discovery
  by naming its node id.

## RC-01 The written id is read

id: RC-01
requirement: A requirement block states the id it carries, and the coverage answer reports that id as a written id rather than a derived one.
check: the coverage denominator counts the block, and reports writtenIds = 4 and derivedIds = 0.
source: .swarm/reports/conventions-report.md

## RC-02 The board mention covers the requirement

id: RC-02
requirement: A board task that names a requirement id covers that requirement, and the graph carries the edge that says so.
check: the coverage counts name the block as covered, and the graph carries one satisfies edge per named id.
source: .swarm/reports/conventions-report.md

## RC-03 The dependency chain is visible

id: RC-03
requirement: A board task that is blocked by another task contributes an edge to the dependency graph, and the critical path names that chain.
check: the critical path denominator counts the board's dependency edges, and the longest chain holds every task of the chain, leaf included.
source: .swarm/reports/conventions-report.md

## RC-04 The requirement nobody covers

id: RC-04
requirement: A requirement block that no board task names stays uncovered, and the coverage answer names it.
check: the uncovered count names the block, and the uncovered list carries its id.
source: .swarm/reports/conventions-report.md
