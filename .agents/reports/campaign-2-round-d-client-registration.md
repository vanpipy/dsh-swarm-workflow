# Campaign 2 — round D: the client registration against the host's client API

**Requirement:** task-64 / V2-04 (durable copy: `.agents/requirements/campaign-2.md:65-75`)
**Board task:** task-64 (claimed, revision 2, in_progress at the time of writing)
**Round:** campaign 2, round D · **Lane:** client-lane · **Role:** Tester (read-only on every tree)

---

## 1. Verdict

**V2-04 — met.** The installed client half registers its board card the way the host
actually routes a tool card:

| the requirement's clause | verdict | evidence |
|---|---|---|
| the wire tool name is one the host knows | met | the host resolves a call's wire name and dispatches the keyed slot by it: `dsh-client-ui-tool/lib/client.js:1930-1933` (`callName`), `:1967-1972` (`renderSlot("tool.call.toolview", owner, { entryKey: toolName, … })`); the renderer matches a registration by `options.key === opts.entryKey`: `dsh-client-ui-renderer/lib/client.js:1178-1181` |
| the card is keyed so the host matches it | met | installed `client.js:138-140` registers `{ name: 'tool.call.toolview', key: 'swarm_task' }` into that slot; the bundle really registers a tool of that wire name (installed `index.js:874`, `:1291`) |
| the label is present | met | installed `client.js:141-144` carries `label: DOCK_LABEL` = `'Swarm'` (`client.js:36`) |
| the registration does not break the host's own registration contract | met | the host's own contract for the slot lists exactly one register option, `key`, and it is `required` (`dsh-cordis-client-runner/lib/client.js:6806-6811`); the plugin passes `name` + `key`, both of which the host's own 48 registrations use; `inject` is optional (46 of the host's 48 omit it) and `locale` is omitted deliberately (the plugin has no installed locale face — see F-04) |
| the check fails on a copy whose key is misspelled | met | negative proof §5.1 and §5.3, verbatim, exit 1 |

**One finding about the shipped check (F-01, Non-blocking):** the shipped suite does
fail on a wrong key, but one of its ten checks does not test what its label claims
(§4.2). The suite's overall verdict is correct; one check's *wording* is not.

---

## 2. Subject under test, environment, and what was read

| item | value |
|---|---|
| subject under test (read-only) | `C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow` (installed copy of commit `98b187a`; `client.js` 6503 B / 148 lines, mtime 2026-11-26 14:32:36) |
| reference tree (read-only) | `D:\project\dsh-plugins\dsh-swarm-workflow` |
| canonical repo (read-only) | `D:\project\lazible-jcode\config` — **not opened in this round; out of scope** |
| host under test | packed `D:\software\dsh\resources\app.asar`; read with the bundle's own reader `test/lib/asar.mjs` (`readAsarHeader`, `findPackageRoots`, `extractAsarTree`) |
| node | `D:\software\dsh\resources\runtime\primary-runtime\dependencies\node\bin\node.exe` (exists, used) |
| scratch (only place this round wrote) | `%TEMP%\dsh-campaign-2-round-d\` — the three probe scripts (`extract-host.mjs`, `host-shape.mjs`, `probe-client-registration.mjs`), the two mutated copies and the extracted host packages. The copies and the extracted packages were deleted at the end; the three probe scripts are left in place so the Lead can re-run this round's check (`node %TEMP%\dsh-campaign-2-round-d\probe-client-registration.mjs <installed bundle dir> <host tool client.js>`). |
| trees this round did NOT write | installed copy, reference tree, canonical repo, git state, `test/run.mjs` |

Extracted from the asar for this round (paths below are inside the asar at
`dsh/node_modules/@deepseek-ai/<pkg>/lib/client.js`):

- `dsh-client-ui-tool` — the tool-card routing and the host's own registrations
- `dsh-client-ui-renderer` — the keyed lookup
- `dsh-cordis-client-runner` — the host's slot contract (the catalog)

---

## 3. The host's client API (what the card must match)

**Routing chain, read from the host's source:**

1. `dsh-client-ui-tool/lib/client.js:1930-1933` — the wire name of a call:
   ```js
   function callName(call) {
     return call.phase === "result" ? call.block.call?.name ?? "" : call.block.name;
   }
   ```
2. `dsh-client-ui-tool/lib/client.js:1935-1958` — the owner props the host hands a
   tool view: `{ callId, toolName, ...call, openFile, cwd, home, loadImage,
   useDisclosure, inspect }`.
3. `dsh-client-ui-tool/lib/client.js:1967-1972` — the dispatch:
   ```js
   }) : renderSlot("tool.call.toolview", owner, {
     entryKey: toolName,
     fallback: (0, react_jsx_runtime.jsx)(GenericToolCard, { ...owner, t })
   })
   ```
   A keyed hit **replaces** the generic row (the host's own comment, `:91-95`).
4. `dsh-client-ui-renderer/lib/client.js:1178-1181` — the lookup:
   ```js
   if (spec.kind === "keyed") {
     const entry = host.entriesOfSlot(slotKey).find((e) => e.options.key === opts?.entryKey);
     if (!entry) return entries.some((e) => e.options.key === opts?.entryKey) ? deadCell() : …fallback…
   ```
   **The registration's `options.key` must equal the call's wire tool name.**
5. `dsh-client-ui-tool/lib/client.js:4610-4619` — the host's own **declaration** of the
   slot, inside its `conversation.chat.node` entry:
   ```js
   children: { "tool.call.toolview": { kind: "keyed", scope: "session" } },
   ```

**The slot's documented contract** — `dsh-cordis-client-runner/lib/client.js:6801-6811`:

- `kind: "keyed"` (`:6802`), `scope: "session"` (`:6803`)
- summary (`:6804`): *"Keyed Tool call view dispatched by wire Tool name."*
- doc (`:6805`): *"Any name is allowed, including tools registered by your package.
  Register with `key: '<tool name>'`; a typo never renders. Registering an occupied key
  replaces its view; unclaimed keys use the generic row. The owner supplies the call
  identity and running or settled node through explicit phase props."*
- `registerOptions` (`:6806-6811`): **one** option — `key`, `requirement: "required"`,
  `type: "string"` — *"Your cell key: the entry renders where the owner dispatches this
  exact key."*
- `ownerProps` (`:6812-6815`): `ToolCallCommonProps` (`useDisclosure`, `callId`,
  `toolName`, `cwd?`, `home?`, `openFile`, `loadImage`, `inspect?`) &
  `ToolCallPhaseProps` = `{ phase: 'preparing'|'start'|'result'; block }`.

**The host's own registrations of that slot** (measured, not recalled — see the probe
output in §5.4): **48** registrations into `tool.call.toolview`; **46** of them omit the
optional `inject` field; **2** carry it (`ask_user_question` at `:2422`, `todo_write`
at `:4542`). A third `inject` exists in the file, at `:4618`, but it belongs to the
host's `conversation.chat.node` entry that *declares* the slot — not to a toolview
registration. (48 registrations + 1 declaration is the "49 client registrations" of
the round brief.) The option names the host uses in those 48 registrations:
`children, hooks, inject, key, kind, locale, name, revealPanel, reviewPanel, scope,
todoHistory` — i.e. `name` + `key` are the only ones every one of them passes, and
`locale` is passed by all 48.

---

## 4. The installed plugin side

### 4.1 What the installed client registers

`C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow\client.js`

- `:36` — `const DOCK_LABEL = 'Swarm';`
- `:94-126` — `SwarmBoardCard(props)`: reads `props.block`, `props.phase`,
  `props.toolName`; renders "Swarm board", `<toolName> · <phase>`, the call's
  `argsRaw`, the tool's returned text, else "(the board returned nothing)" / "(running)".
- `:131-137` — the comment recording that `key` is the only required option and
  `inject` is optional and deliberately absent, with citations.
- `:138-140` — **the card registration**:
  ```js
  ctx.slots.inject('tool.call.toolview', () => ctx.slots.register({
    name: 'tool.call.toolview', key: 'swarm_task',
  }, SwarmBoardCard));
  ```
- `:141-144` — **the dock registration**:
  ```js
  ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
    name: 'conversation.composer.dock', id: 'swarm-workflow', order: 5,
    label: DOCK_LABEL,
  }, SwarmDockEntry));
  ```

Cross-checks against the installed bundle:

- `index.js:874` — `export const SWARM_TOOL_NAMES = ['swarm_worktree', 'swarm_task', 'swarm_child']`
- `index.js:1291` — `name: 'swarm_task',` (the tool definition the card is keyed to)
- `index.js:1235` / `:1410` — `swarm_worktree` / `swarm_child`

So the registered key is **the wire name of a tool this bundle really registers** —
the host will dispatch the card for exactly the calls of that tool.

### 4.2 The shipped check, judged

`…\dsh-swarm-workflow\test\client-registration.test.mjs` (223 lines, 10 checks). It
loads the client half in a `node:vm` sandbox with a fake `window.__ModuleLoader__`, a
fake React and a fake ctx that captures the slot calls (`t32` accepts an optional path
argument, so a mutated copy can be aimed at it), then asserts:

| line | check | what it can catch |
|---|---|---|
| t121 | registers itself with the host module loader | the module id |
| t126 | registers a tool view keyed `swarm_task` (t128: `toolview.options.key === 'swarm_task'`) | **a wrong or missing key** |
| t132 | the tool view is a component | a non-component registration |
| t138 | the tool view declares no locale namespace | a locale namespace with no installed face |
| t145 | "the tool view key is one of the bundle's own wire tool names" | — see F-01 |
| t153 | the dock entry carries a non-empty label | a missing/empty label |
| t159 | the dock cell renders its label | a label the cell does not show |
| t166 | the card renders the text the tool returned | a card that drops the tool's output |
| t181 | the card renders the call arguments and the tool name | a card that drops the call identity |
| t195 | the card renders from the owner props alone | a card that needs an injected face it does not have |

**Can it fail? Yes** — §5.1 (misspelled key) and §5.3 (a key the bundle does not
register) both make it exit 1.

**F-01 (Non-blocking):** the check at t145-151 is labelled *"the tool view key is one of
the bundle's own wire tool names"*, but what it asserts is that the **bundle's tool
list** contains `'swarm_task'`:

```js
const names = index.match(/SWARM_TOOL_NAMES\s*=\s*\[([^\]]*)\]/);
assert(names, 'index.js does not export SWARM_TOOL_NAMES');
assert(names[1].includes("'swarm_task'") || names[1].includes('"swarm_task"'), …);
```

It never compares the **registered key** with that list. In both mutation runs below
this check stayed green while the registered key was wrong (`swarm_taks`, `swarm_chid`).
The suite's overall verdict is still right, because t128 hard-codes the expected key —
but the check as written cannot catch a key that the bundle does not register. My probe
adds that comparison as a data-driven check (§5.2, check 5b).

---

## 5. Commands, outputs, and the failure proofs

All commands were run from `D:\project\dsh-plugins\dsh-swarm-workflow` with
`$node = D:\software\dsh\resources\runtime\primary-runtime\dependencies\node\bin\node.exe`.

### 5.1 The shipped check on the installed tree — green

```
& $node "$inst\test\client-registration.test.mjs"
client half under test: C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow\client.js
ok    the client half registers itself with the host module loader
ok    the client half registers a tool view keyed by the wire tool name swarm_task
ok    the tool view is a component
ok    the tool view declares no locale namespace
ok    the tool view key is one of the bundle's own wire tool names
ok    the composer dock entry carries a non-empty label
ok    the composer dock cell renders its label
ok    the board card renders the text the tool returned
ok    the board card renders the call arguments and the tool name
ok    the board card renders from the owner props alone (no injected face needed)
SUITE CHECKS: 10
ALL CHECKS PASSED
exit=0
```

### 5.2 My own probe — green on the installed tree

`%TEMP%\dsh-campaign-2-round-d\probe-client-registration.mjs` — loads the client half in
a `node:vm` sandbox (fake `window.__ModuleLoader__`, fake React, fake ctx that captures
`slots.inject` / `slots.register`), reads the host's own package out of the asar, and
asserts ten things. **Each check's defect it catches is named in the table below.**

```
& $node "$tmp\probe-client-registration.mjs" "$inst" $toolFile
client half under test: C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow\client.js
host package: …\out\dsh__node_modules__@deepseek-ai__dsh-client-ui-tool\lib\client.js
the bundle's own wire tool names: ["swarm_worktree","swarm_task","swarm_child"]
ok    the host routes a tool card by the wire tool name of the call
ok    the host own tool cards are keyed by wire tool names
ok    the installed client registers a card into the host tool card slot
ok    the card is keyed by the plugin own wire tool name swarm_task
ok    the plugin really registers a tool named swarm_task
ok    the card key is one of the bundle own registered wire tool names
ok    the registration uses only options the host own registrations use
ok    the registration carries the key option the slot requires
ok    the composer dock entry carries a non-empty label
ok    the card renders the text the tool returned
host tool view registrations: 48 (with inject: 2)
host option names in those registrations: children, hooks, inject, key, kind, locale, name, revealPanel, reviewPanel, scope, todoHistory
SUITE CHECKS: 10
ALL CHECKS PASSED
exit=0
```

| # | check | the defect it catches |
|---|---|---|
| 1 | the host routes a tool card by the wire tool name of the call | the host's dispatch no longer keys by `toolName` → the card would never match |
| 2 | the host's own tool cards are keyed by wire tool names | the host's own registrations lose their `key` → the plugin's key would be meaningless |
| 3 | the client registers a card into the host tool card slot | the card is registered into the wrong slot, or not injected at all |
| 4 | the card is keyed by the plugin's own wire tool name `swarm_task` | a wrong key → the host never routes a card to it |
| 5 | the plugin really registers a tool named `swarm_task` | the key names a tool the bundle does not have |
| 5b | the card key is one of the bundle's own registered wire tool names | the key is a name outside `SWARM_TOOL_NAMES` (**the check the shipped suite lacks**) |
| 6 | the registration uses only options the host's own registrations use | an invented register option the host ignores or rejects |
| 7 | the registration carries the key option the slot requires | the required `key` option missing or empty |
| 8 | the composer dock entry carries a non-empty label | the dock cell is unlabelled |
| 9 | the card renders the text the tool returned | the card drops the tool's output |

### 5.3 The negative proofs — both fail, verbatim

**Copy 1 — the key misspelled** (`key: 'swarm_task'` → `key: 'swarm_taks'`, one
occurrence replaced; the copy's line 139 reads
`name: 'tool.call.toolview', key: 'swarm_taks',`):

```
& $node "$inst\test\client-registration.test.mjs" "$tmp\client-misspelled.js"
client half under test: C:\Users\leroy\AppData\Local\Temp\dsh-campaign-2-round-d\client-misspelled.js
ok    the client half registers itself with the host module loader
FAIL  the client half registers a tool view keyed by the wire tool name swarm_task -> the tool view is keyed "swarm_taks", expected "swarm_task"
ok    the tool view is a component
ok    the tool view declares no locale namespace
ok    the tool view key is one of the bundle's own wire tool names
ok    the composer dock entry carries a non-empty label
ok    the composer dock cell renders its label
ok    the board card renders the text the tool returned
ok    the board card renders the call arguments and the tool name
ok    the board card renders from the owner props alone (no injected face needed)
SUITE CHECKS: 10
1 CHECK(S) FAILED
exit=1
```

```
& $node "$tmp\probe-client-registration.mjs" "$inst" $toolFile "$tmp\client-misspelled.js"
ok    the host routes a tool card by the wire tool name of the call
ok    the host own tool cards are keyed by wire tool names
ok    the installed client registers a card into the host tool card slot
FAIL  the card is keyed by the plugin own wire tool name swarm_task -> the card is keyed "swarm_taks", the host routes by the wire tool name
ok    the plugin really registers a tool named swarm_task
FAIL  the card key is one of the bundle own registered wire tool names -> the card is keyed "swarm_taks", the bundle registers ["swarm_worktree","swarm_task","swarm_child"]
ok    the registration uses only options the host own registrations use
ok    the registration carries the key option the slot requires
ok    the composer dock entry carries a non-empty label
ok    the card renders the text the tool returned
SUITE CHECKS: 10
2 CHECK(S) FAILED
exit=1
```

**Copy 2 — a key the bundle does not register** (`key: 'swarm_task'` →
`key: 'swarm_chid'`; a name that is in neither `SWARM_TOOL_NAMES` nor the host's
tool list — the host would fall back to the generic row and the card would never
appear):

```
& $node "$tmp\probe-client-registration.mjs" "$inst" $toolFile "$tmp\client-unregistered-key.js"
FAIL  the card is keyed by the plugin own wire tool name swarm_task -> the card is keyed "swarm_chid", the host routes by the wire tool name
FAIL  the card key is one of the bundle own registered wire tool names -> the card is keyed "swarm_chid", the bundle registers ["swarm_worktree","swarm_task","swarm_child"]
SUITE CHECKS: 10
2 CHECK(S) FAILED
exit=1
```

The shipped suite against the same copy — the suite catches it through t128, but note
that the check labelled "the tool view key is one of the bundle's own wire tool names"
stayed **green**:

```
& $node "$inst\test\client-registration.test.mjs" "$tmp\client-unregistered-key.js"
FAIL  the client half registers a tool view keyed by the wire tool name swarm_task -> the tool view is keyed "swarm_chid", expected "swarm_task"
ok    the tool view key is one of the bundle's own wire tool names
SUITE CHECKS: 10
1 CHECK(S) FAILED
exit=1
```

### 5.4 The host's own registrations, measured

```
& $node "$tmp\host-shape.mjs" $toolFile
--- keyed dispatch (the host routes a tool card by ...) ---
t1967: }) : renderSlot("tool.call.toolview", owner, {
--- the host own registrations into tool.call.toolview ---
t2422: key=ask_user_question locale=CONVERSATION_NS inject=true
t2614: key=bash locale=CONVERSATION_NS inject=false
t2675: key=edit locale=CONVERSATION_NS inject=false
… (46 registrations without `inject`) …
t4542: key=todo_write locale=CONVERSATION_NS inject=true
t4583: key=web_search locale=CONVERSATION_NS inject=false
t4588: key=web_fetch locale=CONVERSATION_NS inject=false
total=48 withInject=2 withoutInject=46
--- option names the host uses in those registrations ---
children, hooks, inject, key, kind, locale, name, revealPanel, reviewPanel, scope, todoHistory
```

---

## 6. Findings

**0 Blocking · 1 Material? no — 0 Material · 2 Non-blocking · 1 Out of scope.**

### F-01 — Non-blocking — the shipped check's label at t145 overstates what it asserts
`…\dsh-swarm-workflow\test\client-registration.test.mjs:145-151`. The check is named
*"the tool view key is one of the bundle's own wire tool names"* but asserts that the
**bundle's** `SWARM_TOOL_NAMES` list contains `'swarm_task'`; the registered key is never
compared with that list. Evidence: it stayed `ok` in both mutation runs (§5.3) while
the registered key was `swarm_taks` / `swarm_chid`. Impact: the suite's verdict is
still correct (t128 pins the key), so no defect ships; but if the bundle's tool list
were ever renamed while the card kept the old key, this check would not notice.
Suggested fix (for the Lead, not applied here — this round writes no source):
assert `registeredKey` ∈ the parsed `SWARM_TOOL_NAMES`, as probe check 5b does.

### F-02 — Non-blocking — the card renders untranslated text
`…\dsh-swarm-workflow\client.js:94-126`. The card renders the literals "Swarm board",
"(running)", "(the board returned nothing)". All 48 of the host's own registrations
pass `locale: CONVERSATION_NS`; the plugin omits `locale` because it has no installed
locale face (the renderer raises `SlotAssemblyError` when an entry declares a locale
namespace without a face — `dsh-client-ui-renderer/lib/client.js:744`). The omission is
correct for this host; the consequence is an English-only card. This is the known R-6
locale gap, not a new defect — recorded here so the round's inventory is complete.

### F-03 — Non-blocking — the host has no locale face for the plugin's own namespace
Consequence of F-02, recorded separately because it is the reason `locale` is omitted:
the plugin ships `locale/en.json` + `locale/zh.json`, and no code path in the installed
client half loads them. Verified only as far as "the client half does not load them"
(this round's target was the registration, not the locale loader) — see §7.

### F-04 — Out of scope — the board is not live in the GUI
The card renders what the `swarm_task` call reported (its arguments and the text the
tool returned). The board's live state is not read by the client half, and the host's
own roster/task-board panel is not a slot. Not in this round's target list.

---

## 7. Not covered / unverified, and why

- **No GUI session.** The card was never rendered by the real host. The rendering was
  verified against the host's *documented* owner props
  (`dsh-cordis-client-runner/lib/client.js:6812-6815`) and the plugin's component under
  a fake React; the host's assembly path was read as source, not exercised.
- **The locale loader** (`dsh-client-ui-locale`) was not read in this round: the
  target list was the registration, and the locale namespace is out of V2-04's scope.
- **The canonical repo** `D:\project\lazible-jcode\config` was not read: this round's
  subject is the installed copy.
- **`dsh-client-ui-conversation` / the dock owner** were not re-read: the dock
  registration's option set (`id`, `order`, `label`) was taken from the host's slot
  catalog entry and from the installed registration; whether the dock owner *projects*
  the `label` was established in an earlier round (it does not — the renderer reads
  only `id` and `order`), and was not re-verified here.
- **The host's tool implementations** (where `swarm_task`'s result text is produced on
  the server side) were not read; the round asserts the *key* matches, not the shape
  of the server's reply.
- **The reference tree's copy of `client.js`** was not diffed against the installed one
  (the round's subject is the installed copy; the installed copy is what the host loads).

**Threshold that ended the round:** *verdict established* — every clause of V2-04
carried a verdict with a file:line and an executed command, inside the 30-call
investigation budget (the round used 13 investigation tool calls: 5 reads of the
installed tree, 3 scratch writes, 4 probes/greps of the host's source, 3 runs).

---

## 8. Requirement id and task id

- **Requirement:** task-64 / V2-04 — `.agents/requirements/campaign-2.md:65-75`
  ("The client's board card is registered the way the host actually routes it — the
  wire tool name is one the host knows, the card is keyed so the host matches it, the
  label is present, and the registration does not break the host's own registration
  contract.")
- **Task:** task-64 (board), claimed by `client-lane`, revision 2 at claim time.
- **Report:** `.agents/reports/campaign-2-round-d-client-registration.md`
- **Scratch:** `%TEMP%\dsh-campaign-2-round-d\` — the extracted host packages and the two
  mutated copies were deleted when the round closed; the three probe scripts
  (`extract-host.mjs`, `host-shape.mjs`, `probe-client-registration.mjs`) are kept so
  the round's check can be re-run.
