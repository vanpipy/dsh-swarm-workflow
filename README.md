# dsh-swarm-workflow

A DeepSeek Harness plugin for small engineering swarms with explicit roles: a
Coordinator plans and accepts work, while a Developer, Tester, or Reviewer is
dispatched through a fixed specialist tool when independent work is useful.
Swarm role prompts, and the roles they grant, load only in sessions that opt into
a Swarm preset. The `swarm_*` primitives register globally in every session, and
the plugin's skills synchronise on every prompt render.

## Specialist recovery and Tester evidence

Recovery is off by default. To persist the budget for the current Windows
user, run this in PowerShell (no administrator privileges needed):

```powershell
$budget = '{"developer":3,"reviewer":2,"tester":2,"perTask":1,"total":2}'
[Environment]::SetEnvironmentVariable('SWARM_DISPATCH_BUDGET', $budget, 'User')
[Environment]::GetEnvironmentVariable('SWARM_DISPATCH_BUDGET', 'User')
```

The last command verifies the saved value. Fully quit Desktop (including the
tray) and reopen it from the Start menu. In a new Desktop session, check
`$env:SWARM_DISPATCH_BUDGET` in PowerShell. For a one-off launch instead,
set `$env:SWARM_DISPATCH_BUDGET = $budget` and start Desktop from that shell.

The first three numbers limit normal activations per live Coordinator. The last
two cap additional attempts per task and across that Coordinator. Reservations
are spent before activation, including a failed start. Missing configuration
leaves ordinary dispatch unchanged. A stricter user limit still applies.

For a terminal transport failure, use `swarm_child` with `action: "inspect"`
and the attempt session ID as `target`. This checks the original binding without
reserving budget. Check `swarm_review` show for bound evidence and receipts.
Only if `replayAllowed` and authorized, call the same fixed tool with a new name,
the original checkout, SHA and review binding, and `recover_from` set to the
last attempt's session ID. The original task ID and brief survive; the Host
ignores replacement prompt text. This is **not** automatic retry. Only an
observed eligible error and an inactive child with no potentially mutating
calls can be replayed. Even a shell call requires reconciliation instead.
Inspect dirty files, existing commits, queue evidence and delivery receipts
before deciding what remains. Never reset a worktree or duplicate delivery.
The ledger is in memory: after restart reconcile manually, not by replay.

Bound Testers must run the required baseline and tests, assert results, then
emit one compact JSON line per passing check from pwsh or bash, for example
`{"checkId":"TA","expected":21,"actual":21}`. Use measured values, not a
literal success message. Copy the entire line into `evidence` for `met`.
For multiple cases aggregate the values in arrays. Keep each line within
4096 characters and omit sensitive data. Evidence is compared as JSON values,
so key order and whitespace may differ. A failed shell result invalidates only
earlier proofs for check IDs it names as JSON output; unrelated proofs survive,
and diagnostic text on stderr alone is not failure. Record failures as
`not-met`, unknowns as `not-demonstrated`. Disclose oracle corrections and
rerun corrected checks. The Host checks output equality and records the call
sequence and argument digest. It cannot establish that a chosen oracle or
test is appropriate.

## Installation

Use one installation method per DSH profile. Install from GitHub for regular
use, or link a local checkout if you plan to edit or debug the plugin.

### Install from GitHub

In DSH Desktop or Web, open **Plugins → Add Plugin**, paste this Git URL, and
choose **Enable Now** after installation:

```text
git+https://github.com/vanpipy/dsh-swarm-workflow.git#dfbabbc097302852d902f0f7182ecf2d3be76a3d
```

The URL pins a specific source revision. DSH's package installer fetches the
plugin and its declared dependencies; no local clone or `npm ci` is needed.

### Install from a local checkout

```sh
git clone https://github.com/vanpipy/dsh-swarm-workflow.git
cd dsh-swarm-workflow
npm ci
```

In **Plugins → Add Plugin**, enter the absolute path to the cloned directory,
then choose **Enable Now**. DSH links to the checkout rather than installing
its dependencies into that directory. Run `npm ci` there before linking, or
again when the lockfile changes. If an existing local link reports
`role-policy: never started` because dependencies are missing, run `npm ci`
in the linked directory and reload the bundle.

### Verify and start a Swarm session

1. Open **Settings → Agent Preset** and confirm that Swarm Coordinator,
   Developer, Reviewer, and Tester are listed without **Failed to load**.
   An enabled bundle in **Plugins** does not by itself prove its presets loaded.
2. Open a new session and select **Swarm Coordinator** before sending the first
   message. Installing the plugin does not change the default preset or convert
   existing sessions.
3. For an end-to-end check, ask the Coordinator to delegate a small read-only
   review. Confirm that Agent Teams is enabled and that the specialist dispatch
   creates a child session using **Swarm Reviewer**.

## Prompt and skill model

The bundle no longer injects a monolithic role-method document. It separates
the common policy, the two audiences, and each role's method:

| File | Audience | Purpose |
| --- | --- | --- |
| `prompt-overlay.md` | every Swarm agent | shared engineering policy: ownership, bounded investigation, proportional changes, findings, verification, and reporting |
| `swarm-prompt.md` | Coordinator | role selection, fixed-specialist dispatch, brief contents, integration, and acceptance |
| `worker-prompt.md` | delegated agents | read the brief, respect scope and budget, validate the deliverable, and report evidence and gaps |
| `skills/roles/coordinator.md` | `swarm-coordinator` skill | Coordinator operating method |
| `skills/roles/developer.md` | `swarm-developer` skill | implementation and self-validation method |
| `skills/roles/tester.md` | `swarm-tester` skill | requirement-derived execution evidence |
| `skills/roles/reviewer.md` | `swarm-reviewer` skill | read-only static review and severity findings |

The Coordinator receives the shared policy and Coordinator method. A worker
receives the shared policy and specialist handoff, never the Coordinator
method. Skill selection is owned by the live role declaration (`role-registry.js`),
not inferred from which tools happen to be available.

The nine craft references remain on demand under `skills/swarm-engineering/`:
shared, developer, tester, reviewer, and Python, Java, Go, TypeScript, and Rust
language guidance. They are registered as `swarm-craft-*` skills. The removed
`swarm-engineering` mega-skill is neither registered nor advertised. Runtime
craft injection remains available through `craft/`.

Four plugin-owned workflow skills are available to any Swarm role and stay
outside its fixed prompt:

| Skill | Purpose |
| --- | --- |
| `swarm-author-skill` | Create or revise a self-contained skill in the right project or plugin owner, then validate its cold discovery and use |
| `swarm-create-verification-skill` | Create and prove a project-local `verify-<app>` skill that drives the real application, retains evidence, and cleans up |
| `swarm-correct` | Turn recurring repository mistakes into structural, type, lint, or behavior constraints; use instructions or a skill only for unenforceable judgment calls |
| `swarm-eval` | Evaluate guidance with fixed tasks, isolated workspace copies, recorded host traces, explicitly authorized models, and anonymous evidence-only judgment; a single score is not an efficacy verdict |

They are instructive skills, not automatic publishers: loading one does not
modify a project or grant additional tools. Their instructions do not depend on
another plugin's skills. All seventeen role, workflow, and craft skill files are
registered with the host's skill registry. Each skill's body and description
come from its own file, and the registration is refreshed when any covered file
changes.

### Finding and capturing skills

A lane that does not know which skills exist cannot use them. The `swarm_skills`
tool answers that in one read: it lists the plugin's own skills and the project's
own skill roots, `<root>/.dsh/skills` and `<root>/.agents/skills`, one level below
each root, as a bundle `<name>/SKILL.md` or a flat `<name>.md`. The root is the one
the caller names; without one it is the nearest ancestor of the session working
directory that holds `.git`, or the session working directory when there is none.

The tool reports the host's own precedence: a project skill outranks the plugin's
skill of the same name, `.dsh/skills` outranks `.agents/skills`, and the loser
carries `shadowedBy` with the winner's path. The plugin registers its own skills
with the invocation policy their own frontmatter carries, so a plugin skill with
`disable-model-invocation: true` is registered and marked `modelVisible: false`.
A plugin skill the host refused is marked `registered: false` and is reported
under `dropped` with the reason the host gave, and so is a skill whose frontmatter
the host would reject.

Frontmatter is read by a deliberately small YAML reader for single-line scalars:
a quoted value carries no quotes, the escapes YAML defines in a double-quoted value
are decoded, a doubled apostrophe is one apostrophe, a quoted key is the property
it spells, and a plain value ends at a comment. A frontmatter the host cannot read
drops the whole skill with the reason, instead of reporting a value the host would
never load. That includes an unterminated quote, an escape YAML does not know,
text after a closing quote, a colon without separation or followed by whitespace
inside a plain value, a plain value that starts with a reserved or misplaced
indicator such as `@`, a backtick, `- ` or `? `, and a duplicate key.

Reading a subset means refusing some valid YAML. The host loads block scalars
(`description: >-` or `|`), multi-line quoted or plain values, anchors, aliases and
flow collections; this reader reports each of those as `dropped` with the reason
rather than returning part of the value. A value continued on a later line is
refused even when blank lines or comments sit between the lines, as is any other
line that is not a supported single-line mapping entry, such as a top-level list or
a nested mapping. These refusals are deliberately stricter than the host, not host
errors.

The reader is also deliberately stricter than the host on one invocation spelling:
a near-canonical key such as `modelinvocable` or `disable_model_invocation` is
refused although the host would ignore it. It is not stricter on booleans: a padded
value such as `" true "` is refused because the host refuses it too. One respect in
which the reader is looser: it does not apply YAML's type coercion. A plain
`name: 123` (or `true`, `false` or `null`) is reported as the text written, while
the host's typed reader drops the skill because its `name` or `description` is then
not a string.

The tool writes nothing and returns no skill body:
the `skill` tool loads one by its exact name. The filesystem is read at call time,
so a new, renamed or deleted skill appears in the next call without a restart. The
view covers the plugin's own skills and the project roots only; the host's user
skill roots and its bundled skill directory are outside it.

Discovery is one rule with one home, in `worker-prompt.md`. Every lane reports the
skill candidate it found: the name, the practice it would carry, and where it would
live, or `none`. The Coordinator closes the loop: it decides which candidates earn a
skill, who owns them (a project skill at `<project>/.agents/skills/<name>/SKILL.md`,
or a plugin-owned skill under the plugin's `skills/` with the `swarm-` prefix),
authors them through `swarm-author-skill`, and publishes or rejects each one with a
reason. A candidate is evidence, not acceptance.

## Role presets and tool policy

Select **Swarm Coordinator** (`swarm-coordinator`) for a new Desktop or Web
session to opt into fixed role dispatch. Other sessions keep their own prompts
and tools.

| Coordinator tool | Child preset | Responsibility |
| --- | --- | --- |
| `swarm_delegate_developer` | `swarm-developer` | Implement within assigned files and report the candidate revision and checks |
| `swarm_delegate_tester` | `swarm-tester` | Independently verify the named revision and add tests only in assigned scope |
| `swarm_delegate_reviewer` | `swarm-reviewer` | Read-only static review with severity, source locations, and unverified criteria |

`role-policy.js` enforces the declared role at tool scope. The Coordinator may
call every bundle primitive. The Reviewer may read and search (`read`, `grep`,
`glob`), load guidance (`skill`), list skills (`swarm_skills`), read the graph
(`swarm_graph`), read the board (`swarm_task`), read the queue (`swarm_review`),
and submit bound evidence (`swarm_review_record`), whose one write is a single item file under
`.agents/reviews/`. Its board writes (`claim`, `complete`, `release`,
`set_dependencies`) are refused, and write tools are also disabled in its
preset. The Developer may only use `swarm_skills` among bundle primitives. The
Tester can also submit its own structured claims with `swarm_review_attest` when bound;
it cannot read the queue or change a review or its state. Nested worker Agents under those
two presets are also denied the fixed specialist dispatch tools. Role ownership
is released with the Agent or its scope.

A fresh Swarm Coordinator session automatically enables and persists Agent
Teams during `agent/created`, before its first model step; it therefore receives
the board tools and policy in that first step. Resumed sessions keep their
existing Team selection, including an explicit off choice; a new forked root
starts with a fresh selection and auto-enables in the same way. The
`enable_agent_teams` tool remains available to the root for resumed sessions. A
missing Teams service, a failed persisted selection, or a selection the host
does not apply rejects Coordinator creation with the cause instead of exposing a
board that was not enabled.

### Scoped native tool declarations

For local Swarm Coordinators, Developers and Testers the `swarm-tool-contract`
entry projects the Host's available `pwsh`, `bash`, `write`, `edit`, `apply_patch`
and `cua_run_code` declarations before model-step capture. Full-access sessions
and known modes with an explicit `never` approval override omit redundant
`sandbox_permissions` and `justification` fields. With approval available,
workspace-write advertises only the higher target and read-only keeps both.
Unknown modes, remote targets, PTC roots, Standard and Reviewer keep their
native view. This does not grant permission, rewrite submitted arguments or
replace the Host's native validator, executor or approval service. Disable
`swarm-tool-contract` in the profile patch and restart to restore native declarations.

## Host-backed primitives

| Surface | Purpose | Backing service |
| --- | --- | --- |
| `swarm_worktree` | create or enter a lane worktree; the Coordinator preset may call it, and Developer, Tester and Reviewer presets are refused | `worktrees` |
| `swarm_task` | read and update the shared board: the Coordinator owns the writes and closes every row it opened; the Reviewer reads and reports an explicitly assigned Board ID only, never a Timeline ID | `agentTeams` |
| `swarm_child` | list, steer, or stop delegated children; the Coordinator preset controls lanes, and Developer, Tester and Reviewer presets are refused | `subagents` |
| `swarm_graph` | answer coverage, conflicts, critical path, frontier, and expansion questions from `.agents/` artefacts | tool registry; board is optional |
| `swarm_review` | read-only queue queries: scan, list and show | tool registry |
| `swarm_review_open`, `swarm_review_accept`, `swarm_review_integrate` | Coordinator-only setup, acceptance and exact integration | coordinator preset |
| `swarm_review_inspect` | bound Reviewer and Tester: `status` (checkout, clean flag, criteria), `files` and `diff` (select `componentId`); follow `nextOffset` until null | specialist assignment, read-only |
| `swarm_review_record`, `swarm_review_attest` | bound Reviewer and Tester evidence respectively | specialist assignment |
| `swarm_skills` | list the skills a session can load: the plugin's own and the project's | tool registry |
| `/swarm` | print the live capability block and available role/craft skill paths | command registry |

Specialist dispatch requires `workspace`, the absolute root of a local Git checkout
in the Coordinator's repository. Reviewer and Tester also require `sha`, the full
checked-out commit SHA, and a clean checkout. The Host starts the child in that
workspace. Pass `review_id` to bind the specialist to an item already opened by
the Coordinator at that SHA. Its queue is in the Coordinator workspace at dispatch,
not the candidate worktree; the child can only submit evidence for that bound item.
An unbound specialist reports to the Coordinator without a queue write.

For queue-based acceptance, use the Coordinator's `swarm_review_open` tool with
a new item ID, `subject: {revision:1,components:[{id,repo,base,head,scope}]}` and criteria. Use the absolute Coordinator root for repo, full commit IDs, and relative files or directory prefixes ending in `/` for scope. It creates the policy at
`.agents/requirements/<id>.acceptance.json` and opens the queue item. Give every
required criterion an observable description and its evidence roles:

```json
{
  "schema": "swarm.acceptance/3",
  "criteria": [
    {"id": "R2", "description": "Invalid input is covered and the suite passes",
     "roles": ["reviewer", "tester"], "checks": [
       {"id": "R2.assertions", "role": "reviewer", "components": ["app"], "description": "Inspect assertions for exact errors and unchanged inputs"},
       {"id": "R2.run", "role": "tester", "components": ["app"], "description": "Run the suite and report command and exit status"},
       {"id": "R2.boundary", "role": "tester", "components": ["app"], "description": "Probe invalid input independently on frozen state"}
     ]}
  ]
}
```

Pass only the `criteria` array alongside the review ID and subject. Each check names its component IDs; joint checks name all inputs. Every required role and component must be covered. Check IDs are globally unique and distinct from requirement IDs. Legacy records remain untouched and are reported as unsupported by the queue. Each component names its own absolute local Git repository. Prepare a clean registered worktree for each head; the Host resolves every component by its exact SHA and repository. Pass one component worktree with its HEAD as the Reviewer or Tester workspace. Developers may work directly in another component repository.

Dispatch binds the full policy digest but assigns only the role's checks. Submit
claims by check ID, not parent ID. A retry updates only submitted checks. Reviewer findings describe the whole package.
In v2 `swarm_review show` distinguishes `evidence-pending` (obtain missing proof)
from `changes-requested` (demonstrated failure or unresolved material finding).
`ready-for-acceptance` still requires explicit Coordinator approval. Only the
latter can proceed; missing, stale and out-of-scope claims never count as passes.
Reviewer writes claims and findings with `swarm_review_record`; Tester submits
claims independently with `swarm_review_attest` and cannot change review state. Every required
role must record a `met` claim with nonblank evidence for each assigned criterion
on the bound inputs. Pass id and the returned digest to swarm_review_accept and
swarm_review_integrate. A single component in the Coordinator repository fast-forwards
exactly. Every other package — including all multi-repository packages — produces a
manifest-only receipt under .agents/integrations/ without changing Git HEAD. Never treat
it as a merge. For a fix use swarm_review_open
with the same ID, previousDigest, revision +1 and identical policy. The Host
archives the old revision, clears approval and retains only passing evidence for
unchanged check inputs. New policy requires a new ID.

For same-repository integration, set `compose: true` on `swarm_review_open`
on every revision. Supply only distinct changed source heads based on the current
branch HEAD. Keep their clean worktrees. Include `combined` in at least one
Reviewer and one Tester check (for example, both reference `['a','b','combined']`).
The Host folds sources in ID order using `git merge-tree --write-tree` and
`git commit-tree`. A conflict stops publication. Dispatch both roles on the
returned detached workspace and SHA; test the actual combined behavior there.
The digest binds the target branch and combined commit. Integration fast-forwards
only that branch from the original base to that exact commit. Worktrees remain
registered for inspection; remove them with `git worktree remove` when no longer needed.

Primitives wait for their services and register when a provider becomes
available. A missing service removes only its own primitive. The capability
block appended to prompts is generated from the live registry, including an
explicit "Absent in this session" list.

The language server is not a primitive of this plugin: the host ships its own
`lsp` tool, and that tool is the model-facing navigation surface. What this
plugin contributes is the compiler-backed provider it registers on the host's
LSP seam, which answers for Python, for Java, for Go and for TypeScript and
JavaScript from the compiler of each language.

## Development

Run the bundle's isolated suites with:

```sh
npm test
```

The prompt suites check policy composition, role separation, live skill
registration, skill metadata, and absence of the removed legacy skill.
`test/gating.test.mjs` also exercises the live host runtime when installed.
`test/workflow-skills.test.mjs` runs all three workflow instructions through an
installed DSH: real discovery and `skill` loading, file-tool authoring of a
project skill, a second cold process, and a real CLI verification run with
retained evidence. A third process loads `swarm-correct`, turns a repeated bare
task-ID mistake into a lint check, replays the recorded failure, fixes the data,
and updates the loaded rule table without creating a skill. Its deterministic
model tests those paths, not model quality; the suite reports a skipped arm
when no installed desktop runtime is configured.
`test/eval-runner.test.mjs` checks the evaluator's input validation, opaque
packet boundary, and strict score parser without a model. When the installed
runtime and `swarm-lab` are configured, it also runs two isolated real DSH
candidate sessions against a fixed task and asks a separate scripted judge to
score their recorded traces. That is a mechanics positive control: it proves
the harness can isolate, record, anonymize, and reject unsupported claims; it
does not measure live-model skill effectiveness. The runner lives in
`tools/eval/runner.mjs` and is documented by the on-demand `swarm-eval` skill.
`test/module-coverage.test.mjs` records shipped-module spans in
`test/fixtures/health-baseline.json`.

Agent records live under `.agents/` in this repository and in workspaces the
plugin runs in. It is the only record root: the task graph and review store do
not read the former directory. Requirements, reports, decisions,
designs, reviews, and the derived graph keep their subdirectory names under
the new root; `.agents/skills/` is reserved for project-local skills. See
[`.agents/README.md`](.agents/README.md).

The on-demand role-prompt round is recorded in
`.agents/reports/2026-12-17-specialization.md` and its follow-up design notes.
