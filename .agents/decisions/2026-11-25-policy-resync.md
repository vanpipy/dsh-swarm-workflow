# Decision — the direction of the policy re-sync

Date: 2026-11-25
Work item: `fix-policy-resync`

## The question

The user's policy text exists in two places: the bundle's three shipped files
(`prompt-overlay.md`, `swarm-prompt.md`, `skills/swarm-engineering/swarm-engineering.md`)
and the canonical copies in `D:\project\lazible-jcode\config\`. They have diverged:
the bundle's copies stopped at 2026-11-11 (`2df6ab1`, `c99d993`), while the canonical
copy moved through 14 commits to 2026-11-25 (`59e6d00`, `235b19b`, `350fcf2`,
`39ce723`, `5aa2cc1`, …). Which side is the source?

## Evidence

- The bundle's own rule: runtime-note.md states the bundle ships the user's text
  "byte for byte, and every host-specific fact lives in runtime-note.md, the one file
  the plugin wrote". The bundle is therefore a carrier, not an author.
- The bundle's history shows a one-way import: `c99d993 refactor: ship the policy
  verbatim` took the text from the user's canonical copy. No commit in the bundle
  ever edited the policy's substance — only `2df6ab1 docs: renumber the code-health
  section as 7.0`, which is a numbering fix the canonical also carries.
- The canonical repository's `config/` copies are what the canonical repository edits
  and tests (`check-tiers.ps1` asserts against them); the live `~/.jcode` copies are
  a mirror of them (`scripts/install` writes `~/.jcode/config.toml` and the skills,
  and verifies the two prompt files against the live ones).
- The bundle's shipped text is *the same artifact* on both sides — it even names
  `prompt-overlay.md` and `swarm-prompt.md` in the skill's own text — so the two
  copies must be the same text, not two variants.

## The choice

**The canonical repository is the source; the bundle re-syncs from it.**

The three shipped files are replaced by the canonical copies byte for byte. Nothing
in the shipped text is adapted: adaptation would break the byte-for-byte rule and
would make the bundle a second author of the user's policy.

Every host-specific fact lives in `runtime-note.md`, which the plugin owns. The new
text names Jcode surfaces the host does not have (`swarm list`, `swarm message`,
`swarm stop`); the host note gains those rows in its surface map, and the composed
Coordinator and worker scopes carry the DSH counterparts.

The alternative — porting the mechanism into the bundle by hand, adapted — was
rejected: it would produce a fourth variant of the same text and re-introduce the
drift this round removes.

## Consequences

- The bundle's policy text gains the evidence-sufficiency mechanism (thresholds,
  tool-call budgets, the end event, the bounded read phase, the bounded verification
  phase) that the canonical copy gained on 2026-11-20 to 2026-11-25.
- The bundle's `runtime-note.md` must grow the surface map, and the composed scopes
  must be re-checked: the worker scope now receives the overlay's §2.2.1–§2.2.5 and
  the skill's §2.3.1–§2.3.5, which name commands that do not exist on this host.
- `test/verbatim.test.mjs`'s anchors must survive the new text, and new anchors are
  added so the bundle cannot silently fall behind again.
- The canonical repository is not modified in this round.
