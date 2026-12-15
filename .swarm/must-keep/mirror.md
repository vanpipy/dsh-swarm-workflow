# The mirror, and what it costs

The policy (`prompt-overlay.md` §2.2) and the method (`skills/swarm-engineering/swarm-engineering.md` §2.3)
say the same five rules to two different readers: the coordinator and the worker.
That duplication is deliberate, and the suite allows it — but only where the sentence is
word for word the same in both files, and only inside the two mirror regions:

- the overlay region that starts at the heading `### 2.2 ` and ends at the next `### ` heading,
- the skill region that starts at the heading `### 2.3 ` and ends at the next `### ` heading.

A sentence that appears in both files but outside those two regions fails the suite.
A sentence that appears twice in ONE file fails the suite, whatever the file.

## What this round is for

The two regions restate each rule in different words as well as the same words.
That is where the bytes are: the same rule, told twice, in two voices.

The rule that decides the cut: **a rule is stated once; the other place carries a pointer.**
The pointer names the home and says what the reader gets there. The home keeps the full rule.
So a lane that finds a rule stated in two voices may shorten one of them into a pointer,
as long as the rule survives in one place and the reader is sent there.

## The one thing you may not do

Do not delete the mirror. The suite requires that at least one sentence is still
word for word the same in the policy and in its method mirror, and that the craft files
still share a core. If your cut leaves the mirror with no identical sentence left,
keep one sentence identical on purpose.

## Corpus statistics

The numbers that come from a corpus (`334 sessions`, `774 tool calls`, `43% of 7,269`,
`14 tool calls`, `78%`, `77%`, `2 to 202`, `median 70`) are EVIDENCE for a rule, not the rule.
A rule that says "a budget bounds deliberation" stands on its own. The corpus line says
why the default is what it is. State it once, where it supports the most rule, and let the
other place carry the rule without the arithmetic.
