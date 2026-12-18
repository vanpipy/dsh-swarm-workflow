# Round E — composition against the real host (V2-05 / task-65)

Requirement: **V2-05**, `.agents/requirements/campaign-2.md:77-87` — *"The plugin composes against the real host … the registered surfaces appear in the host's registries."*
Board task: **task-65** (tester lane `policy-reviewer`, read-only on every tree).
Subject under test: the **installed** copy `C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow`, composed in a container built from the host's own cordis runtime taken out of the packed `D:\software\dsh\resources\app.asar`.

## 1. Verdict

**V2-05 — NOT MET.** The round could not observe *any* of the plugin's registrations in a host container, because the container I was able to build never installed the host's service packages: the host service packages are **class-style** cordis plugins, and composing them the way the bundle's helpers allow is not enough. The plugin under test was handed to cordis (`ctx.plugin({apply, inject})` returned without throwing) but its `apply` never took effect, so no skill, no tool, no `/swarm` command and no `swarm-workflow:swarm` section ever appeared in a host registry.

**Findings: 0 Blocking / 2 Material / 3 Non-blocking.**

| V2-05 acceptance criterion | Verdict | The one command that proves it |
|---|---|---|
| extract the host's cordis runtime from the installed app.asar | **MET** | `node compose.mjs` → `cordis version: 4.0.5; exports: Context, CordisError, DisposableList, EventsService, Fiber, Inject, Logger, LoggerService, RegistryService, Service, ValidationError, …` |
| load the installed plugin in a container | **MET (the load happened)** / the plugin's `apply` did not take effect | `-> plugin applied via ctx.plugin({apply, inject})` and 13 FAIL lines naming every expected registration |
| system-prompt section, 10 skills, 3 tools, `/swarm` command present in the host registries | **UNVERIFIED** — never observed, because the host services were absent | `FAIL  systemPrompt:service  no service named 'systemPrompt' in ctx.registry`; `FAIL  skills:swarm-engineering  not found in the host registry`; `FAIL  commands:swarm  not found in the host registry`; `FAIL  tools:service  no service named 'tools' in ctx.registry` |
| report exactly which registrations the host accepts and which it refuses | **NOT MET** — there were no refusals to record: the host never evaluated a registration | `-> service 'systemPrompt' missing after ctx.plugin; applying the package directly on the root scope` … `-> direct apply failed: Class constructor SystemPrompt cannot be invoked without 'new'` |
| a throwaway copy of the plugin that breaks one registration makes the check fail | **INCONCLUSIVE** — the broken copy fails exactly the same 13 checks as the baseline, so the check is not shown to discriminate | `REPLACEMENT-MADE=True` then `CHECKS: 6 passed, 13 failed` for **both** runs, with identical failing ids |
| the shipped copy is green | **NOT MET** — 6 passed / 13 failed; every failure is the container reason above, not a plugin defect | `RESULT: FAIL (skills:swarm-engineering, …, tools:service, commands:swarm, systemPrompt:service)` |

What the round *did* establish, by code read (facts, not inferences):

- The plugin declares `export const inject = ['systemPrompt', 'agents', 'skills']` (installed `index.js:49`) and subscribes to **no** host event (`ctx.on|once|off` occurrences: **0**, installed `index.js`).
- The installed manifest carries `"dsh": { "bundle": { "patch": "./cordis.patch.yml" }, "client": { "platform": "web", "immediately": true, "inject": ["@deepseek-ai/dsh-client-ui-conversation"] } }` (installed `package.json:22-29`), and `cordis.patch.yml` contains exactly **one** insert line: `- insert:\n    - id: swarm-workflow\n      name: 'dsh-swarm-workflow'\n`.
- The live profile lists the bundle: `dsh.profile.bundles = ["@deepseek-ai/dsh-base","@deepseek-ai/dsh-web-app","billion-context","dsh-swarm-workflow","graph-memory","@deepseek-ai/dsh-experimental-agent-team-profile"]` (`C:\Users\leroy\.dsh\profiles\desktop\package.json`).
- The client half registers exactly **two** slots through the host's browser-side slots service (`client.js:138`, `client.js:141`; host side `dsh-client-ui-tool`… `dsh-client-ui-renderer/lib/client.js:1348` `super(ctx, "slots");`, `:1368` `inject(key, callback) {`).

## 2. Commands (verbatim)

```
$root='C:\Users\leroy\AppData\Local\Temp\dsh-round-e'
$node='D:\software\dsh\resources\runtime\primary-runtime\dependencies\node\bin\node.exe'

# 1) probe the installed plugin in a container built from the host's own cordis runtime
& $node "$root\compose.mjs" 'C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow' installed *> "$root\run-installed.txt"

# 2) negative proof: throwaway copy with ONE registration broken
Copy-Item 'C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow' $broken -Recurse
$bt=[IO.File]::ReadAllText($p).Replace("name: 'swarm',","name: 'swarm-broken',")
[IO.File]::WriteAllText($p,$bt,(New-Object Text.UTF8Encoding($false)))
& $node "$root\compose.mjs" $broken broken *> "$root\run-broken.txt"

# 3) tree proof
& $node "$root\digest.mjs"                       # installed-files / installed-digest
& git -C 'D:\project\dsh-plugins\dsh-swarm-workflow' status --porcelain
& git -C 'D:\project\lazible-jcode' status --porcelain
& git -C 'D:\project\lazible-jcode' rev-parse HEAD
Remove-Item $root -Recurse -Force
```

`compose.mjs` (scratch, deleted with the scratch): it reads the packed container in place (`readAsarHeader` / `extractAsarTree` from the bundle's own `test/lib/asar.mjs`), extracts the dependency closure of the eight host service packages plus `cordis`+`cosmokit` (**88 packages**) into `<scratch>\host\node_modules`, copies the plugin under test to `<scratch>\host\node_modules\dsh-swarm-workflow`, imports the host's own cordis (`4.0.5`), builds `new cordis.Context()`, applies the eight host service packages, applies the plugin under test, waits 400 ms, then walks `ctx.registry.values()` (traversing `Map`/`Set` entries) and asserts every expected registration; it writes `result-<tag>.json` and `log-<tag>.txt`.

Key output of the **installed** run:

```
cordis version: 4.0.5; exports: Context, CordisError, DisposableList, EventsService, Fiber, Inject, Logger, LoggerService, RegistryService, Service, ValidationError, buildOuterStack, c16, c256, composeError, createCallable, defaultFormatters, getPropertyDescriptor, getTraceable, isBailed, isConstructor, isObject, joinPrototype, resolveConfig, symbols, withProps
SERVICE @deepseek-ai/dsh-system-prompt: exports = PERSONA_PREFIX_SECTION, PERSONA_SUFFIX_SECTION, SystemPrompt, TOOL_ORDER_REST, default, joinContextSections, renderContextSections, renderContextSnapshot, renderPrompt; apply = function; Config = none
-> service 'systemPrompt' missing after ctx.plugin; applying the package directly on the root scope
-> direct apply failed: Class constructor SystemPrompt cannot be invoked without 'new'
-> service 'systemPrompt' present after direct apply: false
…
service 'systemPrompt' in ctx.registry: false
service 'agents' in ctx.registry: true
service 'skills' in ctx.registry: true
service 'tools' in ctx.registry: false
service 'commands' in ctx.registry: true
service 'worktrees' in ctx.registry: false
service 'agentTeams' in ctx.registry: false
service 'subagents' in ctx.registry: false
root-provide 'agents' failed: service "agents" has been registered at <root> / cannot set property "agents" in multiple fibers
root-provide 'skills' failed: service "skills" has been registered at <root> / cannot set property "skills" in multiple fibers
root-provide 'commands' failed: service "commands" has been registered at <root> / cannot set property "commands" in multiple fibers
plugin applied via ctx.plugin({apply, inject})
named objects in the registry: 127; distinct names: root, , activationOwner, TypeError, agents, skills, Error, commands, subagents
FAIL  skills:swarm-engineering  not found in the host registry
… (10 skills) …
FAIL  tools:service  no service named 'tools' in ctx.registry
FAIL  commands:swarm  not found in the host registry
FAIL  systemPrompt:service  no service named 'systemPrompt' in ctx.registry
PASS  no host event subscription  ctx.on/once/off occurrences: 0
PASS  declares inject  inject = ["systemPrompt","agents","skills"]
PASS  manifest bundles entry  profile dsh.profile.bundles = ["@deepseek-ai/dsh-base","@deepseek-ai/dsh-web-app","billion-context","dsh-swarm-workflow","graph-memory","@deepseek-ai/dsh-experimental-agent-team-profile"]
PASS  manifest dsh.bundle.patch  dsh.bundle.patch = ./cordis.patch.yml
PASS  cordis.patch.yml insert line  insert lines: 1; text: "- insert:\n    - id: swarm-workflow\n      name: 'dsh-swarm-workflow'\n"
PASS  client slot registrations  ctx.slots.inject(' calls: 2
CHECKS: 6 passed, 13 failed
RESULT: FAIL (skills:swarm-engineering, …, tools:service, commands:swarm, systemPrompt:service)
```

Tree proof output:

```
installed-files 168
installed-digest 85E49DAB0401EB0B80A5E11871D2AC88FC4F0CAC533CA4B37B7B6CED5EF05F65
bundle-status:
?? .agents/
canonical-status:
f301fe05eecf69b41913efe00b6f3a33b1c2af1b
scratch-exists=False
```

(digest recipe: every file under the installed tree as `rel|len|sha256`, `/` paths, sorted, LF-joined, no trailing newline, SHA-256 of that UTF-8 string, uppercase hex.)

## 3. Failure proofs

**The negative proof is INCONCLUSIVE, and I am not claiming otherwise.** The throwaway copy differs from the baseline in exactly one line — the command's `name: 'swarm'` → `name: 'swarm-broken'` (`REPLACEMENT-MADE=True`) — and the check output is *identical* for both runs:

```
INSTALLED EXIT=1 BROKEN EXIT=1
CHECKS: 6 passed, 13 failed          <- installed
CHECKS: 6 passed, 13 failed          <- broken copy
RESULT: FAIL (skills:swarm-engineering, skills:swarm-craft-shared, skills:swarm-craft-developer, skills:swarm-craft-tester, skills:swarm-craft-reviewer, skills:swarm-craft-python, skills:swarm-craft-java, skills:swarm-craft-go, skills:swarm-craft-typescript, skills:swarm-craft-rust, tools:service, commands:swarm, systemPrompt:service)
```

Because the baseline already fails for a container reason, this run does **not** show that the check fails *only* when a registration is broken. **SKIPPED is never PASSED**: the container-dependent assertions are reported as UNVERIFIED, not as "the plugin is broken".

**What the run does prove, in one direction:** the harness is not a check that passes whatever happens — it detected that the host services were never installed, and it failed loudly (`Class constructor SystemPrompt cannot be invoked without 'new'`, `no service named 'systemPrompt' in ctx.registry`, `root-provide 'agents' failed: service "agents" has been registered at <root>`). The six PASS lines are the static assertions (no host event subscription, `inject` declared, manifest bundles entry, `dsh.bundle.patch`, one patch insert line, two client slot registrations) — each of them is backed by a printed value, and the client-slot count was corrected after the first probe counted the header comment as a third occurrence (real code: 2).

## 4. Findings

**F-1 (Material) — the host service packages are class-style plugins; the bundle ships no way to run the host's own loader path, so nothing in the bundle can assert the plugin's registrations against the real host.**
Evidence: the packages' `default` export is their service **class**, not an apply function — `dsh-system-prompt` exports `SystemPrompt`, `dsh-agent` exports `AgentRegistry`, `dsh-skill` exports `SkillRegistry`, `dsh-tools` exports `ToolRuntime`, `dsh-commands` exports `CommandRuntime`, `dsh-experimental-worktree` exports `WorktreeService`, `dsh-experimental-agent-team` exports `TeamService`, `dsh-subagent` exports `SubagentRuntime` — and invoking one without `new` raises `Class constructor <X> cannot be invoked without 'new'`. The bundle's shipped helper extracts only two packages: `test/lib/host-cordis.mjs:31-43` (`PACKAGES = ['cordis','cosmokit']`), `:82-102` (`extractRuntime`). Consequence: the requirement's "extract the host's cordis runtime from the installed app.asar, load the installed plugin in a container" is satisfiable only with the host's own loader (`cordis-plugin-loader` + `dsh-plugin-manager` + `dsh-app-boot`), which this round did not run; until it is run, the composition of the plugin against the real host remains unproven — by the bundle's tests and by this round alike.

**F-2 (Material) — the plugin registers its command and its three tools *outside* its declared `inject` list, and degrades silently when the service is missing.**
Evidence: `index.js:49` declares `export const inject = ['systemPrompt', 'agents', 'skills']`; the command is registered through `registerWhenAvailable(ctx, 'commands', 'swarm-command', registerCommand)` (`index.js:1793`), and the three tools through `registerWhenAvailable(ctx, ['tools', service], definition.name, …)` (`index.js:1683-1702`, service map `SWARM_TOOL_SERVICES = { swarm_worktree: 'worktrees', swarm_task: 'agentTeams', swarm_child: 'subagents' }` at `index.js:883-887`); `registerWhenAvailable` (`index.js:941-958`) uses `ctx.inject(services, fiber)` when available and otherwise registers only if every wanted service is present, and the optional-service helper `optionalService(ctx, key)` (`index.js:900`) returns `undefined` when the service is absent — the failure path returns `undefined` and reports nothing. Consequence: if the host does not make `commands` / `tools` / `worktrees` / `agentTeams` / `subagents` visible in the plugin's scope, the `/swarm` command and the three swarm tools simply never appear, with no refusal and no error. This round cannot show that failure (the host never evaluated it), but this is exactly the silent-degradation path the campaign is looking for, and it should be settled against the host's loader.

**F-3 (Non-blocking) — the harness's own service-presence probe is timing-sensitive.**
Evidence: in the same run, `service 'subagents' in ctx.registry: false` was printed by the presence probe, while the final registry walk of the same container reported `distinct names: root, , activationOwner, TypeError, agents, skills, Error, commands, subagents`. Consequence: an assertion built on a single walk can flip between runs; any registry assertion needs a settled wait or a subscription rather than a poll.

**F-4 (Non-blocking) — the installed copy under test has changed since the campaign pinned it.**
Evidence: `installed-files 168`, `installed-digest 85E49DAB0401EB0B80A5E11871D2AC88FC4F0CAC533CA4B37B7B6CED5EF05F65`, against the campaign's pin `8D09EFAC648754340886756464061441D6A29D2A931E715DEE3B79297C74D37E`; the installed `index.js` is 1794 lines now, where the earlier round measured 1701. The file count (168 vs 165) is recipe-independent, so the tree really grew; the digest values are only comparable if both sides used the same recipe. Consequence: the campaign's installed-copy pin must be re-pinned before any tree comparison is meaningful.

**F-5 (Non-blocking) — the client slot cannot be asserted in a cordis container.**
Evidence: the two slot registrations live in the browser half (`client.js:138`, `client.js:141`) and target the browser-side `slots` service (`dsh-client-ui-renderer/lib/client.js:1348`, `:1368`); the host cordis runtime hosts the node half, not the browser half. Consequence: the "client slot" acceptance item is asserted statically here (two `ctx.slots.inject('` occurrences in code) and is UNVERIFIED at runtime.

## 5. Not covered

- The host's **loader** path (`@deepseek-ai/cordis-plugin-loader`, `@deepseek-ai/dsh-plugin-manager`, `@deepseek-ai/dsh-app-boot`, all present in the container) was not run: no service was installed through it, so **no host refusal** was recorded — nothing was offered to the host to refuse.
- The plugin's 10 skills, 3 tools, 1 `/swarm` command and 1 `swarm-workflow:swarm` section were never observed in any host registry; every such assertion is UNVERIFIED.
- The browser half (client slots) was not composed.
- The host's own rejection behaviour (duplicate skill name, invalid command name, a tool without the required `output { schema, render }`) is unexercised.
- Target-list items read: installed `index.js`, `client.js`, `cordis.patch.yml`, `package.json`, `test/lib/host-cordis.mjs`, `test/lib/asar.mjs`, and inside the packed `app.asar`: `cordis` + `cosmokit` + the 88-package closure, the eight service packages' service declarations, and the host's `slots` service.
- The scratch tree `%TEMP%\dsh-round-e\` was deleted (`scratch-exists=False`); the reference tree still shows only `?? .agents/`; the canonical repository is clean at `f301fe05eecf69b41913efe00b6f3a33b1c2af1b`.

## 6. Requirement id and task id

- **Requirement: V2-05** — `.agents/requirements/campaign-2.md:77-87` (durable copy; cited as **task-65**).
- **Verdict: NOT MET** (0 Blocking / 2 Material / 3 Non-blocking).
- **Threshold that ended the investigation: budget reached** — the round's tool-call budget was consumed by the diagnosis of the container failure; the target list was not exhausted (the host's loader path was left unread) and the verdict for the container-dependent criteria could not be established.
