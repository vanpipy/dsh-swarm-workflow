# Work item: swarm-plugin-consistency-audit

Audit the bundle at `D:\project\dsh-plugins\dsh-swarm-workflow` for internal
consistency. The working tree is at HEAD `7653903` plus 14 modified files and
the untracked `docs/host-adaptation.{md,json}` and `.agents/`.

Canonical text for comparison: `D:\project\lazible-jcode\config` (HEAD
`f301fe0`, clean tree). Read-only for this work item.

Out of scope: the host's own code, any fix (this work item reports findings
only), and the historical validation reports under `docs/validation/` except
where a *current* document cites them as current fact.

## Shared constraints

- Audit only. A lane MUST NOT modify any file except its own report under
  `.agents/reports/`.
- Every finding cites `file:line` for both sides of a contradiction.
- Classify each finding: Blocking / Material / Non-blocking / Out of scope.
- No claim without evidence: a command and its output, or a `file:line`.
- Historical records (`docs/validation/audit-rounds/*`, `test/method-report.md`)
  are not to be rewritten. A finding against them is about a *current*
  document asserting a stale fact, not about the record itself.

## Requirements

### R-A1 — One coherent fact set across the shipped documents
The three shipped policy files and the plugin-owned note state the same
numbers, the same host surfaces and the same carriers.

check: every numeric constant (read budget 45 / 5 per target item / floor 20 /
cap 45 / 20 per lane / 2 per criterion / cap 20 / 5 s TTL / 8000) and every
named surface appears with exactly one value across
`prompt-overlay.md`, `swarm-prompt.md`,
`skills/swarm-engineering/swarm-engineering.md`, `runtime-note.md`; report each
divergence with `file:line` for both sides.

source: the four files; `docs/host-adaptation.md` for what is deliberately
adapted.

### R-A2 — Titles agree with their bodies
A heading states the same claim as the passage under it.

check: for each of the three shipped files, list every heading whose body
contradicts its own title; verify against the canonical where the heading was
not adapted.

source: `skills/swarm-engineering/swarm-engineering.md` §14 and §14.1 (known
mismatch), `prompt-overlay.md` §12, `swarm-prompt.md`.

### R-A3 — Internal cross-references resolve
Every reference to a section, file, skill or surface inside the shipped
documents points at something that exists.

check: enumerate every `§`-style or named-section reference in the three
shipped files and `runtime-note.md`; resolve each against the target file's
headings and file list; report the unresolved ones with `file:line`.

source: the four files; `skills/swarm-engineering/**` for the file references.

### R-B1 — The drift guard runs and is reproducible
The cross-repo checker that guards the canonical/bundle divergence is runnable
and its result is recorded.

check: run
`Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass -Force; & 'D:\project\.agents\tools\check-policy-sync.ps1' -Mode Check`
and quote its actual output and exit code.

source: `docs/host-adaptation.md:79-97`.

### R-B2 — The adaptation record is faithful
`docs/host-adaptation.md` and `docs/host-adaptation.json` describe the adapted
passages exactly: every adapted section is listed, every listed section still
differs, every entry carries a reason, both hashes are current, and every
section nobody adapted is byte-identical to the canonical.

check: recompute the per-section hashes independently of the checker and
compare them with the record; report every missing, stale, unreasoned or
phantom entry with `file:line`.

source: `docs/host-adaptation.{md,json}`, the three shipped files, the
canonical files under `D:\project\lazible-jcode\config`.

### R-B3 — The guard's own reach
The guard's location, what it can and cannot see, and what a fresh clone of the
bundle can run.

check: state where the checker lives, whether it is inside either repository,
what it reads that the bundle does not ship, and what happens to the guarantee
if that path is missing; report with `file:line` for every claim the documents
make about it.

source: `docs/host-adaptation.md`, `runtime-note.md`, `index.js`,
`D:\project\.agents\tools\check-policy-sync.ps1`.

### R-C1 — The craft inventory is stated once, correctly
Every document that names the craft files, the craft skills or their count
names the same set.

check: collect every claim about the craft inventory (file names, skill names,
counts) across `runtime-note.md`, `README.md`, `index.js`, the nine craft files
and `test/method.test.mjs`; compare each against the actual tree; report each
mismatch with `file:line` for both sides.

source: `skills/swarm-engineering/**`, `runtime-note.md`, `README.md`,
`index.js`, `test/method.test.mjs`.

### R-C2 — Section-count claims are true
No document claims a count of sections or pieces that the target file does not
have.

check: every count claim ("twelve pieces", "nineteen sections", "three
checks", "four roles", "nine craft files", "five languages") resolves to the
actual heading count of the file it names; report each false claim with
`file:line` for both sides.

source: `skills/swarm-engineering/shared.md`, the role files, the language
files, `runtime-note.md`, `README.md`.

### R-C3 — Craft cross-references resolve
Every reference from a craft file or the note to another file, section or skill
exists.

check: enumerate the file/section/skill references in the nine craft files and
`runtime-note.md`; resolve each; report the unresolved with `file:line`.

source: `skills/swarm-engineering/**`, `runtime-note.md`.

### R-C4 — The item-6 fixes landed
The known craft-inventory and cross-reference defects are fixed and the fix
holds.

check: confirm each of: `skills/swarm-engineering/tester.md` points at
`reviewer.md` §4 for the review smells and not at `shared.md`;
`skills/swarm-engineering/developer.md` does not claim a language file carries
"the same twelve pieces"; `README.md` says nine craft files where it means the
craft files; `test/method-report.md` carries a banner instead of a rewritten
record; `runtime-note.md` names all nine craft files and does not tell a Go
lane to read the Python pieces; report each with `file:line`.

source: the five files named above.

### R-D1 — The composed views carry what the policy promises
`index.js` composes the Coordinator, Worker and Skill views the policy
describes.

check: read the view builders; for each of the three views report the exact
source ranges it assembles, and compare with what the policy says that view
receives; report every mismatch with `file:line` for both sides.

source: `index.js`, `prompt-overlay.md`, `swarm-prompt.md`,
`skills/swarm-engineering/swarm-engineering.md`.

### R-D2 — The tests assert what the bundle claims, and can fail
Each suite guards a real claim, and a suite that cannot fail is a finding.

check: for every bundle-level claim the test files are meant to guard, name
the asserting test or report the gap; for every assertion, judge whether it can
fail (a check that passes whatever happens is theatre); report both with
`file:line`.

source: `test/*.mjs`, `test/run.mjs`, `README.md`, `docs/host-adaptation.md`.

### R-D3 — Current documents state the current truth
No *current* document asserts a fact about the bundle that the tree contradicts.

check: for `README.md`, `docs/host-adaptation.md` and `docs/validation/README.md`,
extract every claim about file inventories, counts, test results and tool
locations; verify each against the tree and against a run of the suite; report
each false claim with `file:line` for both sides.

source: `README.md`, `docs/**`, `test/run.mjs`.

### R-D4 — The cold-boot fix is sound and covered
The registration defect fixed in this working tree stays fixed and stays
covered.

check: read the registration path in `index.js`; confirm the three primitives
register when the tool registry arrives late or cold, and that exactly the
scenarios that discriminate are asserted in `test/gating.test.mjs`; report any
uncovered branch with `file:line`.

source: `index.js`, `test/gating.test.mjs`, `test/lib/cordis-model.mjs`,
`test/lib/host-cordis.mjs`.

### R-E1 — Encoding integrity
No shipped file carries mojibake.

check: byte-level check of every tracked and new text file in the bundle for
invalid UTF-8, the U+FFFD replacement character, and CJK characters in a
repository whose documents are English; report each occurrence with
`file:line` and the byte sequence.

source: the bundle tree; the confirmed occurrence in `docs/host-adaptation.md`
line 1 (bytes `e9 88 a5 3f` where an em dash belongs).
