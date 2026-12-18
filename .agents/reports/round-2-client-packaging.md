# Round 2 — Client & packaging: the installed tree against what the package declares

**Lane:** client-lane · **Requirement:** P-02 · **Board task:** task-36 · **Round:** 2 of the plugin-parts campaign
**Subject under test (read-only):** `C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow`
**Oracle:** `%TEMP%\dsh-campaign-r2-client\check-packaging.mjs` (37 checks, exit 0 = all passed)
**Scratch only:** `%TEMP%\dsh-campaign-r2-client\` (copies `clean\`, `fault-a\`, `fault-b\`, `fake-profile\`)

---

## 1. Verdict

**P-02: met.** The installed package exposes exactly the plugin the host expects, its shipped file set matches the manifest's `files` allowlist in both directions, and every README claim about what ships is true of the installed tree. **0 Blocking · 0 Material · 2 Non-blocking** findings. Three failure proofs show the oracle can fail; the shipped copy is green (`CHECKS 37 PASSED 37 FAILED 0`, exit 0).

| # | Acceptance criterion | Verdict | Evidence |
|---|---|---|---|
| AC-1 | The client module registers the composer-dock slot under the right id and order | **met** | `client.js:4` module id `dsh-swarm-workflow` = package name; `client.js:24` injects `conversation.composer.dock`; `client.js:25` registers `{name:'conversation.composer.dock', id:'swarm-workflow', order:5}`. The host's own dock entries are `activity` (order 0) and `usage` (order 1) (`host-chat/lib/client.js:13350-13359`), the slot is declared `{kind:"list",scope:"session"}` (`host-conv/lib/client.js:20130`), and the host's own decoration template uses order 5 (`host-skill/templates/decoration/client.js:19`). Check ids H1a/H3a–H3d. |
| AC-2 | The manifest declares the plugin name and its injection surfaces | **met** | `package.json:22-26` `dsh.bundle.patch: "./cordis.patch.yml"`, `dsh.client: {platform:"web", immediately:true, inject:["@deepseek-ai/dsh-client-ui-conversation"]}` — identical to the host's own template (`host-skill/templates/decoration/package.json:12-20`). The injected surface exists in the packed host container (`dsh/node_modules/@deepseek-ai/dsh-client-ui-conversation/`). Check ids H1a/H1b/H2a–H2d/H4a/H4b/H8. |
| AC-3 | The cordis patch is well-formed | **met** | `cordis.patch.yml:1-3` parses as `list[ {insert: [rows]} ]` with exactly one row `{id: swarm-workflow, name: 'dsh-swarm-workflow'}` — the host's row shape (`host-skill/references/host-plugin.md:24-26`). The row name equals the package name (host contract: "the patch inserts one row named after the package", `host-skill/references/ui-plugin.md:5`). Check id H2b. |
| AC-4 | The two locale files agree | **met** | `locale/en.json` and `locale/zh.json` carry the identical key set `meta.description, meta.title` (2 leaves each), both non-empty; the host reads exactly these two fields (`host-skill/references/host-plugin.md:31-35`). Check ids H5a/H5b. |
| AC-5 | The shipped file set matches the manifest's `files` allowlist **exactly** (nothing needed missing, nothing undeclared present) | **met** | The tree holds **165 files**; the allowlist has 12 entries and every one matches ≥1 file (**allowed-but-absent = 0**); **present-but-not-allowed = 0** (after npm's always-included exemption for `package.json`/`README*`/`LICENSE*`/`LICENCE*`/`NOTICE*`, none of which are outside the allowlist anyway); the 28 runtime-needed paths (exports targets, npm script targets, `dsh.bundle.patch`, `index.js` `SKILL_FILE` + the nine craft files, and the README's own "## Files" inventory) are all present **and** all allowlist-covered. Check ids F1a–F1d. |
| AC-6 | Every README claim about what ships is true of the installed tree | **met** | The "## Files" inventory (19 paths) all exist and are allowlist-covered; the File/Owner table (13 paths) all exist; the `skills/` tree (13 paths) all exist; the three test beds named (swarm-lab, craft-lab, mixed-lab) match the validation record's own three `## <lab>` headings; the seven named suite files exist; "8 suites" matches the runner (7 suite files + the policy self-check step); the two guard files exist; `npm run check:policy` → `node tools/check-policy.mjs` exists; the nine `swarm-craft-*` names the README lists are exactly the names the host half derives from its craft files; `swarm_worktree`/`swarm_task`/`swarm_child` are declared by the host half; the `/swarm` command is registered (`name: 'swarm'`); and no sentence denies shipping a path the package ships. Check ids R1a–R7. |
| AC-7 | The host registry is established from the packed host and/or the host's own plugin docs | **met** | See "How the host contract was established" below. |
| AC-8 | Fault class (a): a runtime-needed path left out of the allowlist is caught by the file-set comparison | **met** | Proof A below — 3 checks fire, exit 1. |
| AC-9 | Fault class (b): a README sentence contradicting the shipped package is caught by the claim check | **met** | Proof B below — R7 fires, exit 1. |
| AC-10 | The shipped copy is green | **met** | `CHECKS 37 PASSED 37 FAILED 0`, exit 0; and the bundle's own suite in a copy of the installed tree: `ALL SUITES PASSED (8 suites, 667 checks)`, exit 0. |

### How the host contract was established

The host's expectations were read out of **the host's own files inside the packed container** `D:\software\dsh\resources\app.asar` (182,766,714 B; 18,234 files), extracted with the bundle's own reader (`test/lib/asar.mjs` — `readAsarHeader`/`findPackageRoots`/`extractAsarTree`):

- `dsh/node_modules/@deepseek-ai/dsh-agent-preset/skills/cordis-plugin-development/references/ui-plugin.md` — "The browser artifact registers a lazy factory whose id equals the package name" (:9); the `dsh.client` section and the `./client` export beside the bundle patch (:3); "the patch inserts one row named after the package" (:5).
- `dsh/node_modules/@deepseek-ai/dsh-agent-preset/skills/cordis-plugin-development/references/host-plugin.md` — patch row shape (:24-26), "Give the package and rows unique names" (:3), "Plugin Manager and Settings read `meta.title` and `meta.description` from exported locale JSON and an icon from exported resources" (:31-35), "Keep the patch, locales, icon, and every runtime file in `files` … For a packed or published bundle, verify the actual packed file list. Local directory installation links the checkout instead, so check the files directly; `files` does not filter a linked directory." (:31-35), icon size limit 256 KiB (:51).
- `dsh/node_modules/@deepseek-ai/dsh-agent-preset/skills/cordis-plugin-development/templates/decoration/*` — the host's canonical plugin skeleton: `client.js` (order 5), `cordis.patch.yml` (`- insert: / - id: my-decoration / name: '@local/my-decoration'`), `package.json` (`files` allowlist + `dsh.bundle.patch` + `dsh.client`), `locale/en.json`, `icon.svg`.
- `dsh/node_modules/@deepseek-ai/dsh-client-ui-conversation/lib/client.js` — the slot declaration `"conversation.composer.dock": { kind: "list", scope: "session" }` (:20130) and its render call (:19362).
- `dsh/node_modules/@deepseek-ai/dsh-client-ui-chat/lib/client.js` — the host's own dock registrations: `activity` (order 0) and `usage` (order 1) (:13350-13359); `dsh-client-ui-chat/README.md` — "the dock arranges rows by `order`".

The bundle's own `test/lib/host-cordis.mjs` names the same container (`asarCandidates()` → `D:/software/dsh/resources/app.asar`), and the suite run in section 3 confirms it: `host runtime: node_modules\@deepseek-ai\cordis\lib\index.js (the host's own copy, extracted from its container…)`.

---

## 2. Commands

Every command below was run as written; `exit code` is the value each one produced.

```powershell
# C1 — the subject under test, file inventory
Get-ChildItem -Recurse -File -Force 'C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow'
# → 165 files;  exit code 0

# C2 — build the %TEMP% copies used for the failure proofs (clean / fault-a / fault-b)
$node='C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe'
& $node "$env:TEMP\dsh-campaign-r2-client\inject-faults.mjs"
# → fault-a: files allowlist [...] -> [... ,"docs/"]   (the "tools/" entry removed)
# → fault-b: README.md + "The validation record under `docs/validation/` is not shipped with the package."
# exit code 0

# C3 — the oracle on the shipped installed tree
& $node "$env:TEMP\dsh-campaign-r2-client\check-packaging.mjs" `
  'C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow'
# → CHECKS 37  PASSED 37  FAILED 0 ; exit code 0

# C4 — the oracle on fault copy A (allowlist omission)
& $node "$env:TEMP\dsh-campaign-r2-client\check-packaging.mjs" "$env:TEMP\dsh-campaign-r2-client\fault-a"
# → exit code 1  (F1b, F1c, R1b)

# C5 — the oracle on fault copy B (README contradicts the package)
& $node "$env:TEMP\dsh-campaign-r2-client\check-packaging.mjs" "$env:TEMP\dsh-campaign-r2-client\fault-b"
# → exit code 1  (R7)

# C6 — extra proof: a second bundle claiming the same profile row id
$fake="$env:TEMP\dsh-campaign-r2-client\fake-profile\node_modules\other-plugin"
New-Item -ItemType Directory -Force -Path $fake | Out-Null
Set-Content -Path "$fake\cordis.patch.yml" -Value "- insert:`n    - id: swarm-workflow`n      name: 'other-plugin'" -NoNewline
$env:DSH_P02_PROFILE_NM = "$env:TEMP\dsh-campaign-r2-client\fake-profile\node_modules"
& $node "$env:TEMP\dsh-campaign-r2-client\check-packaging.mjs" `
  'C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow'
# → exit code 1  (H2c);  Remove-Item Env:\DSH_P02_PROFILE_NM afterwards

# C7 — the bundle's own suite, run in a copy of the installed tree (the subject is read-only)
Push-Location "$env:TEMP\dsh-campaign-r2-client\clean"
& $node "test\run.mjs"
# → "7 test suites, 667 checks executed (the policy self-check is step 8 of 8 …)"
# → "ALL SUITES PASSED (8 suites, 667 checks)" ; exit code 0
# → policy self-check: "RESULT: CLEAN - every comparison the self-check makes agreed" (27 passed / 0 failed / 2 skipped by design)
Pop-Location
```

Commands run earlier in the round, to establish the host registry (all under `%TEMP%\dsh-campaign-r2-client\`, each exit code 0 except where noted):

| Script | What it did |
|---|---|
| `explore-asar.mjs` | read the asar header of `D:\software\dsh\resources\app.asar` and listed all 18,234 packed paths (`asar-paths.txt`) |
| `grep-asar.mjs` | grepped the packed bytes for `composer.dock`, `slots.inject`, `__ModuleLoader__`, `conversation.composer` and printed the containing file and line — this is how the host's dock contract was located (exit code 1 only because `Select-Object -First 120` closed the pipe early; the hits were all printed) |
| `extract-host-docs.mjs` | extracted the host's plugin skill (`host-skill/`), the conversation package (`host-conv/`) and the chat package (`host-chat/`) from the container |

---

## 3. Failure proofs

Each proof is a copy of the installed tree under `%TEMP%`; the subject and the reference tree were never written to.

### Proof A — fault class (a): a runtime-needed path left out of the `files` allowlist

Injected: the manifest's `files` array loses its `"tools/"` entry, so the drift guard (`tools/check-policy.mjs`, `tools/check-policy-sync.ps1`) would be dropped from a packed install while `scripts["check:policy"]` and the README both say it ships.

Command: `node check-packaging.mjs %TEMP%\dsh-campaign-r2-client\fault-a` → **exit code 1**

```
FAIL  F1b  files present in the tree but not covered by the allowlist (they would be dropped by a pack): tools/check-policy-sync.ps1, tools/check-policy.mjs
FAIL  F1c  runtime-needed paths the allowlist does not cover: tools/check-policy.mjs (scripts.check:policy); tools (README "## Files")
FAIL  R1b  the README says these ship but the allowlist does not cover them: tools
CHECKS 37  PASSED 34  FAILED 3
```

The comparison fired in **both directions**: the files that would be dropped are named (F1b), and the runtime path the manifest's own script needs is named (F1c).

### Proof B — fault class (b): a README sentence that contradicts the shipped package

Injected: one sentence appended to `README.md` — "The validation record under `docs/validation/` is not shipped with the package." — while the allowlist ships `docs/` and the tree holds all 130 files under `docs/validation/`.

Command: `node check-packaging.mjs %TEMP%\dsh-campaign-r2-client\fault-b` → **exit code 1**

```
FAIL  R7  the README denies shipping paths the package ships: The validation record under `docs/validation/` is not shipped with the package. -> docs/validation
CHECKS 37  PASSED 36  FAILED 1
```

### Proof C — extra: two bundles claiming the same profile row id

Injected: a second bundle in the scanned profile (`other-plugin/cordis.patch.yml`) inserting a row with `id: swarm-workflow`.

Command (with `DSH_P02_PROFILE_NM` pointing at the fake profile) → **exit code 1**

```
FAIL  H2c  the patch row id "swarm-workflow" collides with other-plugin:swarm-workflow
CHECKS 37  PASSED 36  FAILED 1
```

### Shipped copy — green

```
PASS  H1a  client.js module id "dsh-swarm-workflow" equals the package name
PASS  H1b  patch row name "dsh-swarm-workflow" equals the package name
PASS  H2a  patch row id "swarm-workflow" is present
PASS  H2b  patch shape is well-formed (list[ {insert: [rows]} ])
PASS  H2c  the patch row id "swarm-workflow" does not collide with another installed bundle's row id (1 rows checked)
PASS  H2d  README's row id "swarm-workflow" is the id the patch inserts
PASS  H1c  index.js names the skill source "skills/swarm-engineering/swarm-engineering.md" and it is in the tree
PASS  H3a  client.js injects into the slot "conversation.composer.dock"
PASS  H3b  the registration name "conversation.composer.dock" is the slot it injects into
PASS  H3c  the dock entry id "swarm-workflow" is unique (the host's own ids are activity, usage)
PASS  H3d  the dock entry order 5 places it after the host's own controls (0, 1); the host template uses 5
PASS  H4a  the manifest declares the client surface (platform web, immediately true, inject list)
PASS  H4b  every injected surface exists in the packed host container (@deepseek-ai/dsh-client-ui-conversation)
PASS  H5a  locale/en.json and locale/zh.json carry the same key set (meta.description, meta.title)
PASS  H5b  every locale carries a non-empty meta.title and meta.description
PASS  H6a  icon.svg is present, is SVG and is 404 B (limit 262144 B)
PASS  H6b  the manifest exports the icon (./icon)
PASS  H7  every export target resolves to a file in the tree
PASS  H8  the profile manifest requires "dsh-swarm-workflow" (github:vanpipy/dsh-swarm-workflow) and lists it in dsh.profile.bundles
PASS  F1a  every entry of the files allowlist matches at least one file (12 entries)
PASS  F1b  no file in the tree is outside the allowlist (npm always-included files excluded)
PASS  F1c  every runtime-needed path is covered by the allowlist (28 paths checked)
PASS  F1d  every runtime-needed path exists in the tree
PASS  R1a  every path the README's "## Files" inventory names exists in the tree (19 paths)
PASS  R1b  every path the README says ships is covered by the allowlist
PASS  R2a  every path in the README's File/Owner table exists in the tree (13 paths)
PASS  R2b  every path in the README's skills/ tree exists in the tree (13 paths)
PASS  R3a  every test bed the README names has its record under docs/validation/ (swarm-lab, craft-lab, mixed-lab)
PASS  R3b  the README names the same test beds the validation record names (swarm-lab, craft-lab, mixed-lab)
PASS  R4a  every suite the README names is in test/ (render-prompt.test.mjs, swarm-tools.test.mjs, gating.test.mjs, verbatim.test.mjs, skill-stamp.test.mjs, method.test.mjs, encoding.test.mjs)
PASS  R4b  the README's "8 suites" matches the runner (7 suite files + 1 policy step)
PASS  R5a  the guard the README names is in the tree (tools/check-policy-sync.ps1, tools/check-policy.mjs)
PASS  R5b  the npm script the README names exists ("check:policy" -> node tools/check-policy.mjs)
PASS  R6a  every craft skill the README names is the name the host half derives from its craft file (9 names: swarm-craft-shared, swarm-craft-developer, swarm-craft-tester, swarm-craft-reviewer, swarm-craft-python, swarm-craft-java, swarm-craft-go, swarm-craft-typescript, swarm-craft-rust)
PASS  R6b  every primitive the README's surface table names is declared by the host half (swarm_worktree, swarm_task, swarm_child)
PASS  R6c  the host half registers a command named "swarm" (the README's /swarm surface): name: 'swarm',
PASS  R7  no README sentence denies shipping a path the package ships
CHECKS 37  PASSED 37  FAILED 0
```
`exit code 0`.

---

## 4. Findings

**Blocking: 0 · Material: 0 · Non-blocking: 2 · Out of scope: 0**

### NB-1 (Non-blocking) — the patch row id is not the package name's last segment, unlike the host's template

- **Where:** `C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow\cordis.patch.yml:2-3` — `- id: swarm-workflow` / `name: 'dsh-swarm-workflow'`; the host's own template `host-skill/templates/decoration/cordis.patch.yml:2-3` — `- id: my-decoration` / `name: '@local/my-decoration'`.
- **Command:** `node check-packaging.mjs <installed tree>` (read of the parsed row) and the row-shape comparison above; the H2c check exists and passes (no collision).
- **Observed:** the plugin's row **name** is the package name — which is the host's actual requirement ("the patch inserts one row named after the package", `host-skill/references/ui-plugin.md:5`; "Give the package and rows unique names", `host-skill/references/host-plugin.md:3`) — and the row **id** is unique in the profile and is the id the README tells the user to address (`plugin_manager set_plugin include:swarm-workflow`). Only the template's convention differs: for a scoped name the template uses the last segment (`my-decoration`), and for the unscoped `dsh-swarm-workflow` that segment would be the whole name.
- **Impact:** none observed. No host file states that the row id must equal the name's last segment; the id is unique, stable and documented. **Not a defect; recorded because a reader comparing the plugin to the host's template will see the difference.**
- **Do not fix** unless a host version starts deriving the row id from the name.

### NB-2 (Non-blocking) — 130 of the package's 165 files are the validation record

- **Where:** `package.json:17` — `"files": [ …, "docs/", … ]`; the installed tree's `docs/` holds 130 files (`docs/host-adaptation.{md,json}` plus `docs/validation/` with the three test beds' record, `audit-rounds/` (41 files) and `provenance/`).
- **Command:** `Get-ChildItem -Recurse -File -Force <installed tree>` → 165 files; `node check-packaging.mjs <installed tree>` → `PASS F1b no file in the tree is outside the allowlist`.
- **Observed:** the allowlist ships the whole validation record. The record's own README says the test beds themselves were removed and only their evidence was kept (`docs/validation/README.md:8-9`), and the plugin's README says the same ("it ships with the package, like the rest of docs/", `README.md:333`).
- **Impact:** a packaged install carries 130 documentation files. That is a deliberate, documented choice, and it is *consistent* — the README's claim about it is true. **No mismatch; recorded as a size observation for whoever owns packaging decisions.**

### Things checked and found consistent (no finding)

- The four places the README names as carrying the scope (`README.md:302-313`) all hold the same name: `package.json:2` `"dsh-swarm-workflow"`, `cordis.patch.yml:3` `name: 'dsh-swarm-workflow'`, `client.js:4` `id: 'dsh-swarm-workflow'`, and the skill registration's source (`PASS the swarm-engineering/shared.md registration carries the bundle as its source -> "dsh-swarm-workflow"`, from the suite run in C7).
- `icon.svg` (404 B) and the client glyph carry the same geometry and the same two colours (`#247bbf`, `#5aa9e6`).
- The `exports` map resolves: `.`, `./client`, `./locale/*.json` (2 files), `./icon`, `./prompt-overlay.md`, `./runtime-note.md`, `./swarm-prompt.md`, `./skills/*` (10 files).
- The profile manifest `C:\Users\leroy\.dsh\profiles\desktop\package.json:6` requires `"dsh-swarm-workflow": "github:vanpipy/dsh-swarm-workflow"` and `:9` lists it in `dsh.profile.bundles` — the same spec the README's Install section names.
- The `## Files` inventory, the File/Owner table and the `skills/` tree name **19 / 13 / 13** paths, all present and all allowlist-covered.

### Two of my own checker defects, corrected before the report (recorded for honesty)

The first version of the oracle produced **11 false failures on the shipped tree** — a directory path treated as a file (`locale`, `tools`, `test`, `docs/validation`), the File/Owner table parse stopping at the `| --- |` separator row, npm `exports` glob semantics applied to the `files` allowlist (`./skills/*` was read as non-recursive), the craft-skill names looked up as literals instead of the names `index.js` derives, the row-collision scan counting the subject itself, and the `## Files` block split on two spaces (the `reviewer.md` row has one). All six were parser defects, not defects of the package; the corrected oracle is green on the shipped tree and still fails on both injected faults.

---

## 5. Not covered

Each item below is **UNVERIFIED**, with the reason.

1. **The rendered composer-dock glyph.** No browser control on this host; the host's own guidance applies — "inspect the installed resources and report that rendered display remains unverified; do not claim visual success from installation alone" (`host-skill/references/host-plugin.md:53`). The glyph's *code* was read (`client.js:6-22`) and its geometry compared with `icon.svg`; nothing was rendered.
2. **A packed-install file list (`npm pack --dry-run`).** npm is not installed on this host. The allowlist was evaluated with npm's documented semantics instead (directory entry = the whole subtree; `*` in a `files` entry does not cross `/`; `package.json`/`README*`/`LICENSE*`/`LICENCE*`/`NOTICE*` are always included). The host's own warning — "For a packed or published bundle, verify the actual packed file list" (`host-plugin.md:35`) — therefore applies to this report as well: a real `npm pack` would be the last confirmation and was not run here.
3. **The profile manifest was read, not executed.** `dsh plugin --profile desktop add …` and `plugin_manager set_plugin …` were not run; the manifest's contents were compared with the README's install instructions instead.
4. **The reference tree was not compared file-by-file with the installed copy.** `package.json` was read on both sides and is content-identical apart from line endings; the three policy files were already established as byte-identical (campaign constraint S10). A full hash diff of the 165 files against `D:\project\dsh-plugins\dsh-swarm-workflow` was not run (out of P-02's scope — it compares the *installed* tree with what the package declares).
5. **The canonical repository** (`D:\project\lazible-jcode\config`) was not touched: P-02 is about the installed tree against the manifest and the host, not against the canonical. The bundle's own guard covers the canonical half, and it ran in the C7 copy: `RESULT: CLEAN … canonical: SKIPPED (the record pins canonical f301fe05eecf69b41913efe00b6f3a33b1c2af1b)`.
6. **The README's non-shipping claims** (how the guard works, the adaptation record, the install instructions) were checked for *consistency with the tree*; the drift-guard's own behaviour against the canonical is the subject of another round and was only run in self mode here.
7. **Console mojibake is not a file defect.** `README.md:318-321` and `docs/validation/README.md:11-13` displayed as `鈥?` when read through Windows PowerShell 5.1; that is the console's ANSI codepage, not the bytes. The bundle's own `encoding.test.mjs` scanned all 147 text files and reported "no scanned file carries the replacement character U+FFFD" and "no scanned file carries the em-dash mojibake signature (U+9225, the bytes e9 88 a5)".
8. **The other bundles in the profile** (`billion-context`, `graph-memory`) ship no `cordis.patch.yml`, so the row-collision check had exactly one other row to compare against in the real profile; Proof C supplied a colliding row on purpose to show the check can fail.

---

## 6. Requirement id and task id

- **Requirement:** `P-02` — the installed package exposes exactly the plugin the host expects (client module registers the composer-dock slot under the right id; manifest declares the plugin name and its injection surfaces; cordis patch valid; shipped file set matches the `files` allowlist exactly); fault classes (a) runtime-needed file left out of the allowlist and (b) an extra file shipped that the README claims is not shipped; check = compare the installed file set against the allowlist in both directions + every README shipping claim against the installed tree, inject each fault class and show the comparison fires, shipped copy green. Durable copy: `.agents/requirements/plugin-parts-campaign.md` (block **P-02**, read in full; it wins over any wording in the brief).
- **Board task:** `task-36` (claimed by this lane; the report is the deliverable named in the task description).
- **Verdict:** **met** — 10 of 10 acceptance criteria met; 0 Blocking, 0 Material, 2 Non-blocking findings; 3 failure proofs (2 required fault classes + 1 extra) and a green shipped copy.
- **Writes:** this report only. The installed tree, the reference tree and the canonical were not written to; every copy was made under `%TEMP%\dsh-campaign-r2-client\`.
