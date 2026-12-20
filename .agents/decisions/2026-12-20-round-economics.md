# Decision — the rounds of this repository run on a written budget (2026-12-20)

Work item: `round-economics`. The requirement file is
`.agents/requirements/round-economics.md`; this file holds the decisions that the
requirements do not decide themselves.

## Decision

A round in this repository is one theme, at most four items, one candidate, one report,
and one pair of verdicts. Four rules make that shape hold:

1. **Split before it starts.** A theme that needs more than four items is written down as
   named sub-rounds before the first lane is dispatched. Each sub-round names its own
   requirement ids, its own candidate SHA and its own pair of verdicts.
2. **Review and test together.** The Reviewer and the Tester are dispatched in the same
   minute, from the same commit SHA. A verdict that names another revision is not a
   verdict for the round.
3. **One report per round.** The requirement file holds the acceptance conditions. The
   report holds the implementation, the evidence and the verdicts. The Developer writes
   the report; the Coordinator appends the two verdict sections. A condition that is
   written in the requirement file is not repeated in the report.
4. **A bounded read.** Every brief names the files the lane reads, at most six of them,
   and the lane writes what it finds to `.agents/scratch/<round>-notes.md`. The brief
   carries the measured facts, so the lane does not re-derive them.

## Why

Measured on the round that was paused (`feature/prompt-preset-align`, base `0f08622`):
the Developer lane ran 312 minutes and 1 278 tool calls for a change it never committed.
Seventeen of its 39 scratch files answered one question, ten rebuilt a host oracle that
already exists inside the installed host, and the facts were handed over in a chat
message and a file outside the repository — so the lane re-derived them and reached a
different number (its corpus header says "264 lines" where the measurement says 237
rows). The lane read `index.js` 162 times and made 3 `apply_patch` calls.

The suite costs 184.9 s for 35 suites in separate processes, of which 149.8 s is five
suites. This session ran the full suite 120 times.

The records cost more than the code: 267 files in `.agents/` weigh 4 783 746 B against
16 972 lines of shipped JavaScript, with an average report of 22.8 KB.

Each rule above removes one of those costs. The budget file (R4) removes the seventeen
scripts; the oracle (R1) removes the ten rebuilds; the selector (R2) removes the repeated
full runs; the written facts (R3) and the bounded read (R8) remove the re-derivation and
the re-reading; the split (R5), the parallel pair (R6) and the single report (R7) remove
the round's width and its serial waiting.

## What this decision does not do

- It does not change a shipped file. The rules bind the rounds of this repository; they
  are not written into the plugin's shipped prompts in this round. The generalisable
  half — write the facts down, split the round, review and test together, one report,
  a bounded read — belongs in `skills/roles/coordinator.md`, and that file is owned by
  the next round, which also owns the seven-file prompt budget. Writing it twice would
  cost exactly the bytes this round removes.
- It does not retire the round it pauses. The `swarm_child` / `swarm_review` round keeps
  its requirement ids and its parked work; it is re-planned below.

## The plan for the parked round

The parked round holds 17 items (B1–B5 and C1–C12 of its brief). It becomes five rounds
of at most four items, in this order. Each round keeps its own candidate and its own
verdicts, and each round's brief names its own files.

| round | items | theme | preset |
| --- | --- | --- | --- |
| B-1 | B1, B2, B3 | the prompt home for `swarm_child`, the board-row closing owner in `swarm-prompt.md`, the per-preset permission re-alignment in `role-policy.js` | the Coordinator |
| B-2 | B4, B5 | the persona clauses in `cordis.patch.yml`, the dedup suite extended to `skills/roles/*.md` | the four presets |
| C-1 | C1, C6 | the `counts` schema fix in `index.js` and its red proofs | the Reviewer |
| C-2 | C2, C3, C7 | the reviewer's cognition, its allow-list, the sentence that names the queue tool | the Reviewer |
| C-3 | C4, C5 | the README corrections and the seven-file byte ratchet | the four presets |

The order is deliberate: C-1 fixes the schema that keeps the `swarm_review` tool out of
the host's registry, so C-2 can give the Reviewer a tool that the host actually accepts.
The byte ratchet comes last, because every earlier round moves prompt bytes.

The parked work stays where it is: the `swarm_review` output-schema fix is parked at
`D:\project\.swarm-work\lead\parked-bc\index-js-counts-fix.diff` and the round's
measurements at `D:\project\.swarm-work\lead\parked-bc\`.

## The rules that belong to a brief

A brief for a lane in this repository carries:

- the base commit and the branch, and the candidate the lane hands over;
- the requirement ids and their observable checks, with the file each check reads;
- the measured facts the lane would otherwise derive, with the command that produced
  them;
- at most six files the lane reads, named by path;
- the write scope, and the paths that are out of scope;
- the scratch notes file the lane writes its findings to;
- the report contract: what the lane hands back, and the evidence it must carry.

The brief is the lane's whole context. A lane that has to ask for a fact the brief could
have carried has found a hole in the brief.
