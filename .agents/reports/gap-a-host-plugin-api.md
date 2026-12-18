# Gap lane A — what a DSH plugin package can register (host code, `file:line`)

**Requirement:** `task-53` / C-01 — "The host's plugin-facing registration surface is enumerated from the host's own code, with `file:line` evidence: which packages let a plugin register model-facing tools, human slash commands, agent skills, system-prompt passages, client modules, host patches, and settings; and which `package.json.dsh` manifest fields enable each of them." (durable copy `.agents/requirements/dsh-capability-gap.md:35-41`).
**Work item:** `dsh-capability-gap`. **Lane:** A (read-only investigation). **Report:** `.agents/reports/gap-a-host-plugin-api.md`.

---

## 0. Subject, method, evidence level

* **Subject:** the host's own code inside the packed container `D:\software\dsh\resources\app.asar` (182,766,714 B, 18,234 entries), at `dsh/node_modules/@deepseek-ai/<pkg>/`. 307 scoped `@deepseek-ai` packages.
* **Extraction:** the bundle's own reader `D:\project\dsh-plugins\dsh-swarm-workflow\test\lib\asar.mjs` — `readAsarHeader(asarPath)` → `{header, base}` (`test/lib/asar.mjs:32-41`), `extractAsarTree(asarPath, header, base, sourcePath, destDir)` (`test/lib/asar.mjs:77-102`; `sourcePath` is relative to the container root, e.g. `dsh/node_modules/@deepseek-ai/dsh-tools`). Extraction went to `%TEMP%\dsh-gap-a\` only, and that directory was deleted before this report was written (proof in §7).
* **Container sweep** (every file of the container read in place, 18 literals): `package.json.dsh` → 1 hit, and it is a *description string* (`dsh/node_modules/@deepseek-ai/dsh-package-manifest/package.json:3`); `cordis.patch` → 197 hit lines; `toolName` → 395; `commandName` → 14 (all unrelated: `dsh-client-ui-conversation/lib/client.js:19165`, `dsh-session-log-export/lib/client.js:288-289`, `commander/lib/command.js`); `systemPrompt` → 295; `webPlugins` → 2; `clientModule` → 5; `dsh.client` → 64; `dsh.bundle` → 29; **`dsh.settings`, `dsh.tools`, `dsh.commands`, `dsh.skills`, `dsh.prompt`, `dsh.patch`, `dsh.host`, `dsh.inject` → 0 hits each.**
* **Evidence level is marked per row.** `CODE` = I read the line in the host's source. `[DESCRIPTION]` = only a package README/description states it; I did not find the implementing code. This distinction is kept because the shared constraint in `.agents/requirements/dsh-capability-gap.md:90-100` forbids claiming a host capability from a description alone.
* **Logged target-set change (one):** the frozen target list does not contain the launcher. To answer "which manifest fields the launcher reads vs. ignores" — the explicit acceptance criterion — I additionally read `@deepseek-ai/dsh-app-boot` and `@deepseek-ai/dsh-plugin-manager`, plus `@deepseek-ai/dsh-settings` and `@deepseek-ai/dsh-client-ui-settings` for the settings row. That is the only widening of the target list.
* **Nothing was executed against a live DSH session.** Every claim below is a claim about code.

---

## 1. Verdict

**C-01 — MET.**

| Acceptance criterion | Verdict | The one thing that proves it |
|---|---|---|
| Every registration point reported with host package + `file:line` + registration key + what a plugin must provide | **MET** | §2 lists 8 registration kinds; each row names package, file:line, the exact call the plugin makes, and the payload it must supply |
| The `package.json.dsh` field list complete for the packages read, each with `file:line` | **MET** | §3: the launcher reads `dsh.bundle.patch` (`dsh-app-boot/lib/index.js:513-519`), `dsh.client.{platform,inject,immediately}` (`dsh-client-modules/lib/index.js:58-74`), `engines.dsh` (`dsh-app-boot/lib/index.js:280-284`); `dsh.profile.bundles` (`dsh-plugin-manager/lib/index.js:327`) is the profile's own key; 8 other `dsh.*` names exist nowhere in the container |
| Claims rest on code read, not on a package description | **MET** | 6 of the 8 registration kinds are `CODE`-backed; the 2 description-only items are labelled `[DESCRIPTION]` in place (client-module contents; the browser settings registration key) |
| Which target-list items were not covered, and which threshold ended the investigation | **MET** | §7: all 7 target-list items covered; 7 named sub-items unverified, each with its reason; the threshold was **verdict established** (§2.2.1), not budget |

**Finding count: 0 blocking / 0 material / 3 non-blocking.** The three non-blocking findings (§6) are gaps in what the host itself offers — they are the interesting part of the answer, not defects in the bundle.

---

## 2. Registration points (FACTS)

### 2.1 Model-facing tool — `@deepseek-ai/dsh-tools`

* **Service:** `ctx.tools` — `dsh/node_modules/@deepseek-ai/dsh-tools/lib/index.js:2798` (`super(ctx, "tools")`); the type mirror is `dsh-tools/lib/types/index.js:254`.
* **Registration key:** `ctx.tools.register(definition)` — `dsh-tools/lib/index.js:2970`; the definition is inserted into the layer at `dsh-tools/lib/index.js:2978` (`layer.tools.insert(name, definition)`).
* **What a plugin must provide:** a definition carrying `name` (`dsh-tools/lib/index.js:2971`), `description`, `parameters` and `execute` (projected at `dsh-tools/lib/index.js:853-866`; the type at `dsh-tools/lib/types/schema.js:300-315`), a **required** `output: { schema, render, presentationMeta? }` — `dsh-tools/lib/index.js:2973` throws ``tool "${name}" must declare output { schema, render, presentationMeta? }`` — and optionally `timeoutMs` (positive, finite: `dsh-tools/lib/index.js:2975-2976`). The name `run_code` is reserved (`dsh-tools/lib/index.js:2977`). The `parameters` spec is converted to JSON Schema by `parameterSchemaSpecToJsonSchema` (`dsh-tools/lib/types/schema.js:295`, `dsh-tools/lib/index.js:848`).
* **Adjacent host API:** `ctx.tools.restrict({ allow, deny })` (`dsh-tools/lib/index.js:2987`); `ctx.tools.guard(...)` and the `ToolDefinition` fields `finalizeContent` / `timeoutMs` are `[DESCRIPTION]` (`dsh-tools/README.md:89`, `dsh-tools/README.md:109`).
* **The bundle already uses this seam:** `D:\project\dsh-plugins\dsh-swarm-workflow\index.js:1181` (`name: 'swarm_worktree'`), `:1184` (`parameters`), `:1192` (`output`), `:1204` (`render`), `:1208` (`execute`); `:1237` (`swarm_task`), `:1356` (`swarm_child`).

### 2.2 Human slash command — `@deepseek-ai/dsh-commands`

* **Service:** `ctx.commands` — `dsh/node_modules/@deepseek-ai/dsh-commands/lib/index.js:259` (`super(ctx, "commands")`); type mirror `dsh-commands/lib/types/index.js:228`.
* **Registration key:** `ctx.commands.register(definition)` — `dsh-commands/lib/index.js:266-268`.
* **What a plugin must provide:** `name` (`dsh-commands/lib/index.js:167`; the name pattern is `const COMMAND_NAME = /^[a-z][a-z0-9_-]*$/u` — `dsh-commands/lib/types/index.js:47`), `description` (`:168`), `handler` (`:171`), and optionally `input` (`dsh-commands/lib/index.js:179`: `...normalized.input === void 0 ? {} : { input: normalized.input }`) and `definitionId` (`dsh-commands/lib/typert.host.js:305`).
* **The bundle already uses this seam:** `D:\project\dsh-plugins\dsh-swarm-workflow\index.js:1700-1704` (`name`, `description`, `input`, `handler`).

### 2.3 Agent skill — `@deepseek-ai/dsh-skill` (+ `@deepseek-ai/dsh-skill-filesystem`)

* **Service:** `ctx.skills` — `dsh/node_modules/@deepseek-ai/dsh-skill/lib/index.js:132` (`super(ctx, "skills")`).
* **Registration keys:** `ctx.skills.register(skill)` — `dsh-skill/lib/index.js:193` (validated by `validateRuntimeSkill` at `:194`; a duplicate same-name runtime entry warns and returns a no-op disposer at `:197-200`; defaults `invocation: { modelInvocable: true, userInvocable: true }` at `:203-206` and `provider: RUNTIME_PROVIDER` at `:207`); and `ctx.skills.registerProvider(create)` — `dsh-skill/lib/index.js:147`, which is how a *source* of skills is attached.
* **What a plugin must provide:** `name`, `description`, `content` — the model-facing wrapper `<skill_content name="…">` is built at `dsh-skill/lib/index.js:60-68` — and optionally `invocation.modelInvocable` / `invocation.userInvocable` (`dsh-skill/lib/index.js:34-46`).
* **Shipping skills from inside the bundle:** `@deepseek-ai/dsh-skill-filesystem` registers the filesystem provider on `ctx.skills` (`dsh-skill-filesystem/lib/index.js:47`) and its configuration carries `bundledSkillDir` (`dsh-skill-filesystem/lib/index.js:42`) and `customSkillDirs` (`:67`) — i.e. a plugin can ship skills in a directory it owns and the host will discover them.
* **The bundle already uses this seam:** `D:\project\dsh-plugins\dsh-swarm-workflow\index.js:1592-1600` (`name`, `description`, `content`, `source`).

### 2.4 System-prompt passage — `@deepseek-ai/dsh-system-prompt`

* **Service:** `ctx.systemPrompt` — `dsh/node_modules/@deepseek-ai/dsh-system-prompt/lib/index.js:226` (`super(ctx, "systemPrompt")`).
* **Registration keys:** `ctx.systemPrompt.section({ name, order, text })` — `dsh-system-prompt/lib/index.js:253-255` (the `order` must be finite, `:254`; a scoped section shadows a global one; a duplicate name *in one layer* throws, `:203`); `ctx.systemPrompt.context(...)` — `:279-281`; `ctx.systemPrompt.variable(name, provider)` — `:310-312`.
* **Ordering (what a plugin must cooperate with):** `getSectionOrder(name)` — `dsh-system-prompt/lib/index.js:262-264` — resolves the centrally owned numeric order from `SECTION_ORDERS`; the host's own sections use it at `dsh-system-prompt/lib/index.js:228-242` (harness identity, persona prefix/suffix). A plugin that wants a deterministic position must pick an `order` the central table does not already own, and a name no other layer uses.
* **Service configuration knobs (host-side):** `includeHarnessIdentity`, `includeRuntimeContext`, `personaPrefix`, `personaSuffix`, `toolOrder` — `dsh-system-prompt/lib/index.js:214-219`.

### 2.5 Client module — `@deepseek-ai/dsh-client-modules`

* **Browser half:** service `ctx.modules` — `dsh/node_modules/@deepseek-ai/dsh-client-modules/lib/client.js:1003` (`ctx.reflect.provide("modules", modules)`); registration `register(registration)` — `dsh-client-modules/lib/client.js:702`.
* **Node half:** service `ctx.clientModules` — `dsh-client-modules/lib/index.js:536` (`super(ctx, "clientModules")`); this is the side that composes the `window.__DSH_BOOT__` entry graph and notifies the browser half (`dsh-client-modules/lib/index.js:112`).
* **What a plugin must provide:** the package's own `dsh.client` manifest declaration (parsed in code — §3) and a browser entry module. The *contents* of a module registration are `[DESCRIPTION]` (`dsh-client-modules/README.md:68`).
* **Manifest parser (code):** `dsh-client-modules/lib/index.js:58-74` — `dsh.client.platform` must be a string (`:66`), `dsh.client.inject` is an optional string array (`:67`), `dsh.client.immediately` is an optional boolean (`:69`); the normalized declaration keeps exactly platform/inject/immediately (`:71-74`). The same parser is mirrored in the browser half at `dsh-client-modules/lib/client.js:57-73`.
* **The host's own example manifest:** `dsh-client-modules/package.json:31-33` — `"dsh": { "client": { "platform": "web", "inject": [], "immediately": true } }`.

### 2.6 Host patch (how a plugin's host half is inserted) — launcher code

* **Manifest field:** `dsh.bundle.patch` — the launcher's own doc string, `dsh/node_modules/@deepseek-ai/dsh-app-boot/lib/index.js:513`: *"@param bundle - the bundle's `dsh.bundle` declaration, as read from package.json."*; the validation at `dsh-app-boot/lib/index.js:519`: `if (!Array.isArray(declared) || !declared.every((file) => typeof file === "string")) throw new Error("dsh.bundle.patch must be a file path or a list of file paths");`
* **Reader:** `dsh/node_modules/@deepseek-ai/dsh-plugin-manager/lib/index.js:311-313` — `bundleManifest(name, dir, anchor)` reads `manifest.dsh?.bundle?.patch`; the patch paths are composed by `bundlePatchPaths` / `composeEntries` imported from `@deepseek-ai/dsh-host-plugin-inventory` (`dsh-plugin-manager/lib/index.js:10`).
* **What a plugin must provide:** a package whose `package.json` declares `dsh.bundle.patch` (one YAML patch file, or an ordered list applied as one bundle layer) and that patch file itself. The bundle's own patch is three lines: `D:\project\dsh-plugins\dsh-swarm-workflow\cordis.patch.yml` — `- insert:` / `- id: swarm-workflow` / `  name: 'dsh-swarm-workflow'`.
* **The patch grammar is `[DESCRIPTION]`** — `dsh/node_modules/@deepseek-ai/dsh-agent-preset/skills/cordis-plugin-development/references/host-plugin.md:3`: *"A bundle is a package whose `package.json` declares `dsh.bundle.patch`; the YAML patch inserts plugin entries."* The loader that parses that YAML was not read (§7).

### 2.7 Settings — `@deepseek-ai/dsh-settings` (host half) + `@deepseek-ai/dsh-client-ui-settings` (browser half)

**There is no plugin-registered "settings section" API.** This is the one registration kind in C-01 whose answer is "this kind does not exist as a registry"; what exists instead is a plugin-declared configuration schema:

* **The plugin's own config schema is the input.** `dsh-settings/lib/index.js:119` — *"@param schema The plugin's Config schema."*; `:92` — *"Derive editable forms and plain values from plugin Config schemas."* The host half of a plugin therefore declares a schemastery schema itself, e.g. `const Config = z.object({ enabled: DeveloperToolsSettingsFields["enabled"].volatile() })` — `dsh/node_modules/@deepseek-ai/dsh-client-ui-settings/lib/index.js:10`.
* **The host turns that schema into an editable form.** `dsh-settings/lib/index.js:103` (`plainSchema`), `:122` (`volatileForm` — *"Select fields whose nearest volatile ancestor makes them editable without remounting"*, `:118-123`), `:97` (`plainConfig`), `:161` — *"Config-schema projection and form edits over Cordis profile patches."* — with `SettingsConflictError` (`:163`) guarding a write against a changed configuration.
* **The browser half publishes them as named namespaces.** `dsh-client-ui-settings/lib/index.js:15` — `ctx.inject(["settings"], (child) => { … })`; the namespace API (`ctx.configForms.get(entryId)`, `ctx.configForms.developerTools`) is `[DESCRIPTION]` (`dsh-client-ui-settings/README.md:32`, `:34`), and the cross-plugin registration key `ctx.configForms.whileServed(namespaces, register)` is `[DESCRIPTION]` (`dsh-client-ui-settings/README.zh.md:40`).
* **Proof that no settings registry exists:** 0 container hits for `dsh.settings` (§0 sweep); `dsh-settings/lib/index.js` contains no `super(ctx, …)` service declaration and no `register(` — its exports are the schema/secret helpers (`redactSecrets` `:73`, `plainConfig` `:97`, `plainSchema` `:103`, `volatileForm` `:122`); `dsh-client-ui-settings/lib/index.js` matches none of `super(ctx|register|Service|section|panel|slot`.

### 2.8 Dynamic dual-half package (an additional, code-backed seam) — `@deepseek-ai/dsh-cordis-host-runner` + `@deepseek-ai/dsh-cordis-client-runner`

* **Service:** `ctx.dynamicCordisRunner` — `dsh/node_modules/@deepseek-ai/dsh-cordis-host-runner/lib/index.js:1585`; `define(request)` — `dsh-cordis-host-runner/lib/index.js:1595`, which requires `name`, `purpose` and `code.host` and/or `code.client` (`:1596-1600`).
* **A dynamic package registers tools through the normal registry:** `return ctx.tools.register(tool)` — `dsh-cordis-host-runner/lib/index.js:541-543` (guarded by `assertDynamicTool`, `:542`); the sandbox's verb set is `CTX_VERBS` (`:550-560`: effect, on, once, provide, timeout, interval, setTimeout, setInterval, throttle, debounce).
* **Browser half:** `register(registration)` — `dsh-cordis-client-runner/lib/client.js:1005`; `slots.register(options, component)` needs an options object with a `name` (`dsh-cordis-client-runner/lib/client.js:258`); `ctx.serviceName` access is gated by the fiber's `inject` declaration (`:323`).

---

## 3. The `package.json.dsh` manifest (FACTS)

### 3.1 What the host actually reads (code)

| Manifest field | Read at | What the reader does | Enables |
|---|---|---|---|
| `dsh.bundle.patch` | `dsh-app-boot/lib/index.js:513`, `:519`; `dsh-plugin-manager/lib/index.js:311-313` | one file path or an ordered list of file paths; anything else throws `dsh.bundle.patch must be a file path or a list of file paths` | the plugin's **host half** is inserted as a bundle layer (§2.6) |
| `dsh.client.platform` | `dsh-client-modules/lib/index.js:66` (mirrored `lib/client.js:57-73`) | must be a string; the normalized declaration keeps it | the plugin's **browser half** is loaded for that platform |
| `dsh.client.inject` | `dsh-client-modules/lib/index.js:67` | optional string array — packages to inject ahead of this one | activation order inside the browser half |
| `dsh.client.immediately` | `dsh-client-modules/lib/index.js:69` | optional boolean | whether the browser half activates immediately |
| `engines.dsh` | `dsh-app-boot/lib/index.js:252` (doc), `:280-284` (check), `:301-304` | must be a string SemVer range; *"An own `engines.dsh` range decides alone and peerDependencies are ignored"*; peers count only for `@deepseek-ai/dsh` and `@deepseek-ai/dsh-*` (`:291`) | the host refuses to load an incompatible plugin (`dsh-app-boot/lib/index.js:335`) |
| `dsh.profile.bundles` | `dsh-plugin-manager/lib/index.js:327` (`manifest.dsh?.profile?.bundles ?? []`) | the **profile's** list of bundles | which bundles the profile loads — a host/profile key, not a plugin's |
| `name`, `version` | `dsh-package-manifest/README.md:30-57` `[DESCRIPTION]` | the base manifest identity | the loader refuses a manifest without them |

### 3.2 What exists in the type package but that no code I read enforces

`@deepseek-ai/dsh-package-manifest` ships **no implementation in the container**: `dsh-package-manifest/lib/index.js` is 11 bytes and the package has no `lib/types/*.d.ts` in the asar. Its `README.md:30-57` is therefore the only schema text, and it is `[DESCRIPTION]`: `DshPackageManifest` (required `name`/`version`), `DshManifest` = the public fields under `dsh`, `DshClientManifest`, `DshBundleManifest.patch` (one path or an ordered list, applied as one bundle layer), `dsh.manifestVersion` (declared `1`, `README.md:57`), `engines.dsh` (SemVer range), *"optional fields are NOT defaulted by readers"*, and `PluginLocalizedMeta` (display title/description/icon, `README.md:55`).

**A note on the file name:** the literal `package.json.dsh` occurs exactly once in the whole container — `dsh-package-manifest/package.json:3`, a description string. No loader special-cases a file of that name: the launchers read the **`dsh` key of `package.json`** (`dsh-app-boot/lib/index.js:513` — *"as read from package.json"*; `dsh-plugin-manager/lib/index.js:311-313` — `readProfileManifest("dsh", …)`). So `package.json.dsh` is a *type name*, and the field actually read is `package.json → "dsh" → …`.

### 3.3 Fields that do not exist

`dsh.settings`, `dsh.tools`, `dsh.commands`, `dsh.skills`, `dsh.prompt`, `dsh.patch`, `dsh.host`, `dsh.inject` — **0 hits each** in the container (§0). There is no manifest switch for tools, commands, skills or prompt passages: those four kinds are registered **in code** (§2.1-2.4), not declared in the manifest.

### 3.4 The bundle's own manifest (what the swarm plugin already uses)

`D:\project\dsh-plugins\dsh-swarm-workflow\package.json:22-29`:

```json
"dsh": { "bundle": { "patch": "./cordis.patch.yml" }, "client": { "platform": "web", "immediately": true, "inject": ["@deepseek-ai/dsh-client-ui-conversation"] } }
```

It uses exactly the three manifest surfaces the launcher parses (§3.1): `bundle.patch` + `client.{platform,immediately,inject}`. It declares **no** `engines.dsh` — so the peer-dependency rule (`dsh-app-boot/lib/index.js:291`) applies instead — and **no** `manifestVersion`.

---

## 4. PROPOSALS (not facts — my reading of what the swarm plugin should do with §2/§3)

* **P-1 — the model-facing seam is already the right one.** Everything a Jcode-style `swarm` tool family needs exists as `ctx.tools.register` (§2.1). The plugin already registers three tools that way (`index.js:1181`, `:1237`, `:1356`); adding a DSH-native surface means adding a `ctx.tools.register` call, not a new host mechanism.
* **P-2 — system-prompt contribution should use `ctx.systemPrompt.section`, not string surgery.** The host owns the central order table (`getSectionOrder`, `dsh-system-prompt/lib/index.js:262-264`); a plugin that wants a deterministic slot must pick an `order` the table does not own and a section `name` no other layer uses (a duplicate in one layer throws, `:203`).
* **P-3 — the human command seam is first-class.** `ctx.commands.register` (§2.2) is the native replacement for a hand-rolled slash command; the plugin already uses it (`index.js:1700-1704`). A `/swarm`-style human command needs nothing more.
* **P-4 — skills are the native carrier for the craft guidance.** `ctx.skills.register` / `registerProvider` plus `bundledSkillDir` (§2.3) means the plugin can ship its nine craft skills as bundled directories and let the host discover them, instead of installing files into `~/.dsh`.
* **P-5 — for configuration, declare a `static Config` schema and mark live fields `.volatile()`.** There is no settings-section registry to join (§2.7); the host's own settings plugin does exactly this (`dsh-client-ui-settings/lib/index.js:10`), and `volatileForm` (`dsh-settings/lib/index.js:122`) turns volatile fields into the editable form.
* **P-6 — the dynamic-package seam is available but heavier.** `ctx.dynamicCordisRunner.define` (§2.8) would let the plugin define a sandboxed package whose code registers tools through `ctx.tools` (`dsh-cordis-host-runner/lib/index.js:541-543`). Worth it only for the surfaces that need process-level control the plugin currently implements itself; it adds a lifecycle/guard surface to reason about.
* **P-7 — add `engines.dsh` to the plugin manifest.** The launcher supports it (`dsh-app-boot/lib/index.js:280-284`) and it decides compatibility alone (`:301-304`); the bundle currently declares none, so it falls back to peer-dependency rules (`:291`).

---

## 5. Cross-check: the host's own packages as users of these APIs

The same registration keys appear in the host's own packages, which is how I know they are the real seams rather than dead code: `dsh-tools` publishes `ctx.tools` (`lib/index.js:2798`), `dsh-commands` publishes `ctx.commands` (`lib/index.js:259`), `dsh-skill` publishes `ctx.skills` (`lib/index.js:132`), `dsh-system-prompt` publishes `ctx.systemPrompt` (`lib/index.js:226`), `dsh-client-modules` publishes `ctx.clientModules` (`lib/index.js:536`) and `ctx.modules` (`lib/client.js:1003`), `dsh-cordis-host-runner` publishes `ctx.dynamicCordisRunner` (`lib/index.js:1585`). The API catalog the host ships lists `clientModules` as a service (`dsh/node_modules/@deepseek-ai/dsh-tool-cordis/lib/types/api-catalog.js:523`).

---

## 6. Findings

| # | Severity | Finding | Evidence | Consequence for the swarm plugin |
|---|---|---|---|---|
| F-1 | non-blocking | **There is no plugin-facing "settings section" registry.** DSH exposes no `dsh.settings` manifest field, no `ctx.settings.register(...)`, and no settings-section API in the host or the client settings packages. Configuration reaches a plugin only through the plugin's own schemastery `Config` schema, which the host projects into editable forms. | 0 container hits for `dsh.settings` (§0); `dsh-settings/lib/index.js` has no service declaration or `register(` (exports are `redactSecrets` `:73`, `plainConfig` `:97`, `plainSchema` `:103`, `volatileForm` `:122`); `dsh-client-ui-settings/lib/index.js` matches none of `super(ctx|register|Service|section|panel|slot`; the Config→form path is `dsh-settings/lib/index.js:103`/`:122` + `dsh-client-ui-settings/lib/index.js:10` | A plugin that expected to *add a settings section* will find no such API; the supported shape is "declare your own schema, mark the live fields volatile" (P-5). Any design that promises a settings section to the user needs a different mechanism (e.g. a client module rendering its own page). |
| F-2 | non-blocking | **The manifest schema package ships no code.** `@deepseek-ai/dsh-package-manifest` has a 11-byte `lib/index.js` and no `lib/types/*.d.ts` in the container, so the authoritative field list had to be recovered from the launchers that read `package.json → dsh`. | `dsh-package-manifest/lib/index.js` (11 B); no `lib/types/*.d.ts` under that package in the asar; `dsh-app-boot/lib/index.js:513`; `dsh-plugin-manager/lib/index.js:311-313` | `manifestVersion`, `PluginLocalizedMeta` and the "optional fields are not defaulted" rule exist only as `[DESCRIPTION]` (§3.2). A plugin author cannot rely on the type package to tell them what the launcher enforces. |
| F-3 | non-blocking | **The browser-side settings registration key and the settings extension points are undocumented at code level.** `ctx.configForms.whileServed(namespaces, register)` and the standard extension points (settings frames, pages, title-bar actions, plugin tabs, onboarding) appear only in the package READMEs; the implementing code in `dsh-client-ui-settings/lib/client.js` (57,756 B) was read by grep only. | `dsh-client-ui-settings/README.zh.md:40`; `dsh-client-ui-settings/README.md:32`, `:34`; `dsh-client-ui-settings/lib/index.js:1-15` (code read) | Treat the browser settings API as **UNVERIFIED** until `lib/client.js` is read line by line; a lane that builds on it without that read may find a different key. |

---

## 7. Commands run (verbatim)

```
# 1. extract the nine target packages from the packed container (scratch only)
node %TEMP%\dsh-gap-a\gap-a.mjs
#    -> %TEMP%\dsh-gap-a\pkg\<pkg>\  + listing.txt (file lists) + run1.txt (every package.json)

# 2. whole-container sweep for the registration literals (reads every entry in place)
node %TEMP%\dsh-gap-a\sweep.mjs
#    -> %TEMP%\dsh-gap-a\sweep.txt (190,531 B) + sweep-run.txt (counts)

# 3. per-package greps for the API names
node %TEMP%\dsh-gap-a\scan.mjs
#    -> %TEMP%\dsh-gap-a\scan.txt (90 lines)

# 4. the launcher window + the manifest-field greps (PowerShell 5.1)
$lines = Get-Content -LiteralPath "$env:TEMP\dsh-gap-a\pkg2\dsh-app-boot\lib\index.js"
for ($i=495; $i -le 545; $i++) { "{0}:{1}: {2}" -f 'index.js', $i, $lines[$i-1] }
Select-String -LiteralPath <file> -Pattern 'manifestVersion|engines|\bdsh\b|readManifest' | Select-Object -First 20
Select-String -LiteralPath <file> -Pattern 'super\(ctx|register|Service|section|schema|panel' | Select-Object -First 18
#    -> %TEMP%\dsh-gap-a\win.txt, win2.txt, win2b.txt

# 5. the settings seam (the one licensed targeted read)
Get-ChildItem -LiteralPath "$env:TEMP\dsh-gap-a\pkg2\dsh-settings" -Recurse -File
Get-Content -LiteralPath "$env:TEMP\dsh-gap-a\pkg2\dsh-settings\lib\index.js" | Select-Object -First 135
Select-String -LiteralPath <file> -Pattern 'register|schema|Config|form|panel|slot|settings' | Select-Object -First 8
#    -> %TEMP%\dsh-gap-a\win3.txt (218 lines)

# 6. cleanup + the three-tree proof
Remove-Item -LiteralPath "$env:TEMP\dsh-gap-a" -Recurse -Force        # -> Test-Path: False
Get-FileHash -Algorithm SHA256 <installed files>
git -C D:\project\dsh-plugins\dsh-swarm-workflow status --porcelain  # -> ?? .agents/
git -C D:\project\lazible-jcode status --porcelain                    # -> (empty)
git -C D:\project\lazible-jcode rev-parse HEAD                         # -> f301fe05eecf69b41913efe00b6f3a33b1c2af1b
```

**Three-tree proof after the work:**

| Tree | Result |
|---|---|
| Installed copy `C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow` | the sorted `rel|len|sha256` manifest (relative paths with `/`, sorted, LF-joined, no trailing newline, uppercase hex) hashes to `8D09EFAC648754340886756464061441D6A29D2A931E715DEE3B79297C74D37E` — **exactly the value pinned in `.agents/requirements/dsh-capability-gap.md:28`**. 165 files. Spot checks: `runtime-note.md` = `E0B166C2E4C25FCA6E479BE8C693DD93E74CD2B68E0785DF8087D634E2AFFFA4`, `index.js` = `31584C56560E8FDF34B6FC2E3F77D19C843ACE8789AC0C4BE6EB97CD09758D56`, `package.json` = `36BEDAE1AB0428F0AB3CF995CD4DBE26AF32CE114CE1F1D95C728B3130BED036`, `cordis.patch.yml` = `C37E72ECA4D33A6D1B50360F292BEF554BAC8B78C22EAD2235C8FE657868DF34` — all unchanged from the values recorded before this lane started. |
| Bundle `D:\project\dsh-plugins\dsh-swarm-workflow` | `git status --porcelain` → `?? .agents/` only (no tracked file modified; this report is inside the untracked `.agents/`). |
| Canonical `D:\project\lazible-jcode` | `git status --porcelain` → empty; HEAD `f301fe05eecf69b41913efe00b6f3a33b1c2af1b`. |

Scratch `%TEMP%\dsh-gap-a\` was deleted (`Test-Path` → `False`). No file outside `.agents/reports/` was created or modified; no git write operation was run; no commit was made.

---

## 8. Not covered, unverified, and the threshold

**Target-list coverage:** all seven frozen items were read — `dsh-tools` ✓, `dsh-commands` ✓, `dsh-skill` + `dsh-skill-filesystem` ✓, `dsh-system-prompt` ✓, `dsh-client-modules` ✓, `dsh-package-manifest` ✓ (it has no code — §3.2), `dsh-cordis-host-runner` + `dsh-cordis-client-runner` ✓. Plus the one logged widening: `dsh-app-boot` and `dsh-plugin-manager` (the launcher, needed for the manifest-field criterion) and `dsh-settings` + `dsh-client-ui-settings` (needed for the settings row).

**Named sub-items NOT covered (each with its reason):**

1. `dsh-package-manifest`'s **type declarations** — the container contains no `.d.ts` for it and its `lib/index.js` is 11 bytes; there is nothing further to read. The type-level field list is `[DESCRIPTION]` only.
2. `dsh-client-ui-settings/lib/client.js` (57,756 B) — the browser-side settings implementation (`ctx.configForms` namespace registry, the settings slot-type contract, the extension points) was read by grep, not line by line. UNVERIFIED at code level.
3. `dsh-settings/lib/index.js` beyond lines 1-135 (22,636 B total) — the service class body and the write path (`SettingsConflictError` at `:163`) were seen only as a declaration.
4. `@deepseek-ai/dsh-host-plugin-inventory` — the package that turns patch paths into entries (`dsh-plugin-manager/lib/index.js:10`) was not read; the `cordis.patch.yml` **grammar** (the `insert:`/`replace:` vocabulary) therefore rests on the host's skill documentation, not on code.
5. The host's `cordis.patch` **loader** — not read; only the manifest-field validation on the plugin side was verified.
6. `ctx.tools.guard(...)`, `finalizeContent` — README-level only (`dsh-tools/README.md:89`, `:109`).
7. The MCP path (a plugin serving tools over MCP) and any host API outside the seven packages — not in the target list, not investigated.

**Checks I could not perform, and why:**

* **No live registration was observed.** Nothing was loaded into a running DSH session; a claim such as "a `ctx.tools.register` call from a bundle reaches the model registry" was therefore not re-verified here. The bundle's own three registered tools are the observable evidence that the path works (`index.js:1181`, `:1237`, `:1356`).
* **The installed copy's manifest recipe is not spelled out in the requirement** (`rel|len|sha256` "sorted" — separator, sort key and trailing newline are unspecified). I searched 32 serializations (separator `/` vs `\`, sort by relative path vs by line, LF vs CRLF join, with/without a trailing newline, upper vs lower hex) and found exactly two that reproduce the pinned digest — both agreeing on `/`, LF, no trailing newline, uppercase hex, and differing only in whether the sort key is the relative path or the whole line (identical orderings here). AC-5 is therefore satisfied, with the recipe stated explicitly rather than assumed.
* **The host's own `dsh-config` package** does not exist in the container ("asar entry not found"), so any configuration surface it would have provided is absent from this host build.

**Threshold that ended the investigation: _verdict established_** — every registration kind named by C-01 now has a code-backed answer (and the one kind with no registry is answered as "no such registry exists; here is what exists instead"), which is the verdict-established condition in §2.2.1. The 35-call budget was **not** the binding constraint; the one licensed targeted read (the settings seam) closed the last open acceptance-criterion item.

---

## 9. Requirement id and task id

* **Requirement:** `task-53` — C-01, durable copy `D:\project\dsh-plugins\dsh-swarm-workflow\.agents\requirements\dsh-capability-gap.md:35-41`.
* **Task:** `task-53` (board), owner `policy-reviewer`.
* **Report:** `.agents/reports/gap-a-host-plugin-api.md` (this file; the lane's only write).
