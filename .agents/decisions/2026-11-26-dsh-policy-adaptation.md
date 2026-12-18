# Decision: adapt the shipped policy text to this host, and make the divergence deliberate

Date: 2026-11-26
Work item: `dsh-policy-adaptation`
Requester: user (m01261) — "结合 dsh 的机制 进行适合 dsh plugin 的改写工作"

## What changed

On 2026-11-25 the plugin's three shipped files were re-synced byte-for-byte from the
canonical `D:\project\lazible-jcode\config`. That brought the user's evidence-sufficiency
mechanism (thresholds, tool-call budgets, the end event, the bounded read phase, the
bounded verification phase) into the plugin verbatim, and it also brought the Jcode
surfaces the mechanism is written against.

The plugin composes that text into every prompt. A lane in a DSH session therefore reads:

- `swarm await_members`, `swarm list`, `swarm message`, `swarm stop`, `swarm summary` —
  tools this host does not have;
- `/autoreview`, `/autojudge`, `/review`, `/judge`, `[autoreview] enabled` — commands no
  tool exposes here;
- the todo lane's `details` field and "the server-level swarm plan" — carriers this host
  does not have;
- `scratch/` — a directory that does not exist here.

The policy asks a lane to act on surfaces that are absent. A rule that cannot be executed
is not a rule; it is noise that costs the lane a tool call to discover it is noise.

## The options

**A — Adapt the shipped text in place, and make the divergence deliberate.**
Rewrite the three shipped files so they name this host's surfaces and carriers, record
every adapted passage in the repo, and change the cross-repo checker from "must be
byte-identical" to "must be identical except for the recorded adaptations, and each
recorded adaptation must match its recorded hash".

**B — Keep the shipped text byte-for-byte and extend the runtime note.**
The plugin already has a surface map for exactly this. The cost: every lane has to hold
a translation table in its head while reading a rule, and the two copies of the method
(the note's map and the policy's surface names) can disagree without any check catching
it. The user asked for a rewrite, not a second map.

**C — Fork the method into a DSH-specific variant file.**
Keeps the canonical untouched and lets the host variant diverge freely. The cost: two
copies of the user's method, each with its own drift, and no way to tell which one a
prompt was built from.

## The choice: A

The shipped text is the user's method, and the method is host-agnostic; only its surfaces
and carriers are host-specific. The plugin is the carrier of that text for this host, so
the carrier is where the adaptation belongs — and every adaptation is recorded so the
text can be carried to another host, or the method re-synced upstream, without guesswork.

Concretely:

1. The three shipped files name this host's surfaces (`subagent`, `spawn_teammate`, the
   shared board, `todo_write`, `wait_agent`, `list_agents`, `send_message`,
   `interrupt_agent`, `swarm_child`, `job_output`) and this host's carriers (the board
   task's `description` as the requirement carrier, `.agents/requirements/<work-item>.md`
   as the durable copy).
2. The mechanism keeps its numbers and its force: 45 tool calls for the coordinator's
   read phase (floor 20, cap 45), 20 for an investigation lane, 2 per acceptance
   criterion (cap 20) for the verification phase, the four end conditions, the
   three-field brief contract.
3. One host-specific rule is added to §2.2.2 because the host's shape demands it:
   coordination calls — spawning a lane, messaging a lane, waiting on a lane, writing a
   ledger row or a board task — are not reads and do not consume the read budget. Without
   it, a Coordinator that delegates five lanes would blow its read budget through
   coordination it never chose to spend.
4. The runtime note keeps what the shipped text still cannot say: the surfaces with no
   counterpart here (the Jcode CLI, the review commands, the `~/.jcode` override paths,
   the model-routing settings) and the host facts about how a requirement is handed over.
   It stops claiming that the shipped text is byte-for-byte the canonical.
5. `docs/host-adaptation.md` (and the machine-readable `docs/host-adaptation.json`) records
   every adapted passage: file, section title, reason, and the SHA-256 of the adapted
   section text. The cross-repo checker reads it: a section that differs from the
   canonical without being listed fails; a listed section whose text changed without the
   record being updated fails; a listed entry that no longer differs fails.

## Consequences, stated plainly

- The plugin's copies of the three files now differ from `D:\project\lazible-jcode\config`
  **on purpose**. That repo is not modified by this work item. The adaptation is
  host-specific; the record makes it portable.
- The craft files under `skills/swarm-engineering/` stay byte-identical to the canonical:
  they are host-neutral (the only host-ish token in the nine files is one benign `host` in
  the TypeScript file), so there is nothing to adapt there.
- The plugin's invariant changes: the shipped text used to be "the user's text, shipped
  byte for byte, with every host fact in the note". It is now "the user's text, adapted to
  this host's surfaces, with every adaptation recorded and guarded". The note still owns
  the host facts; it no longer owns the translation.
- The lanes' briefs were written with this mapping table as their single source of truth,
  so the three files use one set of names, not three.

## Alternative worth keeping open

If the user later wants the upstream (`lazible-jcode`) repo to carry the same mechanism in
a host-neutral form — naming surfaces abstractly ("the host's lane-listing call") instead
of concretely — the two repos would converge again without either losing the mechanism.
That is a change to the user's method, not to the plugin, and it is not this work item.
