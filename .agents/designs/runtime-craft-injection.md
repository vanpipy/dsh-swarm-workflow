# Runtime craft injection: the channel, the card, the mapping table

Status: design of record, 2026-12-07. Decides how the craft guidance reaches an
agent *at the moment the agent is doing the work*, instead of shipping the whole
file and hoping the lane reads the part it needs.

The premise (user, 2026-12-07): the needed prompt content should be injected at
runtime, as accurately as possible; the mapping table is the piece that has to
be designed first.

---

## 1. The decision this document makes

1. The injection channel is the host's **`agent/pre-step`** hook, not the prompt
   section and not the skill catalog. It is the only channel that sees the
   agent, the turn and the messages about to be sent, and it can add to that
   request.
2. The content unit is a **card**: one section of one language file, addressed
   by `<language>#<section title>`, narrowed inside the section by keyword.
   The language files stay byte-identical to the canonical; the mapping table
   is the only new artifact.
3. The mapping table is a **rule table**: signal → card selection, with
   explicit limits and an explicit "no signal, no card" rule. The card index
   (language → sections) is derived from the files at load time, so the table
   cannot drift away from the text it points at.

Everything below is either measured in this repository or measured in the host
bundle; the appendix names the source of each claim.

---

## 2. The measured host channels

The host was read out of the installed bundle
(`D:\software\dsh\resources\app.asar`, release `0.2.1-rc.5`,
`hostProtocolVersion 4`). The helper that reads it is
`.agents/tools/asar-read.mjs` (`list` / `read` / `grep`).

| # | Channel | Host API | What it sees | Precision | Evidence |
|---|---|---|---|---|---|
| A | Prompt section | `ctx.systemPrompt.section({name, order, interpolate, text})`; `text` is re-evaluated on every render; a *scoped* section shadows a global one with the same name | the assembly context — today only `agent` / `scope` | per agent, but blind to the turn | `index.js:1986-2019`, `index.js:635-656`; `dsh-system-prompt/lib/index.js` (`section()`, `ScopedLayers`, `system-prompt/change`) |
| B | Skill catalog | `ctx.skills.register({name, description, content, source, whenToUse})`; one merged catalog per workspace; the model loads a body on demand through the `skill` tool | nothing until the model asks | model-discretionary — retrieval, not injection | `dsh-skill/README.md` ("One merged catalog", "On-demand loading", "same-name runtime registrations in one layer are first-wins"); `index.js:1902-1938` |
| C | Tool-result context | a tool result may carry `additionalContexts`; the registry defers each one into the run | the tool call and everything the plugin knows at that instant | exact, but only *after* a tool ran | `dsh-tools/lib/index.js` (byte offsets 55534, 148317): `for (const context of result.additionalContexts ?? []) exec.deferContext(context)` |
| **D** | **Pre-step injection** | `ctx.on("agent/pre-step", async ({agent, turn, step, signal}, next) => { const decision = await next(); … return {...decision, messages: [...decision.messages, createUserMessage({content:[{type:"text",text}], source:{kind, form:"snapshot", …}})]} })` | **the agent, the turn, the step, and the messages about to be sent** | **exact** — per agent, per turn, per step | `dsh-time-context/lib/index.js` (`apply()`), the host's own runtime-context plugin |
| E | Session state | `ctx.sessionProjections.register({key, stateVersion, stateSchema, init, apply})` | per-session projected state | — | same file; the host uses it to remember what it already injected this turn |

**D is the channel the premise asks for.** The host's own time-context plugin
is the worked example: it derives a fact from the open turn and appends one
durable policy line to the request, and it declares
`const inject = ["agents", "sessionProjections"]` to get the event and the
store.

**B is not injection.** A skill is advertised in a catalog and pulled by the
model's own choice; the plugin never decides it is needed. The current bundle
uses B for all ten craft files (`index.js:1902-1938`), which is exactly the
"ship the file and hope" shape the premise replaces.

**A stays, but shrinks.** A section is still the right carrier for what must be
present on *every* render (the swarm policy, the delegation briefing, the
capability block). It is the wrong carrier for "this lane is touching a
Rust file with unsafe blocks".

---

## 3. The card: what a unit of injected content is

The craft text is five files × nineteen sections (`skills/swarm-engineering/
languages/{python,java,go,typescript,rust}.md`). The nineteen section titles
of every file are pinned verbatim by `test/method.test.mjs`, so a section title
is already a **stable address**:

```
python#6    Errors
python#11   Concurrency
rust#18     Security
```

A card is therefore:

* **address** — `<language>#<section number>` (0…19). The nineteen sections are
  numbered in the same order in every language file — only the wording of the
  titles differs — so the number is the portable address, and the title is
  resolved from the file at load time;
* **title** — the file's own wording, resolved at load; a rule may carry an
  `expect` title, and the loader fails loudly when the file's title differs
  (a renamed section is drift, not a silent mismatch);
* **body** — the section text as it ships, verbatim;
* **narrowing** — inside a section, the bullets whose text matches a keyword
  set, plus the section's own lead paragraph.

Narrowing by keyword rather than by an explicit per-bullet id is a deliberate
trade: an explicit id would need a marker in the file, which would break the
byte-identity with the canonical craft text (`.agents/decisions/
2026-11-26-dsh-policy-adaptation.md:85-87`) and make the port to the canonical
repository a merge problem instead of a copy. A keyword rule degrades
gracefully: a rule that matches nothing injects nothing.

**Granularity.** A section carries three to eight bullets, so a card is 200–600
characters; a bullet is one to three lines. The mapping table addresses cards
(sections) and narrows them (keywords). It never addresses a bullet directly.

---

## 4. The mapping table

### 4.1 Shape

A new bundle artifact, `craft-map.json` (bundle root; added to `files` in
`package.json`):

```jsonc
{
  "version": 1,
  "limits": { "maxSections": 6, "maxBullets": 40, "maxChars": 6000 },

  // The signal vocabulary. Each entry names where the signal comes from.
  "signals": {
    "role":    ["coordinator", "developer", "tester", "reviewer", "unknown"],
    "topic":   ["timeout", "concurrency", "subprocess", "paths", "money",
                "nullability", "logging", "secrets", "dependencies",
                "performance", "errors"],
    "language":["python", "java", "go", "typescript", "rust"]
  },

  // The rules. A rule fires only when EVERY key in "when" is satisfied.
  // "sections" holds section NUMBERS (0…19, the same order in every file);
  // "expect" holds the title the file is expected to write, so a renamed
  // section is caught at load time instead of silently resolving to the
  // wrong text.
  "rules": [
    {
      "id": "python.baseline",
      "when": { "language": "python" },
      "then": { "sections": [6, 11, 18],
                "expect": { "6": "Errors", "11": "Concurrency", "18": "Security" } },
      "why": "the three sections where this project's Python is weakest, per the gap report"
    },
    {
      "id": "topic.timeout",
      "when": { "topic": "timeout" },
      "then": {
        "sections": [10, 11, 19],
        "keywords": ["timeout", "deadline", "cancel", "abort", "hang"]
      },
      "why": "a rule that fires on the word, not on the file, so it reaches the right section whichever language is in play"
    }
  ]
}
```

`sections` names the section **numbers**, and `expect` names the titles the
file is supposed to write; the loader resolves number → title from the file
and refuses to resolve when the title differs. The language prefix is implied
by the rule's language; a rule without a language applies to every language
file that has the numbered section.

### 4.2 The signal axes, and how each is observed

| Axis | Observed from | Measured? |
|---|---|---|
| `role` | `ctx.agents.roots()` — a root agent is the Coordinator; a delegated agent is a lane | yes: `index.js:649-656` |
| `role` (developer / tester / reviewer) | the lane's own identity in its brief, echoed by the agent's name | **no** — the shape of the host's agent object was not read; a probe is required |
| `language` | the file extensions of the paths in the turn's tool calls and results | yes, in principle: the messages carry the tool results |
| `language` (fallback) | the language keywords in the user's request and the lane's task text | yes, in principle |
| `topic` | keyword sets over the user's message, the task text and the tool results | yes, in principle |
| `error` | an `isError` tool result in the turn | yes, in principle |
| the board task | the plugin's existing board access | yes: the graph tool already reads the board |

The rows marked "in principle" are mechanisms the host demonstrates but that
this plugin has not yet run. The first implementation step is a probe that
prints the signals it can actually see for one real turn — the table above is
the hypothesis the probe tests, not a measured fact.

### 4.3 Resolution, per agent, per turn, per step

1. **Signals.** Read `agent`, `turn`, `step` and `decision.messages` from the
   `agent/pre-step` payload. Derive `role`, `language`, `topic` from them.
2. **Match.** Fire every rule whose `when` is satisfied. A rule fires only on
   an observed signal: **no signal, no card.** A turn that mentions no language
   gets no language card — never all five.
3. **Select.** Collect the sections the fired rules name, in the order the
   rules are listed; narrow each section to the bullets its rule's keywords
   match.
4. **Dedupe.** Drop the cards already delivered to this agent in this session
   (the projection state of §2/E). The host's own plugin does exactly this:
   it records `lastInjectionTime` / `lastTurnInjectionTime` and skips a repeat.
5. **Bound.** Apply `limits`: at most six sections, forty bullets, six
   thousand characters; drop the rest in file order and **say what was
   withheld**.
6. **Emit.** Append **one** message to the request:
   `createUserMessage({content:[{type:'text', text}], source:{kind:'swarm-craft',
   form:'snapshot', …}})` — the same shape the host's own plugin uses.
7. **Record.** Write the delivered card ids into the session projection.

### 4.4 The payload

```markdown
## Craft cards for this step

These are the craft sections that match what this step is doing. Each one is
addressed, so a later step can ask for the rest by address.

- python#6 — Errors
- python#11 — Concurrency  (narrowed: timeout, cancel)

_Not injected, and why: python#18 — Security — no security signal in this turn.
Withheld for the size cap: python#19 — The common traps._
```

The "not injected, and why" line is what makes the injection auditable: the
lane can see that the map was consulted and what it decided, without reading
the table.

### 4.5 A worked example

Turn: a Python lane is asked to make a `subprocess` call to an external
converter time out instead of hanging.

* Signals: `role=developer`, `language=python` (from the paths in the tool
  calls: `tools/convert.py`), `topic=[timeout, subprocess]`.
* Fired: `python.baseline` (language), `topic.timeout` (topic), plus a
  `topic.subprocess` rule that does not exist yet.
* Cards: `python#9` (The shell and the outside world — whole section, it is
  four bullets), `python#10` (Time and clocks — narrowed to the clock
  bullets), `python#11` (Concurrency — narrowed to the cancellation bullet),
  `python#6` (Errors, from the baseline).
* Emitted: one message, ~900 characters, four cards, each addressed.

A Java lane in the same session fires a different set: `java#11` (Concurrency)
and `java#6` (Errors) are not in the Java file's equivalent list until the
Java rules exist — which is the honest state of the table today (§7).

### 4.6 The proposed first batch of rules

The rules below are the *baseline* set: for every language, the sections where
that language's own gap report found the craft weakest, plus the topic rules
that the same reports showed missing in **all five** files. They are a
proposal for the table, not a finished table — the keyword sets still have to
be measured, not guessed.

| Rule | Fires on | Sections | Why (source) |
|---|---|---|---|
| `python.baseline` | language=python | 1, 11, 16, 19 | tools of record (ruff/mypy), asyncio TaskGroup, multiprocessing spawn + `__main__` guard, `list.sort()` returns None, `isinstance` vs `type()` — python gap report top-5 |
| `java.baseline` | language=java | 3, 6, 11, 19 | `BigDecimal` vs `double` for money, `Locale.ROOT`, `ConcurrentModificationException`, executor shutdown + bounded queue, `CompletionException` vs `ExecutionException` — java gap report top-5 |
| `go.baseline` | language=go | 4, 10, 11, 19 | `select`, panic inside a goroutine (`recover` does not cross goroutines), `context` cancellation (`defer cancel` never mentioned), `http.Server` timeouts + `Shutdown`, `append`'s return value — go gap report top-5 |
| `typescript.baseline` | language=typescript | 1, 2, 9, 10, 11 | ESM resolution (`nodenext`, `verbatimModuleSyntax`), `??` and `?.`, runtime validation at the boundary, date/time-zone parsing, the await gap, child-process pipe deadlock — typescript gap report top-5 |
| `rust.baseline` | language=rust | 2, 7, 8, 11, 19 | lifetimes, async cancellation safety, bounded concurrency / backpressure, atomics and memory ordering, UTF-8 char boundaries — rust gap report top-5 |
| `topic.timeout` | topic=timeout | 10, 11, 19 | "the files teach calls that can hang — `subprocess.run`, `execFile`/`spawn`, `cmd.Run()` — and not one file mentions a timeout, a deadline or cancellation" (gap summary) |
| `topic.path` | topic=paths | 8, 18 | `rust.md:211`'s `canonicalize` + `starts_with` check is false on Windows, and the repo runs on Windows |
| `topic.money` | topic=money | 3 | float for money — the python trap 11 and the java `BigDecimal` gap |
| `topic.errors` | topic=errors | 6 | `go.md:86`'s close-error snippet needs a *named* result; `java.md:106`'s `exitValue()` throws when the child has not exited |
| `topic.typing` | topic=typing | 2 | `rust.md:38`'s "`?` needs `E: Debug`" contradicts `rust.md:78` ("must implement `From`") |
| `topic.process` | topic=subprocess | 9 | the three languages that spawn a process teach `subprocess.run` / `execFile` / `cmd.Run()` without a timeout, an exit-code rule or a pipe rule |

Two more findings are **wrong text** rather than missing text
(`rust.md:38`, `rust.md:211`, `go.md:56`/`:65`, `go.md:86`, `java.md:106`,
`java.md:37` against `shared.md:272`); they are corrections to the sections the
table points at — the content work of §6, not the table.

---

## 5. What the change costs in this bundle

| Change | Gate | Cost |
|---|---|---|
| `inject` gains `"sessionProjections"` | — | one line in `index.js:57` |
| a new `agent/pre-step` listener | — | new module, e.g. `craft/inject.mjs` |
| `craft-map.json` | `package.json` `files` | one line + the file |
| the injector reads the five language files | the existing file cache | reuse `readText` |
| new unit tests | the plugin's suite | a fake host that emits a pre-step payload; the suite must be able to fail |

The nineteen-section pin (`test/method.test.mjs:343-347`) is untouched: no
section is added, renamed or reordered. The nine-skill registration pin
(`test/skill-stamp.test.mjs:32-41`) is untouched: no skill is added — the
cards live inside the files that already ship.

**Risk that must be verified before implementation:** the `agent/pre-step`
contract above was read from the host's *use* of the event (the time-context
plugin), not from the event's own type definition. The parts the injector
depends on — `decision.messages`, `decision.kind === "reject"`, `agent`,
`turn`, `step` — must be confirmed against `dsh-agent-loop` before the
implementation starts, and a host that does not provide the event must degrade
to the current behaviour (no injection, no error).

---

## 6. What this does not fix

The injector makes the craft content **reachable**; it does not make it
**complete**. The gap report found 138 gaps across the five languages and 23
topics that no language file and no shared file covers (property-based testing,
mutation testing, timeouts, graceful shutdown, SBOM, CVE scanning, semver,
retry/backoff, rate limiting, circuit breakers, metrics, error envelopes,
unicode normalisation, ReDoS, TOCTOU, integer overflow, TLS verification,
feature flags, structured concurrency, pagination, batching). Those rules do
not exist yet, so the mapping table cannot address them; the table can only
address what is written.

The authoritative sources close only a small part of the gap (3 of the 28–30
rows per language in the Python, Rust, TypeScript and Go readings), and the
rest are runtime-behaviour rules that no style or configuration authority
carries. **The content work and the injection work are two separate jobs**, and
the injection work does not shrink the content work.

---

## 7. The decisions

The four questions below were put to the user and answered on 2026-12-08. The
decision of record is `.agents/decisions/2026-12-08-the-craft-is-injected-at-runtime.md`; this
section records how each answer landed in the code.

1. **Channel scope — answered: pre-step *plus* a short prompt passage.** The
   listener lives at `agent/pre-step` and appends one user message; the passage
   in `craft/craft-notice.md` is composed into both views and carries no
   heading, so the view's pinned section set does not change.
2. **Where the table lives — answered: this plugin.** `craft/craft-map.json`,
   `craft/inject.mjs` and the notice ship with the bundle. The canonical
   repository is upstream, not a mirror: the byte-identity clause of
   `.agents/decisions/2026-11-26-dsh-policy-adaptation.md` is superseded.
3. **Granularity — answered: the section.** A card is `<language>#<number>`;
   the craft files carry no marker and stay a copy.
4. **The payload — answered: one user message per injection.** The plugin owns
   the `<system-reminder>` frame and escapes a literal closing tag inside a
   card.

---

## Appendix — every claim and its source

| Claim | Source |
|---|---|
| the bundle registers one prompt section; `text` runs on every render | `index.js:1986-2019` |
| the assembly context carries `agent` / `scope` only | `index.js:635-638`; `isCoordinator` at `index.js:649-656` |
| the ten craft files are registered as skills with the whole body | `index.js:1902-1938`; `CRAFT_FILES` at `index.js:82-90` |
| `systemPrompt.section` needs a finite order; scoped sections shadow global ones; registration emits `system-prompt/change` | `dsh-system-prompt/lib/index.js` (read out of the asar) |
| the skill registry is one merged catalog, loads on demand, model-facing | `dsh-skill/README.md` (read out of the asar) |
| a tool result's `additionalContexts` are deferred into the run | `dsh-tools/lib/index.js`, byte offsets 55534 and 148317 |
| `agent/pre-step` can append messages to the request; `inject = ["agents","sessionProjections"]`; `ctx.sessionProjections.register` keeps per-session state | `dsh-time-context/lib/index.js`, `apply()` (read out of the asar) |
| the nineteen section titles of every language file are pinned verbatim | `test/method.test.mjs:343-347` |
| the nine craft registrations are pinned | `test/skill-stamp.test.mjs:32-41` |
| the craft files are byte-identical to the canonical by decision | `.agents/decisions/2026-11-26-dsh-policy-adaptation.md:85-87` |
| the host release under test | `dsh/desktop-runtime.json` — `version 0.2.1-rc.5`, `hostProtocolVersion 4`, `nodeVersion 24.21.0` |
