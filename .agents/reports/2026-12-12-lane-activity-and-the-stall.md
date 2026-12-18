# The lane's own activity, measured — and what Lane B's stall was

Round r26 · 2026-12-12 · the requirement of record: `.agents/requirements/lane-activity-instrument.md`

This is the round's record of record. It supersedes
`.agents/reports/2026-12-12-lane-b-stall-analysis.md` (the earlier diagnosis written the same day,
kept because the r25 ledger row cites it as the correction's evidence).

## The question this round answers

The user asked (m22017) why the graph-reviewer lane failed in round r25, now that the work it
was given is finished. The answer is not "the lane was lazy" and it is not "the lane was stuck":
it is a mechanism, and the mechanism is visible in the lane's own transcript. This round measures
that transcript with a tool that ships with the plugin, and changes the three rules that let the
mechanism run.

## The instrument

`tools/lane/activity.mjs` reads the host's own session record — the transcript the host writes for
every session — and reports what a lane did:

```
node tools/lane/activity.mjs --lane <substring>      # by a substring of the lane's label
node tools/lane/activity.mjs --session <id>          # by the lane's session id
node tools/lane/activity.mjs --parent <id>           # by the parent session
node tools/lane/activity.mjs --lane <substring> --json
```

It reports the lane's identity (id, label, cwd, parent, age, idle time), its shape (turns, steps,
tool calls, the calls by tool), its reads per path, the files it edited and the turn each edit
happened in, its compactions, the distance from its last edit, the per-turn timeline, and **a
verdict with its evidence**. It reads the store and writes nothing into it; a lane that is not
there is refused by name, and a transcript it cannot decode is refused by name.

The verdict is decided **per turn**, and the lane's verdict is its **last turn's**:

| verdict | meaning |
| --- | --- |
| `working` | the turn changed something |
| `reading` | the turn read and changed nothing yet |
| `thrashing` | the turn read at least five times, produced no edit, and either compacted or re-read one path three times or more |
| `idle` | the lane's last activity is older than the threshold (15 minutes by default) |

A per-turn verdict is the only honest one. A whole-session verdict on Lane B reads `working` — the
lane made 63 edits — and would have hidden the stall completely. The lane's status is the *last*
turn's verdict, because "it stopped" and "it stopped because it was looping" are different facts
and only the second one tells the coordinator to act.

## The measurement: Lane B's own numbers

`node tools/lane/activity.mjs --session 1799d83d-ed97-4451-af2f-a6eb1f00cddf`:

```
verdict          idle
                 - no activity for 61 minutes
                 - the lane session has ended
                 - the last turn (7) was thrashing

turns            7
steps            264
tool calls       372
reads            148 over 31 path(s)
edits            63
compactions      28 (proxy 8, lane 20)
since last edit  42 steps (89 tool calls)
```

The per-turn timeline:

| turn | calls | paths | edits | compactions | seconds | verdict |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 27 | 8 | 1 | 2 | 257.8 | working |
| 2 | 21 | 4 | 6 | 0 | 273 | working |
| 3 | 14 | 2 | 4 | 1 | 425.6 | working |
| 4 | 82 | 7 | 25 | 5 | 843 | working |
| 5 | 64 | 8 | 17 | 6 | 1158.8 | working |
| 6 | 82 | 9 | 10 | 6 | 1829 | working |
| 7 | **82** | 8 | **0** | **8** | **1364.8** | **thrashing** |

In the thrashing turn the hottest path was `tools/lsp/go-semantics/go-semantics.go`, read **23
times** in that one turn — the front end the lane had to change and had not changed.

## The finding

1. **The lane was not idle; it was looping.** Turns 1–6 made 63 edits. Turn 7 made none: 82 tool
   calls, 46 reads over 8 paths, 8 compactions, 22.7 minutes, no write. The coordinator's original
   signal ("no file was written") was right about the turn and wrong about the lane.
2. **The loop is self-feeding.** The lane's task carried three front ends at once — the Python
   analyzer, the Go analyzer and the Java analyzer. The design of the change existed only in the
   lane's window. Every compaction dropped it; recovering it meant re-reading a ≈2 000-line
   front end; the recovered design did not fit the window either; the next compaction dropped it
   again. 28 compactions against 264 steps is the loop's fingerprint.
3. **The window shows in the paths.** One of the lane's reads was of `D:\project\dsh-wharm-workflow\…`
   — a path that does not exist, a typo of the workspace's own name. A lane that is working does
   not spell its own workspace wrong.
4. **The evidence that was needed did not exist.** The coordinator could not see any of this. The
   host has no surface that reports a lane's recent tool calls; `job_output` reads a background
   job, not a lane, and the on-disk transcript is not something a coordinator reads by hand.

## The fix, in three parts

**1 · The instrument** (`tools/lane/activity.mjs`, 690 lines, shipped) — the coordinator measures a
lane instead of guessing one. It is now named in the shipped policy: `prompt-overlay.md` §12.7 and
`swarm-prompt.md`'s enforcement ladder, and in the worker method.

**2 · The dispatch rules** (`prompt-overlay.md` §12.2, `swarm-prompt.md`'s "Bound every lane you
spawn", `skills/swarm-engineering/swarm-engineering.md` §11):

- **One front end per lane.** A lane owns one module, one front end, one file set. A change that
  spans three of them is three lanes with three briefs and three board tasks. Lane B carried all
  three, and the working set it had to hold is what the compaction could not restore.
- **Design outside the window.** The plan, the shape and the diagnosis are written down *before*
  the lane starts, in the requirement of record and in the board task, and the brief names them. A
  lane that designs inside its own window has to re-read to remember its own design, and that
  re-read is the treadmill.

**3 · The worker rules** (`skills/swarm-engineering/swarm-engineering.md` §2.3.4 and
`skills/swarm-engineering/developer.md` §2):

- **A failed read is not a read.** A read that fails or returns nothing is not repeated: the lane
  states what it tried, what it got and what it does next, and moves on.
- **The first obligation is a write, not a re-read.** The design travels in writing — in the brief,
  and in a note under the workspace when the lane has to work it out itself. After a compaction
  the lane reads that note, not the source it has already read.

## The verification

| check | result |
| --- | --- |
| `node test/lane-activity.test.mjs` | 30 checks, all passed |
| red proof: the thrash rule off | 3 checks failed (the thrashing verdict, the timeline row, the json verdict) |
| red proof: the path merge off | 1 check failed ("the hot file was read 6 times; the fixture read it seven times") |
| red proof: the idle rule off | 2 checks failed |
| red proof: the steps-since-edit rule off | 1 check failed ("the last edit was 0 steps back") |
| `node test\run.mjs` | **25 test suites, 2075 checks executed — ALL SUITES PASSED**, exit 0 |
| the module-coverage gate | the new baseline entry (`tools/lane/activity.mjs`, 690 lines, longest function `profileOf` 214 at line 260) is verified by the project's own check |

Each red proof is a deliberately broken copy of the tool (`LANE_ACTIVITY` points the suite at it),
so every check in the new suite is shown to be able to fail.

## Two corrections found while writing this report

- **The distance from the last edit was undercounted.** The first implementation compared the step
  numbers, which the host numbers per turn; over Lane B's transcript it reported "9 steps" where
  the true distance is **42 steps and 89 tool calls**. It now counts the steps that come after the
  edit in the record order, excluding the edit's own step by its turn and its step number. The
  fixture's expectation (2 steps after the last edit) is unchanged, and the red proof over the
  distance rule still fails when the rule is removed.
- **The requirement of record said the tool would report `thrashing` over Lane B's transcript.** It
  reports `idle`, because the lane's session ended and the transcript has been silent for an hour.
  The last turn's verdict — `thrashing` — is named beside it, which is the fact the coordinator
  needs. The requirement file was corrected; the file is the requirement of record.

## What this does not do

- It does not fix a lane; it tells the coordinator that a lane needs one. The fix is still a brief
  that carries the design, a smaller file set and a stop.
- The thrashing rule is a heuristic on counts, and a lane that is genuinely thinking looks like it
  once it has read a lot. It is evidence to act on, never a verdict to accept: the coordinator
  reads the lane's last turn before deciding.
- It reads the transcript after the fact. There is no live watch: the coordinator runs it when a
  lane has been quiet, or before the stopping ladder's first step.
- It measures one lane's session. A lane's board task and its report are still the evidence about
  the lane's *result*; the transcript is the evidence about its *activity*.

## The ladder, with the measurement in it

1. `wait_agent` times out.
2. **Measure:** `node tools/lane/activity.mjs --lane <substring>` — the verdict and its evidence.
3. `thrashing` → the lane is stopped and the work is taken over or the brief is narrowed; the
   lost remainder is recorded in the ledger row and in the board task.
   `idle` → read the lane's last turn's verdict before deciding.
4. Stop the lane (`interrupt_agent`, `swarm_child` with `action: stop`, `job_kill`).
5. Record what was completed, what was left unverified, and that the remainder is not covered.
