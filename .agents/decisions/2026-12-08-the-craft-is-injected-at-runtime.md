# The craft guidance is injected at runtime, and this plugin's copies of it are the ones that count

Date: 2026-12-08
Work item: `runtime-craft-injection`
Requirement of record: this decision; the design of record is `.agents/designs/runtime-craft-injection.md`
Supersedes: the byte-identity clause of `.agents/decisions/2026-11-26-dsh-policy-adaptation.md` (see "What changes")

## The direction, as stated

User (2026-12-07): "我想我们应该尽量准确的将需要的提示内容 在运行时进行注入 请首要往这个方向进行考虑 映射表的设计"
— we should inject the needed prompt content at runtime, as accurately as possible; consider this direction
first; the design of the mapping table.

The investigation that preceded it measured the gap: 138 missing practices across the five language craft files,
23 topics with no coverage in any of them, and a sharp shape — the files teach calls that can hang
(`python.md:110-113` `subprocess.run`, `typescript.md:98-105` `execFile`/`spawn`, `go.md:105` `cmd.Run()`), yet
not one of the five files mentions a timeout, a deadline or a cancellation. A craft file that a lane reads only
when it chooses to read it cannot fix that: the lane may never open it.

So the content was never the whole problem. **Delivery is the problem**, and a mapping table that says which
section answers which question is what makes delivery accurate instead of accidental.

## The decision

The craft guidance is injected **at runtime**, per request, chosen by a **mapping table**, and the table lives in
this plugin. Four choices, each one the user made:

1. **The channel is the host's pre-step hook, plus a short passage in the prompt.** The host runs
   `agent/pre-step` before a turn opens, and the listener may append a message to the batch about to be sent
   (measured in the host's own `app.asar`: `dsh-time-context`, `dsh-agent-instructions`). The passage in the
   prompt says that the guidance is arriving and how to ask for a section by its address, so a lane knows the
   guidance exists without reading a table. The passage carries **no heading**: the composed view's section set is
   pinned by the suite, and a heading would be a lie about the view's shape.
2. **The home is this plugin.** `craft/craft-map.json` is the table; `craft/inject.mjs` is the reader; the craft
   files stay where they are. The canonical repository is out of scope for this round.
3. **The granularity is the section.** A card is one section of one language file, addressed `<language>#<number>`
   — `python#11` is section 11 of the Python file. The nineteen sections are the same topics at the same numbers
   in all five files, so a topic maps to **one** number and the language only decides which file the card is cut
   from. The craft files keep their content; the port stays a copy; nothing is marked up inside them.
4. **The payload is one user message per injection**, framed by the plugin with the host's `<system-reminder>`
   convention, and a literal closing tag inside a card is escaped so repository-controlled text cannot close the
   frame.

## Why this shape and not another

- **A skill is retrieval, not injection.** The craft files are registered with the host as skills
  (`index.js:82-90`, `index.js:196`), which means the model decides whether to open them. The whole point here is
  that the guidance arrives *with* the request that needs it.
- **A prompt section cannot carry it.** The prompt is assembled once per render and is the same for every lane
  in the session; the craft that matters is per-language and per-topic. Injecting all five files would be ~50 KB
  of irrelevant text per turn.
- **The table is the accuracy.** A card is selected by address (the lane asked), then by topic (the request names
  one), then by the language's core sections (the language is named at all). The selection is bounded
  (`limits.maxSections`, `limits.maxChars`), and **what was withheld is reported** — an injection that silently
  drops a section is the failure mode this design refuses.
- **Once per session, then not again.** A card already delivered is not delivered twice; the ledger is per agent
  and forgettable.

## What changes

The clause in `.agents/decisions/2026-11-26-dsh-policy-adaptation.md` that the craft files "stay byte-identical to
the canonical" is **superseded**. The plugin's craft copies are now the working copies: they may carry
plugin-local enrichment, and the canonical repository is upstream rather than a mirror. The guard that enforced
the old invariant (`tools/check-policy.mjs` plus `docs/host-adaptation.json`) was removed with the `docs/` tree
in commit `816cec6`, so the invariant was documentary only, and it was already not literally true.

Nothing else moves. The craft files still ship as skills, the suite still pins their nineteen sections, and the
canonical text is untouched.

## What this decision does not settle

- **Which practices get written.** The table names sections; it does not write them. The 138 measured gaps and the
  23 topics no file covers are still unwritten, and the authoritative sources close only 3 (Python), 6
  (TypeScript), 15 (Go) and 3 (Rust) rows each — the rest are runtime-behaviour rules that a style or config
  authority cannot carry.
- **Where the enriched text finally lives.** "This plugin only" is the home of the *table*; the content decision
  follows the user's next call.
- **The wrong rules.** `rust.md:38`, `rust.md:211`, `go.md:56`/`:65`, `go.md:86`, `java.md:106` and
  `java.md:37` against `shared.md:272` are wrong text, not missing text, and are fixed by editing, not by mapping.

## The evidence this rests on

- The host's pre-step contract, read out of `D:\software\dsh\resources\app.asar` (helper
  `.agents/tools/asar-read.mjs`): the payload is `{messages, turn, step, signal}` plus the agent; the default
  decision is `{kind:'enter', messages:[...claimed, context]}`; the loop appends the returned messages as durable
  `user/message` nodes and reads `message.source.kind`.
- `.agents/designs/runtime-craft-injection.md` — the channel, the card and the table, with every claim sourced.
- `test/craft-inject.test.mjs` (23 checks) — the table, the signals, the selection, the budget, the message, the
  ledger and the wiring, each with a check that can fail.
