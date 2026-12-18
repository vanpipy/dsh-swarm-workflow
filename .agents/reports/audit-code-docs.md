# Audit — code, test suite and current documents

**Lane:** `audit-code-docs` (Reviewer, read-only)
**Work item:** `swarm-plugin-consistency-audit` · **Requirements owned:** `task-12` → R-D1, R-D2, R-D3, R-D4
**Bundle:** `D:\project\dsh-plugins\dsh-swarm-workflow` · **HEAD:** `7653903` · working tree: 14 modified files, `docs/host-adaptation.md`, `docs/host-adaptation.json`, `.agents/` untracked
**Node:** `C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe` (not on PATH)

Nothing was modified except this report. `git status --porcelain` before and after the audit is unchanged.

---

## 0. Verdicts

| Requirement | Verdict | Why |
|---|---|---|
| **R-D1** — the composed views carry what the policy promises | **not met** | Two of three views match their description. The **Worker** view contradicts the shipped policy: `swarm-prompt.md:2-3` says the delegation briefing is "always-on context in every session, **including worker sessions**", and `index.js:542-556` / `index.js:1516-1522` put `swarm-prompt.md` in the Coordinator view only. See F1. |
| **R-D2** — the tests assert what the bundle claims, and can fail | **not met** | One bundle-level claim is guarded by a check that **cannot fail** for the token that matters most on this host (F5); two bundle-level claims are **unguarded entirely** (F6, F7). The remaining claims are guarded by assertions that can fail (table in §3). |
| **R-D3** — current documents state the current truth | **not met** | Four false claims in current documents: the shipped text is "byte for byte" the user's when 24 sections are adapted (F2); the drift guard compares the policy files "byte for byte" when it compares them section by section (F3); "two test beds" when the record says three (F4); the Files inventory omits the two adaptation records (F10). |
| **R-D4** — the cold-boot fix is sound and covered | **met** | The registration path is confirmed (`index.js:881-898`, `index.js:1486-1500`), and scenarios **G** and **H** discriminate the fix — proved by reverting `index.js` to HEAD in a throwaway copy: **G and H fail, exit 1**. Two branches remain uncovered: F8 (a host that refuses a tool) and `index.js:896-897` (the no-`ctx.inject` fallback is never executed by any suite). |

**Findings:** 4 Material · 5 Non-blocking · 1 Out of scope (R-E1's encoding). **0 Blocking.**

**Threshold that ended the investigation:** every requirement has a verdict with evidence, at **31 tool calls** of the 45-call budget (the investigation threshold, not the budget).

---

## 1. R-D1 — the three views, side by side with the policy

### 1.1 The exact ranges each view assembles

**Coordinator** — `index.js:1516-1522` → `composeCoordinatorPrompt` (`index.js:523-530`)

| Source | Exact range | Note |
|---|---|---|
| `runtime-note.md` | blocks whose marker names `coordinator`: **10-26, 27-45, 46-74, 75-102, 103-125, 126-143, 144-190, 191-200, 201-228** | `noteBlocks(raw, 'coordinator')` (`index.js:430-435`), marker `NOTE_MARKER` (`index.js:115`) |
| `runtime-note.md` | **1-8** (the HTML comment) **dropped** | `parseRuntimeNote` (`index.js:331-348`) drops text before the first marker; asserted by `test/gating.test.mjs:285-286` |
| `prompt-overlay.md` | **1-559** (whole file) | `# Global Execution Policy` (`prompt-overlay.md:1`) … `### 12.10 Completion Criteria` (`:553`) |
| `swarm-prompt.md` | **1-142** (whole file) | last line: "partial result, and the report says so." |
| live capability block | injected at `runtime-note.md:199` (`CAPABILITY_MARKER`, `index.js:131`) | `renderPrompt` (`index.js:776-804`) |

**Worker** — `index.js:1516` (else branch) → `composeWorkerPrompt` (`index.js:542-556`)

| Source | Exact range | Note |
|---|---|---|
| `runtime-note.md` | blocks naming `worker`: **10-26, 27-45, 75-102, 103-125, 126-143, 144-190, 191-200, 229-242, 250-262** | `## Surface map` (46-74) is `coordinator skill` — **not** in the worker view |
| `prompt-overlay.md` | **1-429** — §1 … §11, stopping before `## 12. Swarm Orchestration` (`:430`) | `WORKER_OVERLAY_CUT` (`index.js:95`), `extractUntil` (`index.js:416-422`) |
| `skills/swarm-engineering/swarm-engineering.md` | **§8 = 634-654**, **§12 = 769-800**, **§13 = 801-844** | `WORKER_SKILL_SECTIONS` (`index.js:103-107`), `extractSection` (`index.js:391-408`) |
| `swarm-prompt.md` | **nothing** | see F1 |
| live capability block | injected at `runtime-note.md:199` | inside the `coordinator worker` block (191-200) |

**Skill** — `syncSkills` (`index.js:1426-1463`), registered at `index.js:1448-1460`

| Source | Exact range | Note |
|---|---|---|
| `runtime-note.md` | blocks naming `skill`: **10-26, 27-45, 46-74, 75-102, 103-125, 126-143, 144-190, 243-249, 250-262** | |
| `swarm-engineering.md` | **5-889** (frontmatter **1-4** stripped) | `parseSkillFile` (`index.js:294-316`), regex `/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/` |
| registered `description` | `HOST_NOTE` (`index.js:213-214`) + the file's own `description` (`swarm-engineering.md:3`) | `index.js:1448` |

### 1.2 Comparison with what the policy says each view receives

- **Coordinator** — the policy says §12 "Swarm Orchestration" is the Coordinator's manual (`prompt-overlay.md:430`) and the delegation briefing is "the delegation briefing" the Coordinator dispatches with (`swarm-prompt.md:2-3`). The Coordinator view carries **both, whole**. **Match.**
- **Worker** — `swarm-prompt.md:2-3`: *"This file IS the delegation briefing. The host composes it into the Coordinator's prompt, so it is always-on context in every session, including worker sessions."* The composed Worker view carries **no part of it**. **Mismatch — F1.** (The rule that survives is only the one `runtime-note.md` restates: `runtime-note.md:229-242` "This host has no `swarm` tool… Do not spawn another generation of workers".)
- **Skill** — the policy's own §13 and the skill body agree with the composition; the skill is registered whole (`index.js:1448-1460`) and the three sections a worker cannot infer are also carried in the Worker prompt (`index.js:103-107`). **Match.**

---

## 2. R-D1 finding — F1 (Material)

**The shipped delegation briefing claims it is in every session; the Worker view carries none of it.**

- **Policy side:** `swarm-prompt.md:2-3` — *"This file IS the delegation briefing. The host composes it into the Coordinator's prompt, so it is always-on context in every session, including worker sessions."*
- **Code side:** `index.js:542-556` (`composeWorkerPrompt`) assembles `noteBlocks(worker)` + `extractUntil(overlay, '12. Swarm Orchestration')` + the three skill sections. `swarm-prompt.md` is read only on the Coordinator branch, `index.js:1517-1522`.
- **Record side:** `docs/host-adaptation.md:61` records the preamble as adapted for *"the `swarm` tool description with two `~/.jcode` override paths"*. The "including worker sessions" clause is **not** recorded as adapted — and it is now factually wrong.
- **Consequence:** a rule that lives only in `swarm-prompt.md` (for example `swarm-prompt.md:55` *"What every brief must carry. A worker sees its brief, not your context"*) never reaches a worker on this host. The rule survives only where `runtime-note.md` repeats it. Any worker that reads its own prompt cannot tell whether it is being read.

---

## 3. R-D2 — bundle-level claims, the asserting test, and whether the assertion can fail

"Can fail" = would the assertion report a failure if the behaviour it names were wrong.

| # | Claim (source) | Asserting test | Can it fail? |
|---|---|---|---|
| 1 | Coordinator view = note blocks + whole policy §§1-12 + whole brief (`README.md:80-81`) | `test/render-prompt.test.mjs:171-188` | **Partial** — asserts only the presence of `## 11. Policy and Tool Boundaries` (`:177`) and `## 12. Swarm Orchestration` (`:178`). A truncation of §§1-10 or §§12.1-12.10 is not detected. **Gap — F6.** |
| 2 | Worker view = note blocks + policy §§1-11 + skill §§8/12/13 (`README.md:84`) | `test/render-prompt.test.mjs:191-214` | **Partial** — `:192` (policy §11 present), `:196-197` (§12 and `### 12.5` absent), `:203-208` (8 < 12 < 13). A truncation between §2.2.5 and §11 is not detected. **Gap — F6.** |
| 3 | Skill view = note blocks + skill text, host note in front of the registered description (`README.md:88-89`) | `test/skill-stamp.test.mjs:150-154` (content, no frontmatter, coordinator/worker notes absent); `:146-149` (description prefix/suffix); `test/render-prompt.test.mjs:483-484` | **Yes** |
| 4 | Nine craft files registered as `swarm-craft-*` skills (`README.md:42-49`) | `test/skill-stamp.test.mjs:142-144`, `156-171`; `test/render-prompt.test.mjs:472-484` | **Yes** |
| 5 | A surface appears only when the host provides its backing service (`README.md:64-67`) | `test/swarm-tools.test.mjs:124-131` (2 tools / 0 tools); `test/gating.test.mjs:118-127` (exactly `swarm_task`), `:129-138` (none) | **Yes** |
| 6 | The plugin waits for the service instead of sampling once (`README.md:69-73`) | `test/gating.test.mjs:104-116`, `:140-192` | **Yes** — G/H/I discriminate (proved in §5) |
| 7 | `/swarm` prints the live surfaces (`README.md:62`, `:254-255`) | `test/gating.test.mjs:194-214` (`:204` hidden before, `:209` advertised after, `:212-213` the printed block) | **Yes** |
| 8 | A missing bullet is dropped; a missing section becomes a visible notice (`README.md:91-95`) | `test/render-prompt.test.mjs:233-247` (bullets gone on a minimal host), `:322-337` (missing section named) | **Yes** |
| 9 | The suite runs six suites, each in its own process, and exits non-zero on failure (`README.md:321-324`) | `test/run.mjs:13-20`, `:25`, `:33-34` (self-evident; **no suite asserts the runner**) | n/a — the runner is the assertion |
| 10 | The method suite reads the craft files and asserts their sections and host-neutrality (`README.md:331-335`) | `test/method.test.mjs:327-345` (exact section lists), `:347-393` (2.1-2.3, 3.1-3.12), `:439-456` (19 language sections), `:458-469` (host-neutrality) | **Partly** — the section checks can fail; the host-neutrality check **cannot fail for `Jcode`**. **Finding — F5.** |
| 11 | The gating suite runs the same scenarios twice — real host and local model (`README.md:336-339`) | `test/gating.test.mjs:384-399` | **Yes for the model arm; the host arm is conditional and does not run on this machine** — **F9** |
| 12 | The drift guard compares the three policy files byte for byte and the nine craft files after the port rewrites (`README.md:343-345`) | **no test** — the checker is outside the repository and outside `test/run.mjs:13-20` | **Gap — F7** (and the claim itself is wrong — F3) |
| 13 | The files inventory (`README.md:296-313`) | `test/method.test.mjs:505-523` covers the craft-skill row only (`each of the nine`, the nine skill names) | **Gap — F10** |
| 14 | The shipped text still carries the user's anchors and none of the host's (`README.md:325-326`) | `test/verbatim.test.mjs:83-115` (anchors), `:132-148` (no Jcode surface in the three user files), `:63-70` (no host prose) | **Yes** — and the suite's own header states the opposite of the README (F2) |
| 15 | "Two test beds" (`README.md:211`) | **no test** | **Gap + false claim — F4** |

**No assertion in the six suites is a tautology** — every helper compares strictly (`test/render-prompt.test.mjs:62-72` requires `fn() === true`; `test/gating.test.mjs:20-24` compares `JSON.stringify`; `test/verbatim.test.mjs:52-57` and `test/method.test.mjs:257-267` the same). The "theatre" in this bundle is **coverage**, not false-passing checks — except F5.

### 3.1 R-D2 finding — F5 (Material)

**The method suite's host-neutrality check cannot fail on the host name that matters most on this host.**

- **Claim side:** `README.md:334-335` — the method suite *"asserts that each of the nine still carries the sections its design names … and that every one of them stays host-neutral"*.
- **Check side:** `test/method.test.mjs:458-469` — the nine per-craft assertions are: no plugin marker (`:460`), no gating fragment (`:461`), no `deepseek harness` (`:462`), no `runtime-note` (`:463`), no unresolved `{{swarm:…}}` token (`:464`), no drive-letter path (`:465-466`), no `D:\` (`:467`), no `C:\` (`:468`). **There is no `Jcode` token.**
- The two `JCODE_TOKENS` lists in the suite — `test/verbatim.test.mjs:132-148` and `test/render-prompt.test.mjs:554-570` — are applied to the **three policy files** (`verbatim.test.mjs:43`, `render-prompt.test.mjs:567-570`), never to the nine craft files.
- **Consequence:** a craft file that said *"on Jcode, do X"* would pass every assertion in every suite, while the whole premise of the bundle is that the craft files name no other host's surface (`docs/host-adaptation.md:34-36`; `runtime-note.md:144-190` lists the craft skills as host-neutral). This is exactly the "check that passes whatever happens" the requirement names.
- **Boundary:** I did not read the craft files' bodies (out of my scope — another lane owns them), so I make **no claim** that a craft file names `Jcode` today. The finding is about the guard, not the artefact.

### 3.2 R-D2 finding — F6 (Material)

**The composed-view assertions pin two endpoints of the range, not the range itself.**

- **Claim side:** `README.md:80-81` "the whole execution policy (sections 1 to 12)"; `README.md:84` "sections 1 to 11 of the execution policy".
- **Check side:** `test/render-prompt.test.mjs:177-178` asserts that the coordinator view contains `## 11. Policy and Tool Boundaries` and `## 12. Swarm Orchestration`; `:192`, `:196-197` assert the worker view contains `## 11.` and does **not** contain `## 12.` / `### 12.5`. Nothing compares either view against the heading list of the file it is cut from.
- **Consequence:** a regression that truncates the coordinator's policy to §§11-12, or the worker's to §§2-11, leaves the whole suite green. The newly synced anchors (`prompt-overlay.md` §§2.2.1-2.2.5, §12.8 — pinned in `test/verbatim.test.mjs:98-115`) are asserted **in the file**, never **in the composed view**.

### 3.3 R-D2 finding — F7 (Material)

**The drift guard is outside the repository and outside the suite; `npm test` does not run it, and the README points at a path that is not there.**

- **Claim side:** `README.md:342-343` — *"The workspace's `.agents/tools/check-policy-sync.ps1` is it"*; `README.md:347` — *"It lives outside the repository on purpose — it spans two repositories, and neither carries it."*; `README.md:318` — `npm test`.
- **Check side:** `test/run.mjs:13-20` lists the six suites; **none invokes the checker**. `package.json:17` ships `test/` but not the checker.
- **Path side:** `D:\project\dsh-plugins\dsh-swarm-workflow\.agents\tools` **does not exist** (`Test-Path` → `False`). The checker is at `D:\project\.agents\tools\check-policy-sync.ps1` (`docs/host-adaptation.md:83`; the directory was listed and contains `check-policy-sync.ps1`).
- **Consequence:** the observed suite result `ALL SUITES PASSED (6)` says nothing about the divergence guard. A reader who takes "the workspace's" to mean the checkout's `.agents/` is sent to a path that does not exist. The one guard the bundle's provenance rests on is not runnable from the repository and is not wired into the documented test command.

---

## 4. R-D3 — current documents against the tree and against a run

### 4.1 F2 (Material) — the shipped text is not byte-for-byte the user's

- **Document side:** `README.md:10-12` — *"The bundle ships the user's own text **byte for byte** and keeps every host-specific fact in one separate file. Nothing in the shipped text is rewritten for this host, and no host fact is written into the shipped text."*; `README.md:300-303` — `prompt-overlay.md`, `swarm-prompt.md`, `swarm-engineering.md` each labelled *"(the user's text, verbatim)"*; `README.md:361-363` — *"The execution policy, the delegation briefing and the skill text are shipped verbatim."*
- **Tree side:** `docs/host-adaptation.md:9-11` — *"Their canonical copies live in `D:\project\lazible-jcode\config`. The bundle is a carrier, not an author: the canonical text is the source, and this file records the passages where the bundle deliberately diverges from it."*; the table at `docs/host-adaptation.md:42-75` lists **24 adapted sections** (10 in `prompt-overlay.md`, 1 in `swarm-prompt.md`, 13 in `swarm-engineering.md`); `docs/host-adaptation.json` — `sections = 24`, `canonicalCommit = f301fe0`, `canonicalPath = config`, `generatedOn = 2026-11-25`.
- **Suite side:** `test/verbatim.test.mjs:6-7` — *"They are the user's own text, **adapted to this host's surfaces and carriers**: every adapted passage is recorded in docs/host-adaptation.md and guarded by the cross-repo checker."*
- **Consequence:** a reader auditing provenance from the README gets the opposite answer from the bundle's own record and from its own test suite's header. `README.md` is the document a new user reads first.

### 4.2 F3 (Material) — the README describes the drift guard as a check that cannot pass

- **Document side:** `README.md:343-345` — *"it compares the three policy files byte for byte (SHA-256 and length) and the nine craft files after the documented port rewrites"*.
- **Record side:** `docs/host-adaptation.md:86-93` — *"It compares the three shipped files **section by section** against the canonical … a section nobody adapted must be byte-identical to the canonical; an adapted section must be listed, with both hashes and a reason; an unrecorded difference, a hash that is out of date, an entry with no reason and a record that lists a section which no longer differs all fail."*
- **Consequence:** byte-for-byte applies **per unadapted section**, not to the whole file. A whole-file byte-for-byte comparison would report 24 differences on a correct tree. A reader who trusts the README would run a check the guard does not implement and conclude the tree is broken.

### 4.3 F4 (Material) — "two test beds" against three

- **Document side:** `README.md:211-215` — *"This bundle has been run against **two test beds**: one that asked whether a lane which loads the craft guidance produces a different artefact from a lane that does not, and one that asked whether the workflow holds when the same contract is implemented across five languages."*; `README.md:312` — *"docs/validation/ — the validation record: the two test beds' evidence"*.
- **Record side:** `docs/validation/README.md:3` — *"**Three test beds** were run against this bundle."*; `docs/validation/README.md:11-13` lists three bed paths (`D:\project\swarm-craft-lab`, `D:\project\swarm-mixed-lab`, `D:\project\swarm-lab-python`); `docs/validation/README.md:20-43` documents the missing one — §swarm-lab, *"the first phase: the workflow, the DSH surfaces and code quality"*, R1-R10.
- **Consequence:** the bed the README omits is the one that tested **this plugin's own behaviour on this host** — `docs/validation/README.md:40-43` records that the live probe there caught the double registration caused by a stamp computed before the files were read, and that the reviewer's two material findings were both checks that could not fail. The README as written says the bundle itself was never run.

### 4.4 F10 (Non-blocking) — the Files inventory omits the adaptation records

- `README.md:296-313` lists `docs/validation/` but **never mentions** `docs/host-adaptation.md` or `docs/host-adaptation.json` (grep for `host-adaptation` over `README.md` → **0 matches**).
- `test/verbatim.test.mjs:7` names `docs/host-adaptation.md` as the record of every adapted passage; `docs/host-adaptation.md:86-87` names `docs/host-adaptation.json` as the record the guard reads.
- `package.json:17` (`files`) includes `test/` but **not** `docs/`.
- Consequence: the two files the suite's header and the guard both depend on are absent from the README's inventory.

### 4.5 F9 (Non-blocking) — the real-runtime arm of the gating suite does not run by default on the machine that has the host

- **Claim side:** `README.md:336-339` — *"The gating suite runs the same scenarios twice: against the host's real runtime when this machine has one, and against a local model of the host's service semantics (`test/lib/cordis-model.mjs`) when it does not — so the suite runs on a machine with no DSH host at all."*
- **Code side:** `test/lib/host-cordis.mjs:13-17` — the host paths are `<install>/resources/app.asar/node_modules/@deepseek-ai/cordis/lib/index.js` (three variants); `loadHostCordis` (`:37-49`) skips a candidate that does not exist.
- **Observed:** `Test-Path 'D:\software\dsh\resources\app.asar\node_modules\@deepseek-ai\cordis\lib\index.js'` → **False** (the asar is an exploded directory with no `node_modules`). Running `node test/gating.test.mjs` with no env printed:

  ```
  host runtime: not found on this machine - the local model runs the scenarios instead
  EXIT=0    0 '[host runtime]' lines    15 '[local model]' lines
  ```

  With `DSH_CORDIS_MODULE` pointed at the only real cordis on this machine (`D:\project\.tmp-audit\node\node_modules\@deepseek-ai\cordis\lib\index.js`) it printed `host runtime: file:///D:/project/.tmp-audit/node/node_modules/@deepseek-ai/cordis/lib/index.js` and **every `[host runtime]` scenario passed** (A/B/C/D/G/H/I/E/F3).
- **Consequence:** "the same scenarios twice" holds only when the env var is exported by hand. `npm test` on this host exercises the model once; the arm that proves the model is faithful is the one that does not run. The arm itself is sound — only its reach is the problem.

### 4.6 F11 (Non-blocking) — `docs/host-adaptation.md` cannot be read as UTF-8 in four places

`docs/host-adaptation.md:1, 5, 6, 7` contain the byte sequence `U+9225` + `?` where an em dash belongs (verified with `[IO.File]::ReadAllText(..., UTF8)`, codepoints `… 32 37413 63 116 104 101 …`; `U+FFFD` count = 0, so it is a mis-encoded em dash, not a read artefact). `README.md` is **clean** — the mojibake I first saw in the shell output was the console codepage, not the file (`README.md:225` decodes to `U+2192`). Ownership: this belongs to **R-E1 "Encoding integrity"** in the same requirement set; I report it as an observation only and do not claim it.

### 4.7 Claims verified as TRUE (checked against the tree)

| Claim | Evidence |
|---|---|
| `README.md:318` — `npm test` runs the suite | `package.json:18` `"test": "node test/run.mjs"`; observed `ALL SUITES PASSED (6)`, exit 0 |
| `README.md:321-324` — six suites, one process each | `test/run.mjs:13-20` (render-prompt, method, swarm-tools, gating, verbatim, skill-stamp), `:25` `spawnSync(process.execPath, …, {stdio:'inherit'})`, `:33-34` exit 0/1 |
| `README.md:240-243` — Git at `C:\Program Files\Git\cmd` | `Test-Path 'C:\Program Files\Git\cmd'` → `True` |
| `README.md:283-294` — the bundle name lives in four places | `package.json:2` `"name": "dsh-swarm-workflow"`; `index.js:55` `SKILL_SOURCE = 'dsh-swarm-workflow'`; the patch row and `client.js` module id exist for the check to run |
| `README.md:262-281` — the develop target | `D:\project\dsh-plugins\dsh-swarm-workflow` — the actual checkout |
| `docs/host-adaptation.md:83` — the checker path | `D:\project\.agents\tools\check-policy-sync.ps1` — present (27,884 B) |
| `docs/host-adaptation.md:42-75` — 24 adapted sections | `docs/host-adaptation.json` → `sections = 24`; the table has 24 rows (51-74) |
| `README.md:141` / `README.md:332-335` — nine craft files, 3 checks, 12 pieces, 19 language sections | asserted by `test/method.test.mjs:327-345`, `:347-393`, `:439-456` (suite green) |

**Not verified (stated plainly):** the installed-copy path `node_modules/dsh-swarm-workflow` inside the profile (`README.md:257-259`) — the profile was not inspected; `docs/host-adaptation.json`'s `canonicalCommit f301fe0` against the canonical repository — `D:\project\lazible-jcode\config` is out of my scope; the `check-policy-sync.ps1` internals — outside my scope, so `docs/host-adaptation.md:89-97`'s claims about what the checker rejects are reported as **not demonstrated** by me.

---

## 5. R-D4 — the cold-boot fix, and what covers it

### 5.1 The registration path (confirmed)

`index.js:1486-1500` — for each definition, `service = SWARM_TOOL_SERVICES[definition.name]` (`:1487`); `if (service === undefined) continue` (`:1488`); `registerWhenAvailable(ctx, ['tools', service], definition.name, …)` (`:1489`); inside, `const tools = optionalService(childCtx, 'tools')` (`:1490`, read **from the waiting fiber's own context**), `tools.register(definition)` (`:1493`).

`registerWhenAvailable` (`index.js:881-898`): if `ctx.inject` is a function (`:889`), it creates a waiting fiber (`:890-893`) whose effect runs `register(childCtx)` **when every named service resolves**; otherwise the fallback (`:896-897`) registers only if every service is *already* present.

**The fix in one line:** the pre-fix code waited for the *backing service only* and sampled the registry inside that fiber; the fixed code waits for the **registry and the service together**, so the registry is read when it is really there.

**Pre-fix code at HEAD** (`git show HEAD:index.js`): `registerWhenAvailable(ctx, service, name, register)` waited on `[service]` alone (`HEAD:877`), with the early return `if (optionalService(ctx, service) === undefined) return` (`HEAD:880`). The registry was therefore sampled once inside a fiber that had already fired.

### 5.2 The discriminating scenarios — proved, not asserted

`test/gating.test.mjs` scenarios (each run against the model and, when found, the real cordis):

| Scenario | Lines | What it discriminates |
|---|---|---|
| **G** — the tool registry arrives after the plugin was applied | `140-156` | nothing registered before the registry (`:152`), **all three after** (`:155`) |
| **H** — the registry is provided by a sibling bundle that is still booting | `158-178` | nothing while booting (`:174`), all three once the sibling resolves (`:177`) |
| **I** — every service but the registry | `180-192` | no primitive (`:191`) |
| B / C / D / A | `104-116` / `118-127` / `129-138` / `92-102` | late services, exactly one late service, no service, all present |

**Falsifiability proof (the fix reverted in a throwaway copy):** the working tree was copied to `D:\project\.tmp-audit\headtest`, `index.js` replaced by `git show HEAD:index.js`, and `node test/gating.test.mjs` re-run there:

```
FAIL [local model] G a late tool registry still registers every primitive -> [] (expected ["swarm_child","swarm_task","swarm_worktree"])
FAIL [local model] H the primitives register once the registry is really there -> [] (expected ["swarm_child","swarm_task","swarm_worktree"])
2 CHECK(S) FAILED
EXIT=1
```

G and H fail on the pre-fix code and pass on the working tree. **They discriminate.** The throwaway copy was left outside the repository; the repository was not touched.

### 5.3 Uncovered branches

- **F8 (Non-blocking) — a host that refuses a tool is swallowed silently.** `index.js:1492-1498`: `try { const disposer = tools.register(definition) … } catch { return undefined }` with the comment *"One host that refuses a tool must not skip the others."* The comment is right about the intent, but nothing reports the refusal: the primitive simply does not exist, and no diagnostic reaches the log. No scenario covers it — `test/gating.test.mjs:71` stubs `tools.register` as a function that always succeeds, and no scenario supplies a registry whose `register` throws. The scenario set proves the registry is **waited for**; it does not prove that a refusal is **reported**.
- **The no-`ctx.inject` fallback (`index.js:896-897`) is never executed.** `test/lib/cordis-model.mjs:105-107` defines `inject(inject, callback) { return this.plugin({inject, apply: callback}) }`, so every model host has `ctx.inject`; the real cordis `Context` has it too; no test removes it (grep for `inject` across `test/` → 27 hits, none removes it). The fallback — the branch the doc comment at `index.js:872-873` describes as *"the older behaviour"* — is dead in the suite.
- The `commandRegistered` race (the `/swarm` line in the prompt depends on a mutable flag set in the command's own registration, `index.js:1565`/`1569`) is covered for the late-registration case (`test/gating.test.mjs:194-214`) but not for a command registry that **refuses** the registration (`index.js:1569` sets the flag false in a `catch`).

---

## 6. Findings by class

| Class | # | ID | One line |
|---|---|---|---|
| **Blocking** | 0 | — | — |
| **Material** | 4 | **F1** | The Worker view carries none of `swarm-prompt.md`, which `swarm-prompt.md:2-3` says is in every session (R-D1) |
| | | **F2** | README says the shipped text is byte-for-byte the user's; 24 sections are adapted (`docs/host-adaptation.md:42-75`) (R-D3) |
| | | **F3** | README describes the guard as byte-for-byte whole-file; the guard compares section by section (`docs/host-adaptation.md:86-93`) (R-D3) |
| | | **F4** | README says two test beds; the record says three, and the missing one tested this plugin (R-D3) |
| | | **F5** | The craft host-neutrality check cannot fail for `Jcode` (`test/method.test.mjs:458-469`) (R-D2) |
| | | **F6** | The composed-view assertions pin two endpoints, not the range (R-D2) |
| | | **F7** | The drift guard is outside the repo and outside `npm test`; the README path does not exist (R-D2) |
| **Non-blocking** | 5 | **F8** | A host that refuses a tool registration is swallowed with no diagnostic; uncovered (`index.js:1492-1498`) (R-D4) |
| | | **F9** | The real-runtime arm of the gating suite does not run on this machine by default (R-D3, R-D4) |
| | | **F10** | README's Files inventory omits `docs/host-adaptation.md` / `.json` (R-D3) |
| | | **F11** | `docs/host-adaptation.md:1,5,6,7` carry a mis-encoded em dash — **R-E1's lane** (R-D3) |
| | | — | `index.js:896-897` (no-`ctx.inject` fallback) is never executed by any suite (R-D4) |
| **Out of scope** | 1 | F11 | Encoding integrity belongs to R-E1; reported as an observation only |

---

## 7. Target-list coverage

| Target-list item | Status |
|---|---|
| 1 — `index.js` view builders, frontmatter stripping, skill registration, capability block, registration path | **Covered** — read whole (1-1573) plus `858-912` and `1478-1522` for exact lines |
| 2 — `test/run.mjs` | **Covered** |
| 3 — `test/render-prompt.test.mjs` | **Covered** |
| 4 — `test/gating.test.mjs`, `test/lib/cordis-model.mjs`, `test/lib/host-cordis.mjs` | **Covered** |
| 5 — `test/verbatim.test.mjs`, `method.test.mjs`, `skill-stamp.test.mjs`, `swarm-tools.test.mjs` | **Covered** |
| 6 — `README.md` | **Covered** |
| 7 — `docs/host-adaptation.md` + `docs/validation/README.md` | **Covered** |

All seven target-list items were covered. **In scope but not read** (not needed for R-D1..R-D4, not in the target list): `client.js`, `cordis.patch.yml`, `locale/*.json`.

---

## 8. What I did NOT check

- **The bodies of the nine craft files and of `shared/developer/tester/reviewer.md`** — another lane owns them; I read only what the tests assert about them. Every craft-file claim above is a claim about the **guard**, not about the artefact.
- **`D:\project\lazible-jcode\config`** (the canonical text) — out of my scope. I therefore cannot confirm `docs/host-adaptation.json`'s `canonicalCommit f301fe0`, and the byte-level faithfulness of the 24 adapted sections is **not demonstrated** by me.
- **`check-policy-sync.ps1` itself** — outside the repository and outside my scope, so `docs/host-adaptation.md:89-97`'s claims (unrecorded difference, stale hash, unreasoned entry, phantom entry, structural difference — all fail) are reported as *not demonstrated*, not as met.
- **`index.js`'s tool schemas in detail** (`buildSwarmToolDefinitions`, `index.js:982-1388`) — I read the execute branches and the schema shape; I did not audit every parameter against the skill's §13 contract.
- **A real GUI session** — no session was started; the plugin was never loaded by a live DSH host. All view evidence is from the suite's own harness.
- **`docs/validation/**` beyond `README.md`** — historical records; no finding is raised against them.

---

## 9. What was checked, what is next

**Checked:** the three view builders against the policy; the registration path against a reverted copy; every bundle-level claim in `README.md` against the tree, the tests and a live suite run; the two current documents' inventories against the tree; every assertion in the six suites, read rather than inferred from its name.

**Next (for the Coordinator):** F2, F3 and F4 are one edit each in `README.md` and are the cheapest items on the list. F5 and F6 are test-suite gaps, not code defects — closing them means adding a `Jcode` token to `test/method.test.mjs:458-469` and a heading-set comparison between each composed view and its source file. F1 and F7 need a decision (adapt `swarm-prompt.md:2-3`, or cut the Worker view's expectation; and move the guard into the repository or wire it into `test/run.mjs`).

**The verdict on the bundle is the Coordinator's. Mine is that the product assembles what it claims to assemble — the cold-boot fix is real, covered and discriminating — while the **documents** around it and three of the **guards** over it are not yet telling the truth.**
