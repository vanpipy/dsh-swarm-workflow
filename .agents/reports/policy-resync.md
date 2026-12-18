# Report — the policy re-sync (round 3 of the dsh-swarm-workflow engagement)

Lane: `lead` (coordinator). Requirement set: `.agents/requirements/fix-policy-resync.md`.
Decision: `.agents/decisions/2026-11-25-policy-resync.md`.
Request: the user's "先修复一下" (m00831) after the comparison report that found the
bundle's policy text frozen at 2026-11-11 while the canonical copy moved to 2026-11-25.

## What changed

The bundle is a carrier, not an author: it ships the user's own text byte for byte
and keeps every host fact in `runtime-note.md`. The canonical copy in
`D:\project\lazible-jcode\config` is where that text is authored. The two had drifted,
so the three shipped files were re-synced from the canonical and the host note was
brought back up to the surfaces the new text names.

| File | Change |
| --- | --- |
| `prompt-overlay.md` | re-synced from `config/prompt-overlay.md` (33,180 B) |
| `swarm-prompt.md` | re-synced from `config/swarm-prompt.md` (5,959 B) |
| `skills/swarm-engineering/swarm-engineering.md` | re-synced from `config/skills/swarm-engineering/SKILL.md` (36,573 B) |
| `runtime-note.md` | six surface-map rows added; two sentences reworded so the worker scope points at a map it carries and names no Jcode surface |
| `test/verbatim.test.mjs` | the canonical's new anchors are pinned (§2.2.1–§2.2.5, §12.8, §2.3.1–§2.3.5, §11.1, the three new brief fields) |
| `test/render-prompt.test.mjs` | section 13 now scans every shape a Jcode surface takes — command, setting, flag, path — and the worker-scope check follows the same list |
| `test/gating.test.mjs` | the section extractor follows the canonical's deeper tier (§2.7 is now `###`, with `####` beneath it) |
| `README.md` | the craft row names all five language skills; the "Tests" section names the drift checker and how to run it |

## The requirements

- **R1 — the plugin ships the current user policy text.** Met. SHA-256 of each shipped
  file equals its canonical source: `prompt-overlay.md` `A1DF15CE…B94B`,
  `swarm-prompt.md` `F15AFFA7…449A`, `swarm-engineering.md` `72025DB1…B66`. The new
  anchors are pinned in `test/verbatim.test.mjs`, so a later edit to the shipped text
  fails the suite instead of passing quietly.
- **R2 — no prompt tells a DSH lane to run a Jcode-only command.** Met. The surface map
  names every Jcode surface the shipped text names — `swarm await_members`,
  `swarm list_models`, `swarm list`, `swarm message`, `swarm stop`, `swarm summary`,
  `jcode run`, `jcode ambient run-visible`, `[agents] swarm_model`,
  `[agents] swarm_effort`, `[agents] swarm_stall_after_secs`,
  `[agents] swarm_stall_nudge`, `agents.agents_model`, `[autoreview] enabled`,
  `[autojudge] enabled`, `~/.jcode/swarm-prompt.md`, `./.jcode/swarm-prompt.md` — each
  with its DSH counterpart, and the worker's scope names none of them.
- **R3 — the drift cannot recur silently.** Met. `D:\project\.agents\tools\check-policy-sync.ps1`
  compares the three policy files byte for byte and the nine craft files after the
  documented port rewrites.
- **R4 — the plugin's suites still pass.** Met. `node test/run.mjs` → `ALL SUITES PASSED (6)`,
  exit 0, against the local service model and against the real cordis.

## The review's findings, and how each one closed

An independent reviewer lane (read-only; report at
`.agents/reports/policy-resync-review.md`) returned "R1 met, R2 met with one coverage gap,
R4 met, R3 out of scope" and four non-blocking findings. All four are closed:

| Finding | Closed by |
| --- | --- |
| F1 — the Jcode CLI (`jcode run`, `jcode ambient run-visible`) had no map row | a new map row naming them and their counterpart ("no counterpart here") |
| F2 — the check's regex was blind to every shape except `swarm <word>` | `SURFACE_PATTERNS` now covers commands, Jcode's config keys, the session flags and the config paths |
| F3 — `[autoreview] enabled` had no literal row | the flags were added to the `/autoreview` row |
| F4 — the worker-scoped note pointed the worker at a map the worker does not carry | the closing pointer now says where the map lives and why the worker needs none; the opening paragraph no longer says "named below" |

The reviewer also confirmed that the repaired checks discriminate: demoting `### 2.7`
to `## 2.7` fails the gating suite, and injecting an unmapped command fails section 13.
That was reproduced here on scratch copies of the bundle, one mutation at a time:

| Mutation | Result |
| --- | --- |
| the `swarm list` map row removed | Coordinator and skill checks fail |
| the Jcode CLI row removed | skill check fails |
| the flag forms dropped from the map | Coordinator and skill checks fail |
| a Jcode command named in a worker-scoped sentence | worker check fails |

## The drift checker

`D:\project\.agents\tools\check-policy-sync.ps1` (19,252 B), next to `check-tiers.ps1` and
outside the repository on purpose: it spans two repositories and neither one carries it.

- Three policy files: compared byte for byte (SHA-256 and length), no normalisation.
- Nine craft files: compared after the documented port rewrites — the frontmatter fold,
  the path→Skill literals, the file→Skill wordings, the sentence-initial capitals.
- On the real trees: exit 0, `DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted`,
  `passed: 12   failed: 0   not comparable: 0`.
- On a copy of the bundle with one character changed in `prompt-overlay.md`: exit 1,
  `1 drifted`. The check is symmetric — perturbing the canonical side fails it too.
- Its own limit, printed by the script: the craft comparison collapses whitespace, so
  every word is checked but a re-wrap alone is not.
- This host has no `powershell.exe` on PATH; it runs as
  `& 'C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe' -NoProfile -ExecutionPolicy Bypass -File …`.

## What was not covered

- No live DSH session was run against the edited bundle: the plugin was exercised through
  its own suites and the two service models, not through a fresh GUI session.
- The checker lives outside both repositories, so it is not versioned with either. It
  follows the house convention of `check-tiers.ps1`, which sits outside its repository on
  purpose; moving it into a repository is the user's call.
- The canonical repository's own record contradicts its port script:
  `D:\project\.agents\decisions\2026-11-25-craft-skills-port.md:64,66` map "beside this file"
  and "this directory" to a wording the port script never produced, and the canonical's
  README provenance does not list the deviation. The canonical text and the port script
  agree with each other; only the decision table is stale. It was left alone — it belongs
  to the craft-port work item, not to this one.
