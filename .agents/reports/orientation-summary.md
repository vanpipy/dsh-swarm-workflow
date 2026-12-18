# Orientation — `dsh-swarm-workflow` (Coordinator's consolidated map)

Work item: understand the bundle before changing it.
Requirement set: `.agents/requirements/orientation.md` (board task `task-1`).
Lane reports: `.agents/reports/orientation-craft.md`, `.agents/reports/orientation-validation.md`.
Everything below was read from the files themselves or produced by a command whose output is quoted.

---

## 0. What the bundle is

`dsh-swarm-workflow` is a **DSH bundle** that installs one operating model for multi-agent work into
a host session. It owns no agent runtime of its own: it contributes a prompt view, a set of skills,
three thin pass-through tools onto host services, one `/swarm` command and one Web-GUI glyph.

The bundle draws a hard ownership line, and it is the single most important thing to know before
touching it:

| Owner | Files | Rule |
|---|---|---|
| **The user** | `prompt-overlay.md`, `swarm-prompt.md`, `skills/swarm-engineering/swarm-engineering.md` | shipped **byte-for-byte**; the plugin may select, extract and compose them, but never edits them |
| **The plugin** | `runtime-note.md`, `skills/swarm-engineering/{shared,developer,tester,reviewer}.md`, `skills/swarm-engineering/languages/*.md`, `index.js`, `client.js`, `cordis.patch.yml`, `package.json`, `icon.svg`, `locale/*.json` | the plugin's own prose and code |

---

## 1. Architecture map (requirement R1)

### 1.1 Every shipped file, its role and how it reaches the host

| File | Owner | Role | Classification |
|---|---|---|---|
| `index.js` | plugin | the whole implementation: prompt composition, host-probing gating, skill registration, the three pass-through primitives, the `/swarm` command | **never composed** (code) |
| `client.js` | plugin | the Web-GUI glyph injected into `conversation.composer.dock` (id `swarm-workflow`, order 5) | **never composed** (code) |
| `cordis.patch.yml` | plugin | the bundle's row in the profile's cordis patch (`id: swarm-workflow`, `name: dsh-swarm-workflow`) | **never composed** (config) |
| `package.json` | plugin | the manifest: `exports`, the `files` whitelist, `dsh.bundle.patch=./cordis.patch.yml`, `dsh.client.platform=web` + `immediately=true` + the client injection, `scripts.test=node test/run.mjs` | **never composed** (config) |
| `icon.svg` | plugin | the bundle icon | **never composed** (asset) |
| `locale/en.json`, `locale/zh.json` | plugin | the GUI strings (title `Swarm Workflow`) | **never composed** (asset) |
| `prompt-overlay.md` | **user** | the Global Execution Policy: §1–11 and §12 | **composed** — §1–11 into *every* prompt, §12 into the coordinator's only |
| `swarm-prompt.md` | **user** | the delegation brief (the `swarm` tool description of the reference runtime) | **composed** — coordinator only |
| `runtime-note.md` | plugin | the host note: the Jcode→DSH surface map, the live capability block, the requirement handover rules | **composed** — its `<!-- swarm:note scope -->` blocks are scoped `coordinator` / `worker` / `skill` |
| `skills/swarm-engineering/swarm-engineering.md` | **user** | the role methods (bounded investigation, Developer, Tester, Reviewer, handoffs) | **composed** (worker prompt: §8, §12, §13) **and read as a skill** (`swarm-engineering`) |
| `skills/swarm-engineering/shared.md` | plugin | the craft every lane works by: 3 checks, 12 pieces, the same piece in another stack | **read as a skill only** (`swarm-craft-shared`) |
| `skills/swarm-engineering/developer.md` | plugin | the developer's craft | **read as a skill only** (`swarm-craft-developer`) |
| `skills/swarm-engineering/tester.md` | plugin | the tester's craft | **read as a skill only** (`swarm-craft-tester`) |
| `skills/swarm-engineering/reviewer.md` | plugin | the reviewer's craft | **read as a skill only** (`swarm-craft-reviewer`) |
| `skills/swarm-engineering/languages/python.md` | plugin | the Python pieces (19 topic sections) | **read as a skill only** (`swarm-craft-python`) |
| `skills/swarm-engineering/languages/java.md` | plugin | the Java pieces | **read as a skill only** (`swarm-craft-java`) |
| `skills/swarm-engineering/languages/go.md` | plugin | the Go pieces | **read as a skill only** (`swarm-craft-go`) |
| `skills/swarm-engineering/languages/typescript.md` | plugin | the TypeScript pieces | **read as a skill only** (`swarm-craft-typescript`) |
| `skills/swarm-engineering/languages/rust.md` | plugin | the Rust pieces | **read as a skill only** (`swarm-craft-rust`) |

**Count note.** The requirement sentence says "16 shipped files" and then enumerates **20** (the ten
root/skill files plus the five role files plus the five language files). The map above names all
twenty; the enumeration, not the "16", is what was satisfied.

**Also shipped, not part of the prompt surface:** `package.json`'s `files` whitelist includes
`test/` — eight files (`run.mjs`, five suites, `lib/cordis-model.mjs`, `lib/host-cordis.mjs`,
`method-report.md`). They are never composed and never read as a skill; they are the bundle's own
harness.

### 1.2 The three prompt views

| View | Composed from |
|---|---|
| **Coordinator** | `runtime-note.md`'s `coordinator`-scoped blocks + **all** of `prompt-overlay.md` + **all** of `swarm-prompt.md` |
| **Worker** | `runtime-note.md`'s `worker`-scoped blocks + `prompt-overlay.md` up to (excluding) `12. Swarm Orchestration` + `swarm-engineering.md` §8, §12, §13 |
| **Skill** | `runtime-note.md`'s `skill`-scoped blocks + the skill file's body with its frontmatter stripped |

`isCoordinator(ctx, context)` is true when no agent is named or the agent is a root
(`ctx.agents.roots()`), so the same bundle renders both views into one session.

### 1.3 The surfaces the plugin adds to a host session

1. **One system-prompt section** (`swarm-workflow:swarm`, order 8000, `interpolate: false`) that
   re-renders per context.
2. **Ten skills** — `swarm-engineering` plus the nine craft skills (see §2).
3. **Three pass-through tools**, each bound to a host service and registered only when that service
   exists:
   - `swarm_worktree` → the host's `worktrees` service (`worktrees.create(agent, {name?, from?}, signal?)`)
   - `swarm_task` → the host's `agentTeams` service (board: list / get / claim / complete / release;
     `delete` is refused; moves require `expected_revision`; a non-member caller gets a read-only
     relayed view or the error *"This session is not a team member, and no ancestor of it is
     recognised as one, so the board cannot be read from here."*)
   - `swarm_child` → the host's `subagents` service (list / steer / stop; `steer` only for a
     continuable child)
4. **One command**, `/swarm`, registered only when the host exposes a `commands` service; it prints
   the probed-live capability block.
5. **One client glyph** in the composer dock.

### 1.4 The gating mechanism

Every line of the runtime note may carry `<!-- swarm:requires ... -->`. `renderPrompt` drops a line
whose marker is unsatisfied — `,` means all listed surfaces are required, `|` means any one of them
is enough, and a marker that cannot be parsed counts as **unsatisfied**, so the line is dropped.
`probeToolNames` probes the host's own tool registry with a 5-second TTL cache; an empty registry is
treated as "not probed" (every bullet is kept and the block is headed `not probed`). The markers
themselves are stripped from the rendered text, and the capability block is inserted at
`<!-- swarm:capabilities -->`.

---

## 2. The craft guidance (requirement R2)

| File | Registered skill name | Sections | Notes |
|---|---|---|---|
| `skills/swarm-engineering/shared.md` | `swarm-craft-shared` | §1 how to use · §2 the three checks · §3 the twelve pieces · §4 the same piece in another stack · §5 what this directory does not cover | the three checks are 2.1 *Make the check falsifiable*, 2.2 *Re-derive every number a second way*, 2.3 *Validate where the artifact runs*; the twelve pieces are Boundaries and modules, Types and contracts, Errors, Dependencies, State, Time, Input/output, Performance, Tests, Security, Diagnostics, Naming |
| `skills/swarm-engineering/developer.md` | `swarm-craft-developer` | §1–§6 | §1–§5: Name the target before the edit, Shape the change, Make the code say what it means, Prove it as you go, The language pieces |
| `skills/swarm-engineering/tester.md` | `swarm-craft-tester` | §1–§6 | §1–§5: Choose the oracle, Make the check discriminate, Cover the boundary not the middle, Prove the check can fail, Report honestly |
| `skills/swarm-engineering/reviewer.md` | `swarm-craft-reviewer` | §1–§7 | §1–§6: Read the change as a claim, Re-derive the evidence yourself, The review smells, Hunt the check that cannot fail, Name what you did not check, The severity vocabulary |
| `skills/swarm-engineering/languages/python.md` | `swarm-craft-python` | `## 0. How to use this file` + §1–§19 | 20 `##` headings; §5 Collections & stdlib, §10 Files & paths, §19 The common traps |
| `skills/swarm-engineering/languages/java.md` | `swarm-craft-java` | `## 0` + §1–§19 | §15 *Style, naming and documentation* is worded per-language |
| `skills/swarm-engineering/languages/go.md` | `swarm-craft-go` | `## 0` + §1–§19 | §5 *Collections and the standard library* is worded per-language |
| `skills/swarm-engineering/languages/typescript.md` | `swarm-craft-typescript` | `## 0` + §1–§19 | §2 *Typing* is worded per-language |
| `skills/swarm-engineering/languages/rust.md` | `swarm-craft-rust` | `## 0` + §1–§19 | §6 *Errors* is worded per-language |

Two facts that matter when you touch these files:

- **The registered description is not the frontmatter line.** `index.js:1438` registers
  `HOST_NOTE + parsed.description`, where `HOST_NOTE` is *"On this host the runtime is DeepSeek
  Harness, not Jcode: …"* (`index.js:207-208`). `whenToUse` is the file's own frontmatter value.
- **They are host-neutral by design.** A sweep of the nine files for `swarm:requires|swarm:note|
  {{swarm:|Jcode|DeepSeek|DSH|D:\\|C:\\|~/` returns **0 hits**; a wider sweep
  (`windows|powershell|macos|linux|/home/|/Users/`) returns exactly **one** hit —
  `languages/rust.md:108`, "On Windows a `.bat` or `.cmd` target still goes through `cmd.exe`", which
  is a Rust platform fact, not host prose. The `{{swarm:…}}` craft tokens live only in
  `runtime-note.md:214,228`.

### 2.1 Inconsistencies found in the craft files (reported, not fixed)

| Severity | Where | What |
|---|---|---|
| material | `skills/swarm-engineering/tester.md:16-17` | claims `shared.md` holds "the review smells"; they are in `reviewer.md` §4 |
| material | `skills/swarm-engineering/developer.md:138-139` | says a language file carries "the same twelve pieces", while `shared.md:26-29` says "nineteen sections" — the 19 topic sections are a many-to-one mapping of the 12 pieces, and neither file says so |
| non-blocking | `test/method.test.mjs:10-16`, `docs/validation/method-report.md:18` | still say "Five files ship"; nine ship |
| non-blocking | `skills/swarm-engineering/tester.md:10` | omits the skill's own name |

---

## 3. The validation record (requirement R3)

`docs/validation/` holds **three** test beds (the requirement says "two"; there are three) and seven
audit rounds.

### 3.1 The three labs

| Lab | Verdict (quoted) | Stated boundary | Open items |
|---|---|---|---|
| `craft-lab` | *"**R1 to R6 are met.** The craft arm and the control arm both produce a runnable …"* (`craft-lab/acceptance.md:9`) | *"**this comparison is between two briefs, not two environments, and it has one sample per condition.** It is indicative, not conclusive."* (`:13-16`) | the comparison supports one sentence only: in this one pair of runs the arm whose brief named the craft produced a differently-shaped artefact (smaller, fully annotated public surface, one reason per …); "'The craft produces X' and 'without the craft you get Y' are **not** supported by this design" |
| `mixed-lab` | *"**R1 to R8 are met**, with one material divergence recorded and left open on purpose (§4.1: the Go implementation accepts a record with a fourth key; it cannot be compiled or tested on this host, so the fix would be unverified)."* (`mixed-lab/acceptance.md:8-10`) | §8 "What was not verified" (`:173-193`): Go and Rust were never compiled, executed or tested — *"a non-compiling Go implementation would still get `read` rows"*; the Java JUnit suite was not re-run; the overflow case was never exercised; missing/empty/non-UTF-8 cases were cited but not re-run | M1 the Go fourth-key divergence (deliberate), M2 the unexercised running-sum overflow (Go would wrap an `int64` silently), M3 a duplicate key inside one record is not covered by the contract at all, M4 the U+00A0 trim divergence between Java's `strip()` and Python's, M5 exit codes outside the contract's three, M6 the unmeetable date clause, M7 two recorded decisions that measurement corrected, M8 a stale premise in the requirement set's own R4 source, M9 a value outside the language's integer type |
| `swarm-lab` | *"**R1–R10 all `met`. The four goals are demonstrated by execution, with two recorded boundaries and one live defect in the plugin found by the phase and fixed, re-tested and committed.**"* (`swarm-lab/acceptance.md:21-23`) | §9 (`:200-224`): `swarm_worktree` was never exercised against a real worktrees service; `subagent_fork` was deliberately not exercised; the Reviewer lane did not check packaging/installation, the Python version matrix, encoding robustness, the historical R2/R2b builds, the plugin tree or security; the remediation round was not independently reviewed; commit `4ce9aa8` carries a UTF-8 BOM; `tools/quality_compare.py` has no `test_cases` row; the plugin was not pushed | S1 `swarm_worktree` stays disabled (the worktree service is not installable in this profile), S2–S4 deliberate scope limits, S5–S6 recorded oversights, S7 the plugin was not pushed, S8 the user edited `prompt-overlay.md` after the recorded SHA256, S9 R9 was `not demonstrated` in three lane reports and became `met` only at merge stage (documented re-adjudication), S10 sixteen non-blocking residuals NB1–NB16, **S11 closed**: the plugin defect the phase found (`swarm_task` producing invalid output when any task is unowned) is fixed, re-tested and committed (`c99d993`) |

### 3.2 The open Go cross-language divergence, named explicitly

**Go accepts a record carrying a fourth key and exits 0; Python, TypeScript, Java and Rust reject the
same input with exit 3.** Evidence: `mixed-lab/decision-boundaries.md:46,48`;
`mixed-lab/acceptance.md` §4.1 (`:76-91`); `mixed-lab/report-go-crosscheck.md:29`;
`mixed-lab/report-crosscheck.md:22`. It is **deliberately left open**: the Go implementation cannot be
compiled or tested on this host, so a fix would be unverified.

### 3.3 The seven audit rounds

Per `audit-rounds/FINAL-VERDICT.md:6-12`: run 1 the ten rounds R1–R13 over the `textstats` lab repo
(13 rounds · 24 agents · 21 dispatch calls · ≈317 agent tool calls); run 2 the `head_tree` ladder
R1–R10b + R11 (12 agents · 471 agent tool calls); run 3 requirement traceability (3 design rounds +
P1 — 7 criteria matched, 2 not met); run 4 requirement handover (7 met, 1 not met, 1 stopped as a
conflict); run 5 the global-prompt `§`-reference cleanup (0 id tokens served); run 6 the second
worktree ladder R1–R10c (12 delegated + 4 native teammate lanes · 731 agent tool calls · 22 findings
F33–F54 · 12 commits · `470 passed, 24 deselected`); run 7 the host audit (3 audit lanes + 2 live
probes · 32 host claims checked · 9 material + 4 minor findings fixed).

`audit-rounds/FINAL-VERDICT.md:19` concluded: *"**The swarm workflow works, and it works as the user's
documents specify it.**"*

The re-review of 2026-11-10 closed fifteen findings; `audit-rounds/FIX-REPORT-2026-11-10.md` §6 still
lists what it could not demonstrate: (1) *"this session still runs the old bundle (code fixed for the
life of a session) — a new session is required"*; (2) *"the live host has not confirmed the fix yet"*;
(3) *"the `worktrees` service is not in this profile (correct behaviour, not a defect)"*.

### 3.4 Record drift found while reading it

- **Three commit SHAs named in the audit documents do not exist in this repository**: `190cd38`
  (the `boardAuthority()` relay fix), `b68083f` (the `§`-cleanup) and `15e7fc1` (the install-route
  push) — `git cat-file -t` says *"fatal: Not a valid object name"* for each. The corresponding changes
  are present under different SHAs (`403ef1f`, `211029d`), so the work is not missing; the recorded
  identifiers are unresolvable.
- **The recorded plugin path is stale**: `FINAL-VERDICT.md:3` and `RENAME.md` name
  `D:\project\dsh-plugins\swarm-workflow`; the checkout is
  `D:\project\dsh-plugins\dsh-swarm-workflow` (`3cec879 refactor: rename the plugin to dsh-swarm-workflow`).
- `test/method-report.md` still describes the superseded five-craft-file / six-skill layout.

---

## 4. The test suite, from an actual run (requirement R4)

Command (Node is not on `PATH` on this host; the runtime's own Node is used):

```
$env:Path="C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin;"+$env:Path
cd D:\project\dsh-plugins\dsh-swarm-workflow
node test/run.mjs
```

Exit status: **0**. The runner's own output, condensed to its structural lines:

```
=== render-prompt.test.mjs ===
ALL CHECKS PASSED
=== method.test.mjs ===
ALL CHECKS PASSED
=== swarm-tools.test.mjs ===
ALL CHECKS PASSED (79)
=== gating.test.mjs ===
host runtime: not found on this machine - the local model runs the scenarios instead
ALL CHECKS PASSED
=== verbatim.test.mjs ===
ALL CHECKS PASSED
=== skill-stamp.test.mjs ===
ALL CHECKS PASSED
ALL SUITES PASSED (6)
```

314 `ok` lines in total across the six suites; each suite runs in its own process and a failure exits
non-zero.

**The one caveat the runner prints itself:** `gating.test.mjs` says *"host runtime: not found on this
machine - the local model runs the scenarios instead"*. The suite's `lib/host-cordis.mjs` looks for
the host runtime at `D:/software/dsh/resources/app.asar/node_modules/@deepseek-ai/cordis/lib/index.js`,
which can never exist because `app.asar` is a **packed** archive, not a directory. So by default the
gating scenarios run against the suite's own local cordis model.

Re-run with the real host cordis extracted out of the asar:

```
$env:DSH_CORDIS_MODULE="file:///D:/project/.tmp-node/node_modules/@deepseek-ai/cordis/lib/index.js"
node test/run.mjs
→ ALL SUITES PASSED (6)   exit 0
```

and `node test/gating.test.mjs` then prints the host-runtime scenarios and passes them, including
`A services-before-apply registers all three primitives -> ["swarm_child","swarm_task","swarm_worktree"]`,
`B the late services register their primitives -> ["swarm_child","swarm_task","swarm_worktree"]`,
`C a late agentTeams registers only swarm_task -> ["swarm_task"]`,
`D no service means no primitive -> []`, and the `/swarm` command scenarios E/F3.

---

## 5. Finding beyond the assignment: the three primitives never register on a cold boot

**Symptom, in the live session this report was written in.** The runtime note's probed-live block
reads *"**Absent in this session:** `swarm_task` · `swarm_child` · `swarm_worktree` — not in this
agent's registry; do not plan around these."* — while `ctx.agentTeams` and `ctx.subagents` are plainly
live (the native `spawn_teammate`, `team_task_*` and `subagent` tools all work in that same session).

**What is *not* the cause.** The plugin's service keys match the host exactly: a scan of the packed
asar found **92** host service names, including `agentTeams`
(`@deepseek-ai/dsh-experimental-agent-team`), `subagents` (`@deepseek-ai/dsh-subagent`) and
`worktrees` (`@deepseek-ai/dsh-experimental-worktree`). The host's own tool registry rejects a
definition only for a missing/invalid `output { schema, render }`, an unsupported JSON-schema
keyword, a bad `timeoutMs` or the reserved name `run_code` — and all three plugin definitions
(`index.js:1104`, `:1169`, `:1285`) declare `output: { schema, render }` and use only supported
keywords, so the registry would not refuse them.

**The cause, proven.** `index.js:1465` samples the tool registry **once**, at apply time:

```js
const tools = toolService(ctx)
if (tools !== undefined) { …register the three primitives… }
```

`toolService` (`index.js:588-600`) tries `ctx.tools` and then `ctx.get('tools')`. In the host cordis
runtime, `ctx.get(name)` is **strict**: it returns `undefined` unless the providing fiber is already
*active* (`impl.fiber.state === 2`, cordis `lib/index.js:763-772`). On a cold boot the plugin's
`apply()` can run while the bundle that provides the host's `tools` service is still loading, so the
sample returns `undefined`, the whole registration block is skipped, and **the session gets no
primitive at all — silently, for its whole life**. `registerWhenAvailable` fixed the *backend
services* (`agentTeams`, `subagents`, `worktrees`) but not the *tool registry itself*.

Reproduced with the **real** host cordis (extracted from the packed asar) driving the **real**
plugin `index.js` — `D:\project\.tmp-boot-probe.mjs`:

| Scenario | Original plugin | Patched copy (§5.1) |
|---|---|---|
| A — the tools service is provided *before* apply | `["swarm_child","swarm_task","swarm_worktree"]` | `["swarm_child","swarm_task","swarm_worktree"]` |
| B — the tools service is provided *after* apply | `[]` | `["swarm_child","swarm_task","swarm_worktree"]` |
| D — the faithful cold boot: a sibling bundle with `inject:['systemPrompt']` provides `tools`, so the plugin's `apply()` runs while that provider is still loading | `[]` | `["swarm_child","swarm_task","swarm_worktree"]` |

Scenario D is the shape a real host boot has: the plugin's fiber and the tools provider's fiber wake
on the same dependency, and the plugin's `apply()` may run first.

**Why the plugin's own harness cannot see it.** `test/lib/cordis-model.mjs` always has the `tools`
service present before `apply()`, so the gating suite's scenarios all pass while the cold-boot hole
stays open. The same is true of the suite run against the real cordis: the scenario "tools provided
late" does not exist there.

### 5.1 The fix, verified

Bind the registration to the `tools` service the same way the other services are bound — the child
fiber's context then has `tools` in its `inject`, so `ctx.tools` resolves it:

```js
registerWhenAvailable(ctx, 'tools', 'swarm-tools', (toolsCtx) => {
  const tools = toolService(toolsCtx)
  if (tools === undefined) return undefined
  for (const definition of buildSwarmToolDefinitions(ctx)) {
    const service = SWARM_TOOL_SERVICES[definition.name]
    if (service === undefined) continue
    registerWhenAvailable(ctx, service, definition.name, () => {
      try {
        const disposer = tools.register(definition)
        return typeof disposer === 'function' ? disposer : undefined
      } catch {
        // One host that refuses a tool must not skip the others.
        return undefined
      }
    })
  }
  return undefined
})
```

The right-hand column of the table above is this patch applied to a copy of `index.js`; it registers
all three primitives in every scenario, including the cold boot. A host without a `tools` service is
unaffected (the child fiber simply never starts — the same as the old behaviour).

The change is **not applied to the repository**: the assignment was to understand the bundle. What it
needs with it is a regression scenario in `test/gating.test.mjs` — *"the tools service is provided by
a loading sibling"* — and the same scenario against the real host cordis.

### 5.2 One more host fact

`swarm_worktree` has no service on this profile at all: `@deepseek-ai/dsh-experimental-worktree` /
`@deepseek-ai/dsh-experimental-tool-worktree` are not in the desktop profile's bundle list, and the
host documents `ctx.worktrees.create(agent, { name?, from? }, signal?)` as coming from those bundles.
Its absence here is **correct host behaviour, not a defect** — the swarm-lab record reached the same
conclusion (S1).

---

## 6. What was *not* verified

- The five language craft files were characterized from their frontmatter, their `## 0` section and
  their headings; their prose bodies were not read end to end.
- The registered skill descriptions were read from the source (`index.js:1438`), not observed at
  runtime in the host's skill registry.
- The `docs/validation/` record was read as a record: the verdicts were quoted from the acceptance
  reports, not re-executed. The audit rounds' SHAs could not be resolved (see §3.4).
- The boot probe in §5 uses the real host cordis and the real plugin, with **stub** host services
  (`tools`, `agentTeams`, `subagents`, `worktrees`) — it reproduces the host's *service-resolution*
  semantics, not the host's full boot order.
- Nothing in the plugin's source was changed; the repository's working tree contains only the
  untracked `.agents/` directory.

---

## Appendix — reproducing the real-host test run

The scratch files used for this orientation were deleted. To re-run the suite against the **real**
host cordis, extract it out of the packed asar once and point the suite at it:

```powershell
$env:Path="C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin;"+$env:Path
node extract.mjs "D:\software\dsh\resources\app.asar" "dsh/node_modules/@deepseek-ai/cordis"   "D:\project\.tmp-node\node_modules\@deepseek-ai\cordis"
node extract.mjs "D:\software\dsh\resources\app.asar" "dsh/node_modules/@deepseek-ai/cosmokit" "D:\project\.tmp-node\node_modules\@deepseek-ai\cosmokit"
$env:DSH_CORDIS_MODULE="file:///D:/project/.tmp-node/node_modules/@deepseek-ai/cordis/lib/index.js"
cd D:\project\dsh-plugins\dsh-swarm-workflow; node test/run.mjs
```

`extract.mjs` — the packed-asar layout is: `u32@4` = header pickle size, `u32@12` = the JSON size,
the JSON header sits at offset 16, and the file data starts at `8 + headerPickleSize`:

```js
// extract.mjs <asar> <inner dir> <out dir>
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const [asarPath, innerDir, outDir] = process.argv.slice(2)
const buf = readFileSync(asarPath)
const u32 = (o) => buf.readUInt32LE(o)
const headerPickleSize = u32(4)
const jsonSize = u32(12)
const header = JSON.parse(buf.toString('utf8', 16, 16 + jsonSize))
const dataStart = 8 + headerPickleSize

const parts = innerDir.split('/').filter(Boolean)
let node = header
for (const p of parts) {
  node = node.files?.[p]
  if (!node) { console.error('not found:', innerDir); process.exit(1) }
}

let count = 0
function walk(cur, prefix) {
  for (const [name, entry] of Object.entries(cur.files ?? {})) {
    const rel = prefix ? `${prefix}/${name}` : name
    if (entry.files) walk(entry, rel)
    else {
      const dest = join(outDir, rel)
      mkdirSync(dirname(dest), { recursive: true })
      const start = dataStart + Number(entry.offset)
      writeFileSync(dest, buf.subarray(start, start + Number(entry.size)))
      count++
    }
  }
}
walk(node, '')
console.log(`extracted ${count} files to ${outDir}`)
```

