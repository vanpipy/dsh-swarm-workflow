# Requirement set: plugin-orientation

Work item: orient a reader (the human owner) to the `dsh-swarm-workflow` bundle.
Workspace: `D:\project\dsh-plugins\dsh-swarm-workflow`

Scope: read-only orientation. No behaviour change, no code edit, no commit.

---

## R1 — What the plugin is and how it loads

Requirement: state what the bundle contributes to a DSH session and the exact
mechanism each contribution is loaded by (bundle manifest, cordis patch row,
client injection, prompt injection point).
check: every claim cites a file and a line (`package.json`, `cordis.patch.yml`,
`index.js`, `client.js`).
source: `package.json:22-29`, `cordis.patch.yml:1-3`, `index.js`, `client.js`

## R2 — How a prompt is composed

Requirement: explain the three prompt views the plugin assembles
(Coordinator / Worker / Skill), what text feeds each, and how host-specific
facts and missing surfaces are handled.
check: cite the composition functions in `index.js` and the section list of the
shipped policy files.
source: `index.js`, `prompt-overlay.md`, `swarm-prompt.md`, `runtime-note.md`

## R3 — The shipped text inventory and the ownership boundary

Requirement: inventory the shipped text (policy, briefing, skill) and separate
the user's canonical text from the plugin's own prose (host note, craft files),
and explain what `docs/host-adaptation.md` records.
check: cite the adaptation record's own sections and its count of adapted
passages.
source: `docs/host-adaptation.md`, `docs/host-adaptation.json`, `README.md:19-33`

## R4 — The skill catalog the plugin registers

Requirement: name every skill the bundle registers with the host, the file each
one comes from, and how a lane loads it.
check: cite the registration code and the frontmatter of each registered file.
source: `index.js`, `skills/swarm-engineering/**/*.md`

## R5 — The three primitives and their host dependencies

Requirement: describe `swarm_task`, `swarm_child`, `swarm_worktree`: what each
does, which host service backs it, and how a missing service changes the
session.
check: cite each tool definition and the gating/service-wait code.
source: `index.js`

## R6 — `/swarm` and the live capability block

Requirement: describe the `/swarm` command and how the live capability block is
generated and where it lands in the composed prompt.
check: cite the command registration and the capability-block generator.
source: `index.js`, `runtime-note.md`

## R7 — The verification story and its limits

Requirement: explain how the bundle is checked (test suites, the drift guard
against the canonical, the three validation test beds) and what those records
explicitly did NOT verify.
check: cite `test/run.mjs`'s suite list, `tools/check-policy*`, and the
acceptance/limit sections of `docs/validation/`.
source: `test/run.mjs`, `tools/check-policy.mjs`, `tools/check-policy-sync.ps1`,
`docs/validation/README.md`

## R8 — Install, develop, uninstall, and the footguns

Requirement: give the install route, the local-development route, the
uninstall/rename route, and the traps the README warns about.
check: cite the README section for each claim.
source: `README.md:242-346`

## R9 — Defects and risks in the current tree

Requirement: identify concrete, reproducible problems in the tree as it stands
today — at minimum the `locale/zh.json` byte encoding, the duplicated
install-warning block in the README, the untracked `.agents/` directory against
a `.gitignore` that lists only `node_modules/`, and any drift between the
README's claims and the files on disk.
check: every finding names the file, the line, and the command or observation
that reproduces it.
source: working tree at `D:\project\dsh-plugins\dsh-swarm-workflow`
