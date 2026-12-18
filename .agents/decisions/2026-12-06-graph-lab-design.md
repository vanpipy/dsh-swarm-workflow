# Decision — how the `swarm_graph` capability is tested

**Date:** 2026-12-06
**Work item:** `graph-lab`
**Question:** the user asked *使用 `D:\project\swarm-lab` 作为测试项目，设计一下如何测试* — use the
real five-round swarm lab as the test project and design how to test the improved plugin.

## The options

| option | what it buys | what it costs | verdict |
|---|---|---|---|
| **A. A synthetic corpus** — a fixture built for the tool | total control over every shape the tool must handle: cycles, ambiguous ids, derived ids, multi-writer files, bare markers | the expected values would be the ones the tool's own author chose; a synthetic corpus cannot tell us whether the tool is right about a real lab, only whether it agrees with itself | rejected |
| **B. The live `D:\project\swarm-lab` directory, read in place** | the real corpus, always current | the lab directory is a working repo that can be edited, re-run or deleted; every expectation would drift with it, and the bed could not be re-run by anyone else | rejected |
| **C. A byte-frozen copy of the live corpus, plus synthetic fixtures only where the corpus cannot reach** | the real corpus, pinned by sha256 and reproducible after the lab is gone; synthetic fixtures fill exactly the gaps the corpus has | the freeze is a one-time cost, and the frozen copy answers the *live* corpus only as long as the freeze is faithful | **chosen** |

**Chosen: C.** The freeze is taken from the source repository's **working tree**, not from HEAD,
because the working tree is the corpus the five-round lab actually left behind: two of the eight
files carry uncommitted Round-10 work (`textmetrics-lab.md` with 14 blocks and 18 `requirement:`
fields, `README.md` with the `--top` documentation). Six of the eight files are byte-identical to
their HEAD blob; the byte comparison settled that, and an earlier draft's claim that they
differed in line endings only was removed when it was measured.

The synthetic part is deliberately tiny: a four-file two-work-item corpus whose dependency
edges form a real 2-cycle, because the real corpus has exactly one work item and therefore can
never produce a cycle. Everything else — every count, every id, every line number — is derived
from the real files.

## The second decision: how a check is allowed to fail

The review of the capability found that the shipped suite's five op-assertions are substring
checks over a serialised answer, and they pass on an empty answer. If the bed were written the
same way, it would inherit the defect it exists to kill.

**Chosen:** every check carries the **contract-correct** expected value — the value the design
and the contract imply, not the value the plugin currently produces — and the runner classifies
the difference in three ways:

| outcome | meaning |
|---|---|
| `PASS` | observed == expected |
| `KNOWN-DEFECT` | observed != expected, and the check is registered in the defect register with its cause (`file:line`) and its fix |
| `FAIL` | observed != expected, and the check is not registered — the bed is wrong, or the plugin regressed |

The exit contract follows: **0** = no unexpected failure and every registered defect still
reproduces; **1** = an unexpected failure; **2** = a registered defect turned green, so the
baseline must be re-established before the bed is trusted again.

The cost of this choice is real: the bed is red on its first run by design, because five plugin
defects are open. The alternative — asserting today's behaviour — would have produced a green
bed that measures nothing, which is the exact failure the review found in the shipped suite.

## The third decision: what the bed does *not* do

The bed does not fix the plugin. It measures five defects and names the fix for each:

| id | defect |
|---|---|
| KD-01 | a board that is present but empty is reported as a degradation (`ops.mjs:833-854` decides availability by task count) |
| KD-02 | the longest board chain drops its leaf (`derive.mjs:207`, plus a non-stack-aware memo) |
| KD-03 | the answer never says where its board came from, and says "live board" for a file |
| KD-04 | `cycleDetected` is the literal `false`; the DFS truncates a cycle; the gating item lists itself |
| KD-05 | the shipped suite needs a repository `.agents/` while its header says it does not |

A bed that fixed the plugin would answer "is the plugin correct?" with a plugin the bed had
just changed. Keeping the fixes outside the bed means a fix that lands later is *visible* —
the check flips from `KNOWN-DEFECT` to `PASS`, the runner exits 2, and the baseline is
re-established deliberately.

## The fourth decision: the record's boundaries

`R-10` requires the record to state what was not verified, in the repo's own words
(`docs/validation/craft-lab/acceptance.md`: "The comparison is between two briefs, not two
environments"). This bed has no live board on this host and no team member, so the live-board
path is unmeasured; the plugin's own 138-block corpus is a second fixture and is not this one;
and 21 corpus shapes the real lab does not have stay uncovered, of which the cycle fixture
covers two. `docs/validation/graph-lab/acceptance.md` §"not verified" names each of them.

## Consequence

The bed is a **baseline instrument**, not a green/red gate on the plugin. Its value is that
every number in it is independently derived (`oracle.md`), every expectation is value-exact
(`R-02`), every check has a named failure proof (`R-03`), and the defects it pins are pinned
*red* so their closure is a visible event rather than a silent edit.
