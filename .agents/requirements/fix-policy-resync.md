# Requirement set — re-sync the plugin's shipped policy with the canonical text

Work item: `fix-policy-resync` (round 3 of the dsh-swarm-workflow engagement).
Source of the request: the user's "先修复一下" (m00831) after the comparison report
that named the plugin's policy text as frozen at 2026-11-11 while the canonical copy
in `D:\project\lazible-jcode\config` had moved to 2026-11-25.

## R1 — The plugin ships the current user policy text

The three files the plugin ships as the user's own text
(`prompt-overlay.md`, `swarm-prompt.md`, `skills/swarm-engineering/swarm-engineering.md`)
must be byte-identical to the canonical copies in
`D:\project\lazible-jcode\config\{prompt-overlay.md, swarm-prompt.md, skills/swarm-engineering/SKILL.md}`.
The plugin's own rule (runtime-note.md, verbatim.test.mjs) is that the plugin ships the
user's text byte for byte and keeps every host fact in the host note; shipping a
2026-11-11 snapshot violates that rule in substance even when the files are internally
consistent.

check: `git diff --no-index` over the three pairs reports no differences, and the
plugin's own suites pin the canonical's new anchors (overlay §2.2.1–§2.2.5 and
§12.8; skill §2.3.1–§2.3.5 and §11.1; brief's three new brief fields).

source: user request m00831 + the plugin's own byte-for-byte rule
(runtime-note.md "Where the work is written down on this host", verbatim.test.mjs:1-20).

## R2 — No prompt tells a DSH lane to run a Jcode-only command

Every host-specific surface the newly shipped text names must be mapped to a DSH
surface in `runtime-note.md`, the one file the plugin owns and the only file allowed
to carry host prose. The new text names the Jcode swarm commands `swarm list`,
`swarm message` and `swarm stop` (skill §11.1, overlay §12.8); on this host the
equivalents are `swarm_child list` / `swarm_child steer` / `swarm_child stop`,
`send_message`, and the shared task board.

check: runtime-note.md's surface map names every Jcode surface the shipped text
names — the commands (`swarm await_members`, `swarm list_models`, `swarm list`,
`swarm message`, `swarm stop`, `swarm summary`, `jcode run`,
`jcode ambient run-visible`), the settings (`[agents] swarm_model`,
`[agents] swarm_effort`, `[agents] swarm_stall_after_secs`,
`[agents] swarm_stall_nudge`, `agents.agents_model`), the session flags
(`[autoreview] enabled`, `[autojudge] enabled`) and the config paths
(`~/.jcode/swarm-prompt.md`, `./.jcode/swarm-prompt.md`) — each with its DSH
counterpart, and the worker's composed scope — which carries no map — names no
such surface at all. `node test/render-prompt.test.mjs` asserts this
mechanically: its section 13 fails when a surface named in a view is not mapped,
and fails when the worker's scope names one.

source: user request m00831 + runtime-note.md's surface-map rule.

## R3 — The drift cannot recur silently

The two repositories hold the same artifact in two places and nothing compares them.
A checker must compare the plugin's three shipped files and its nine craft files
against the canonical copies, normalising the differences that are intentional
(frontmatter shape, "file" → "Skill" wording, path rewrites), and must fail loudly
when the two sides diverge.

check: the checker exists outside the plugin repository (next to `check-tiers.ps1`),
exits 0 on the current tree, and exits non-zero when one shipped file is perturbed.

source: user request m00831 + the comparison report's third finding.

## R4 — The plugin's suites still pass

The re-sync must not break the bundle: the six suites (render-prompt, method,
swarm-tools, gating, verbatim, skill-stamp) must pass after the change, and the
composed prompts must still contain what the plugin composes them from.

check: `node test/run.mjs` exits 0 and reports all six suites passed.

source: the plugin's own test contract (`test/run.mjs`).

## Out of scope

- Editing the canonical repository `D:\project\lazible-jcode` (it is the source, not
  the target).
- Rewriting the nine craft files: they are already semantically aligned with the
  canonical craft skills after the item 6 work.
- Re-designing the policy text itself: this round re-syncs, it does not rewrite.

## Evidence (recorded after the change)

- **R1** — SHA-256 of each shipped file equals its canonical source:
  `prompt-overlay.md` `A1DF15CECCDE23AB…`, `swarm-prompt.md` `F15AFFA7F63CE093…`,
  `skills/swarm-engineering/swarm-engineering.md` `72025DB19EA8C134…`. The canonical's
  new anchors are pinned in `test/verbatim.test.mjs` §4: overlay `#### 2.2.1`–`#### 2.2.5`
  and `### 12.8`, skill `#### 2.3.1`–`#### 2.3.5` and `### 11.1`, and the brief's three
  new fields. The pin fails loudly when the shipped text moves; the drift checker (R3) is
  what catches the copy going stale.
- **R2** — the surface map gained four rows (`swarm list`, `swarm message`,
  `swarm stop`, `swarm summary`) and then three more after the review: the Jcode
  CLI (`jcode run`, `jcode ambient run-visible`), the session flags (`[autoreview]
  enabled`, `[autojudge] enabled`) and `[agents] swarm_model` in the model row.
  The host-identity sentence no longer names `swarm list_models` in the worker
  scope, and the closing pointer of "The names in the skill that are runtime names"
  now says where the map lives instead of pointing a worker at a map the worker
  does not carry. `test/render-prompt.test.mjs` section 13 now scans every shape a
  Jcode surface takes — command, setting, flag, path — not just `swarm <word>`.
  Both directions were proven on scratch copies of the bundle: dropping the
  `swarm list` row fails the Coordinator and skill checks; dropping the Jcode CLI
  row fails the skill check; dropping the flag forms fails the Coordinator and
  skill checks; naming a Jcode command in a worker-scoped sentence fails the
  worker check.
- **R4** — `node test/run.mjs` → `ALL SUITES PASSED (6)`, exit 0, twice: against the
  local model (`test/lib/cordis-model.mjs`) and against the real cordis extracted from
  `D:\software\dsh\resources\app.asar` (gating scenarios A–I green under "host runtime").
- **R3** — `D:\project\.agents\tools\check-policy-sync.ps1` (19,252 B), next to
  `check-tiers.ps1` and outside the repository on purpose: it spans two
  repositories and neither one carries it. It compares the three policy files byte
  for byte (SHA-256 and length) and the nine craft files after the documented port
  rewrites (the frontmatter fold, the path→Skill literals, the file→Skill
  wordings), and it prints the limit it cannot see: the craft comparison collapses
  whitespace, so every word is checked but a re-wrap alone is not. Run on the real
  trees: exit 0, `DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted`,
  `passed: 12   failed: 0   not comparable: 0`. Run on a copy of the bundle with one
  character changed in `prompt-overlay.md`: exit 1, `1 drifted`. The README's
  "Tests" section names the checker and the invocation, including the
  `powershell.exe` full path this host needs — it is not on PATH.
