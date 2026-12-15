# dsh-swarm-workflow

A DSH plugin that turns a session into a small engineering swarm: the main
agent becomes the **Coordinator**, every delegated agent gets a scoped view of
the execution policy, and the `swarm-engineering` skill carries the role
methods (Developer, Tester, Reviewer) the swarm runs on.

## The boundary

The bundle ships the user's own text, carried from the canonical source. The
three shipped policy files are the user's text with this host's surfaces
substituted for the canonical runtime's; every such passage is named, with the
host surface it replaces, in the decision record under `.swarm/decisions/` in
this bundle's repository. The plugin composes a view of the shipped text at
runtime instead of rewriting it.

| File | Owner | What it is |
| --- | --- | --- |
| `prompt-overlay.md` | the user | the global execution policy |
| `swarm-prompt.md` | the user | the delegation briefing: what to delegate, what a brief must carry, where a requirement lives |
| `skills/swarm-engineering/swarm-engineering.md` | the user | the role methods, the assignment contract, requirement matching and handover |
| `skills/swarm-engineering/shared.md` | the plugin | the shared craft: the three checks that hold in every language, the pieces that shape the code, the other stacks |
| `skills/swarm-engineering/developer.md` | the plugin | the developer's craft: how a Developer applies the core to an edit |
| `skills/swarm-engineering/tester.md` | the plugin | the tester's craft: how a Tester applies the core to a check |
| `skills/swarm-engineering/reviewer.md` | the plugin | the reviewer's craft: how a Reviewer applies the core to a change |
| `skills/swarm-engineering/languages/python.md` | the plugin | the Python pieces: the idioms, the version floors, the traps |
| `skills/swarm-engineering/languages/java.md` | the plugin | the Java pieces: the idioms, the version floors, the traps |
| `skills/swarm-engineering/languages/go.md` | the plugin | the Go pieces: the idioms, the version floors, the traps |
| `skills/swarm-engineering/languages/typescript.md` | the plugin | the TypeScript pieces: the idioms, the version floors, the traps |
| `skills/swarm-engineering/languages/rust.md` | the plugin | the Rust pieces: the idioms, the version floors, the traps |

The shipped files are composed, not rewritten: the plugin reads them as they
are written and assembles a view of them for the audience it is assembling a
prompt for. The live capability block is generated from the session's own tool
registry and appended to the composed prompt, so the prompt states only the
surfaces this session can actually call.

The bundle names the craft files where a lane has to read them. The paths are
resolved where the module actually lives, so they point at the copy of the
bundle the session actually loaded — a profile install, a junction and a source
checkout each get their own.

Each craft file is also registered with the host as a skill, the way
`skills/swarm-engineering/swarm-engineering.md` is, so a lane can load one by name instead of
opening a file: `swarm-craft-shared`, `swarm-craft-developer`,
`swarm-craft-tester`, `swarm-craft-reviewer`, `swarm-craft-python`,
`swarm-craft-java`, `swarm-craft-go`, `swarm-craft-typescript` and
`swarm-craft-rust`. The name
and the description live in the file's own frontmatter, so the catalog and the
file never drift apart.

## What it adds

| Surface | What it is |
| --- | --- |
| Coordinator prompt | injected into the main agent's system prompt (`swarm-workflow:swarm`) |
| Worker prompt | injected into every delegated agent |
| `swarm-engineering` skill | the role methods, loaded on demand |
| `swarm-craft-*` skills | the craft guidance: `swarm-craft-shared`, one per role (`developer`, `tester`, `reviewer`) and one per language (`python`, `java`, `go`, `typescript`, `rust`) |
| `swarm_worktree` | gives a lane its own Git worktree |
| `swarm_task` | reads and updates the shared team board — the authoritative board interface for this bundle |
| `swarm_graph` | answers five questions about the work in progress: coverage, conflicts, critical path, frontier, expansion |
| `swarm_child` | lists, steers and stops the delegated child lanes |
| `swarm_lsp` | answers the four navigation operations from a compiler's semantic model, through the host's LSP seam |
| `swarm_review` | reads and writes the review queue: the work the workspace's own artefacts propose, the items in the queue, and the claims and findings a review produced |
| `/swarm` | prints what the swarm can do in this session (when the host has a command registry) |

The table lists what the bundle ships. Each surface appears in a session only
when the host provides the backing service behind it — `swarm_worktree` needs
`worktrees`, `swarm_task` needs `agentTeams`, `swarm_child` needs `subagents`,
and `/swarm` needs the host's command registry. `swarm_graph` is the
exception: it needs the tool registry alone, because it derives the graph from
the workspace's own artefacts and reads the board only as a bonus — a host
without a board still gets the tool, and the answer says the board was
unavailable. `swarm_review` is the second exception: the review queue is the
workspace's own artefacts as well, so it waits for the tool registry alone.

`swarm_lsp` is the one tool here that needs a service nobody else needs: the host's
**LSP seam** (`@deepseek-ai/dsh-lsp`), which the plugin waits for and registers its
provider on. A host without the seam loses nothing — the plugin still activates and
registers no LSP tool.

The plugin waits for that service instead of sampling availability once: each
primitive is registered when its service arrives, so a host that provides
`agentTeams` (or `subagents`, or `worktrees`) after the plugin was applied
still gets the tool. A surface the host never provides is dropped from the
prompt and listed under "Absent in this session" rather than advertised.

### `swarm_graph`

`swarm_graph` is the one tool here that is not a pass-through: it computes
rather than forwards. On every call it re-derives a task graph from the
artefacts this session's own work already writes — the requirement blocks under
`.swarm/requirements/`, the lane reports under `.swarm/reports/`, the decisions
under `.swarm/decisions/`, the files they name — and from the live board, and
then answers one of five questions:

| Operation | The question |
| --- | --- |
| `coverage` | which requirement blocks does a board task actually cover, and which are covered by nothing |
| `conflicts` | which tasks claim the same files, and which of those claims their `write_scopes` never declared |
| `critical_path` | which chain of work gates the rest, which source the chain came from, and how much hangs on its middle node |
| `frontier` | which tasks can be claimed now, and which requirements have no task at all |
| `expansion` | what a lane discovered that was never turned into a task |

It stores nothing, so it cannot go stale, and it writes nothing: the board is
read, never touched. Its answer carries the id of every requirement it names,
the denominator it divided by, and the ids that were ambiguous — a count
without a denominator is not a fact. When the board or the workspace artefacts
are missing it says so in the answer (`degraded`, `degradedReason`) rather than
returning a smaller graph quietly.

`swarm_task` is the authoritative board interface in this bundle: it reads and
moves the board, it publishes the board's own field names (the owner is
published under both `owner` and the host's `ownerName`), and it carries the
host's own filters (`status`, `owner`, `ready`) and paging (`cursor`, `limit`,
`nextCursor`). The host's own `team_task_*` tools stay available for a native
teammate; an agent that works through this bundle reads the board here.

The board is read through the same authority path `swarm_task` uses, and the
answer discloses it: `relayed` says whether the board was read directly or
through an ancestor the team service recognises, and `authority` names the
member it was read under. A lane may read the graph to see what its own work
covers and what waits for it; the decisions — promoting a discovery, setting
the plan — belong to the Coordinator.

The corpus is the workspace's own `.swarm/` directory, so a fresh clone or a
lane's own worktree has no graph until that directory is there. The `root`
parameter names the checkout to read when the session's own workspace is not
the one that holds the records.

The derivation ships in the package, under `tools/task-graph/`, and the same
module runs from the command line:

```
node tools/task-graph/cli.mjs coverage
node tools/task-graph/build.mjs
```

The graph's vocabulary and the rules that derive it — every node type, every
edge type, the rule behind each edge, the five questions, the id conventions
and which of them the current reader honours, and what under `.swarm/graph/`
is a cache — are written down in [`GRAPH-CAPABILITY.md`](GRAPH-CAPABILITY.md),
with the `file:line` that implements each name.

### `swarm_review`

`swarm_review` is the review queue: one JSON file per item under
`.swarm/reviews/`, each file named for the work it reviews. The id is the
file's base name, and it is the item's identity everywhere.

| Operation | What it does |
| --- | --- |
| `scan` | proposes the requirement sets and the reviewer reports that have no queue item yet — and writes nothing |
| `list` | returns every item in the queue, the count per state, and the total |
| `show` | returns one item, with its claims and its findings |
| `record` | writes the claims, the findings and the new state into that one item's file |

The queue is derived from the workspace's own artefacts, so `scan` reads
`.swarm/requirements/` and `.swarm/reports/` and proposes the work that has not
been queued yet: a requirement set named `<work>-review.md` and the reviewer
report named `<work>-review-reviewer.md` are one piece of work and one item.
`scan` writes nothing, ever. `list` and `show` read; only `record` writes, and
it writes one file — an id that carries a separator, or one that would land
outside `.swarm/reviews/`, is refused before anything is written.

An item carries the state it is in (`needs-review`, `in-review`,
`changes-requested`, `accepted`, `stale`), the claims a reviewer made against
the requirement set (`met`, `not-met`, `not-demonstrated`, `not-in-scope`), the
findings it raised (`blocking`, `material`, `non-blocking`) and the provenance
of the review: the requirement set, the report, the session and the time. The
shape is a contract — the client half reads the same files.

An item also carries **where the work lives**: the repository's directory, the
feature branch the work is on, and the upstream branch it is based on (`main`,
or whatever the remote's default branch is). `record` derives those facts from
git when the caller does not name them: the branch that carries the item's
revision, or the branch that is checked out; the upstream from the tracked
upstream, the remote's default branch, or the remote branch that carries the
revision. The facts the caller does name always win. Every git call is bounded
and every failure is absorbed — a directory that is not a repository yields no
facts, and reading the facts never fails a review. `scan` reports the facts of
the workspace it scanned.

The subject of an item names where the work lives: the directory of the
repository, the branch the work is on, and the branch that work is based on —
`main`, or whatever the repository's remote calls its default branch. `record`
derives the three from the repository itself: the branch that carries the
revision the item names, and the upstream branch of that work. A caller that
names them itself wins — the derivation only fills in what the caller left
out. Every git call is bounded and every failure is absorbed: a directory that
is not a repository yields no facts, and reading the facts never fails a
review.

### The review queue page

The client half of this bundle puts the same queue on screen. The **Review
queue** row in the left sidebar opens a page that reads the item files
directly — `<workspace>/.swarm/reviews/` — through the host's Remote face, so
the page shows what the workspace holds now, not a copy the tool happened to
return. The row carries the count of the items that are not accepted yet.

The page opens on a segmented switcher over the item states: `All`, `Needs
review`, `In review`, `Changes requested`, `Accepted`. `stale` is a state of
an item but not a segment: such an item shows under `All` only. Each segment
carries the count of the items it would show.

The list column is the list column of the shipped **Code review** page: a
header row — the title, the state of the read and a refresh button — a search
field under it, the switcher as underline tabs, and the items as rows. A row
gives the item's title, the requirement set it reviews, its state, how many of
its claims are met, the open findings, the time the item was last touched, and
the repository facts of the item: the name of the directory, the branch the
work is on and the branch it is based on — `swarm-lab · feature/x → main`. The
detail of the selected item carries the same facts in a **Repository** card:
the directory, the feature branch, the upstream branch, the base revision and
the revision. An item that records no repository says so rather than guessing.

The queue is highlighted, so the work stands out:

- the first item of the list is selected when the page opens, and the
  selected row is marked as the current one, the way the reference page marks
  it;
- the state of every item is carried by a mark in the state colour;
- an item that still carries open findings is marked in the severity colour:
  a bar down its left edge, and the count of the open findings in that
  colour;
- the count at the end of the **Review queue** row in the sidebar is a badge
  in the accent colour.

The refresh button reads the queue again — the queue files under
`.swarm/reviews`, through the host's Remote face. The page never writes, so
this is how the items the `swarm_review` tool has just recorded reach the
list. The search field narrows the list by title, requirement set, id, state
or repository fact.

The **Review queue** row itself can be taken out of the sidebar: the switch
that does it — *Show the review queue in the sidebar* — sits on a row of its
own under the Components row of the plugin's own page in the host's **Plugins**
app, under **Swarm Workflow**, right under the switch that enables the plugin.
The host draws that list itself and offers no slot on the line of a component
row nor between the sections, so the plugin draws the row itself and puts it
back when the host redraws the list. That row is laid out like the component
row above it: the plugin reads the parts of the row the host drew — its line,
its icon, its column of text and the class of its title — and builds its own
row from them, so the name of the setting stands in the column of the title
and the switch stands at the end of the line, where the host puts its own
switch. A host that draws no parts of its own row gets a plain line. The
plugin owns no Settings section and no row page of its own, and the Settings
app carries no *Swarm workflow* section any more. The switch takes the row
and its badge away and puts them back, live, with no reload; the page stays
registered either way and says so when the row is hidden. On a host that
exposes no settings service the switch is drawn locked and says why; on a
host that does not serve the host's own switcher primitive the plugin draws
the switch itself.

The status line says where the data came from — `live · N items · <session>`
when the Remote face answered, and the reason when it did not: no session
workspace holds the queue, the Remote face is not reachable, or the tool's own
last answer is being shown instead. That last answer renders in the transcript
(`tool.call.toolview`) and is what the page falls back to.

The page never writes. The queue is written by the `swarm_review` tool, so the
page and the tool cannot drift.

### `swarm_lsp`

`swarm_lsp` answers the four navigation operations — `goToDefinition`,
`findReferences`, `goToImplementation`, `hover` — for a file the host's LSP
seam can route. It takes the model's own coordinates (one-based line and
character) and returns the seam's result shape; the seam's failure codes
(`LSP_UNAVAILABLE`, `LSP_INVALID_PROVIDER`, `LSP_CONFLICT`) are surfaced as
they are, not renamed.

The answers come from a compiler. For Python the provider drives the
interpreter's own front end — `ast` for the tree, `symtable` for the scopes
the compiler resolved — so a name that is shadowed, bound in an enclosing
scope, or resolved through an annotation is answered by the compiler's
binding and not by a text search. Where the two disagree, they do: the suite
holds a fixture whose module-level name is shadowed inside a function, and the
answer must be the function's own binding.

Java is answered the same way, from javac's own semantic model — the tree the
compiler builds for itself, through `com.sun.source` — so a name that is
overloaded, inherited, or resolved through a type is answered by the compiler's
element and not by a text search. There is no language server in this path and
the plugin ships none: the compiler is the front end. The two front ends are
separate programs behind one provider, and the seam's own routing decides
which one a query reaches by the file's extension.

Go is answered the same way, from the Go toolchain's own type checker — the
`go/types` model the compiler builds for itself — so a name that is shadowed by
a local, promoted out of an embedded type, or declared by an interface and
implemented elsewhere is answered by the compiler's own binding and not by a
text search. A field and a local that share a name are two objects to the
compiler, and the answers keep them apart: the field is found at the sites the
field is read at, the local at the sites the local is read at, and a text
search over the same file finds one word where the compiler finds two things.
The three front ends are separate programs behind one provider, and the seam's
own routing decides which one a query reaches by the file's extension.

The provider never guesses. When no interpreter is found the call **fails** with
the code `LSP_COMPILER_UNAVAILABLE`, and the failure names what is missing
(`DSH_PYTHON`) and every candidate that was tried. It does not return an empty
answer: an answer with no places reads as "there is nothing here", which is a
claim the compiler never made. The interpreter is looked for in this order: the
explicit setting, the runtime beside the running node, the runtime the host
names, the Python the DSH runtime shipped, then the names on `PATH`. The last
of those is a promise the machine may not keep, so it is the last one tried.

The runtime the host names is the one the packaged host ships: it fills
`DSH_PRIMARY_RUNTIME` with the payload it runs its own skills under, and that
payload carries the interpreter beside the rest of its tools. A plugin running
inside the host asks the host's own setting instead of searching a directory the
host never uses — the host knows where that payload is, and a plugin that
guesses an install path breaks when the host moves.

Java is held to the same rule, and its compiler is the machine's: the JDK is
looked for in `DSH_JAVA_HOME`, then `JAVA_HOME`, then `java` and `javac` on
`PATH`, and a machine without one gets the same refusal — the same code, and a
failure that names the JDK it did not find. The DSH runtime ships no JDK, so
this path answers only where the machine carries one. A Java query costs a JVM:
the front end runs in the compiler's source-file mode, which needs the JDK and
writes nothing, so nothing is cached and nothing is left behind.

Go is held to the same rule, and its compiler is the machine's: the toolchain
is looked for in `DSH_GO_HOME`, then `GOROOT`, then `go` on `PATH`, and a
machine without one gets the same refusal — the same code, and a failure that
names the Go toolchain it did not find. The last candidate is the machine's own
`PATH`, read from the registry, because a process that was started before the
toolchain was installed keeps the old one: the process's `PATH` is a promise
the machine may have broken. The DSH runtime ships no Go toolchain, so this
path answers only where the machine carries one. A Go query costs a compile of
the front end: it runs in the toolchain's file-list mode, which needs the
toolchain and writes nothing into the workspace, so nothing is cached and
nothing is left behind. The front end is standard library only — no module of
its own and no dependency to fetch — so it runs on a machine with no module
cache and no network.

TypeScript and JavaScript are answered the same way, from the TypeScript
compiler's own language service — the compiler builds its own program and the
service answers from that program, so a name that is shadowed, imported
through a re-export, or declared in a `.d.ts` beside the implementation is
answered by the compiler's binding and not by a text search. There is no
language server in this path either, and the plugin ships none: the compiler
is the front end. The compiler is a library, so this one answers in process —
no child process, no second copy of the tree.

The compiler is held to the same rule as the other three, and its copy is the
one the bundle installs: the compiler is looked for in `DSH_TYPESCRIPT`, then
the workspace's own `typescript`, then the copy the plugin carries, and a
machine with none of them gets the same refusal — the same code, and a failure
that names the TypeScript compiler it did not find and every candidate it
tried. The plugin carries the compiler as a dependency, so an installed
bundle answers TypeScript without the machine carrying a toolchain of its own.
The front end reads the project's own `tsconfig.json` when there is one, so
the compiler decides the paths, the module resolution and the strictness the
way the project's own build does; a project with no `tsconfig.json` is read
with the compiler's defaults.

The provider ships at `tools/lsp/index.mjs`, and the analyzers it drives at
`tools/lsp/python-semantics/python-semantics.py`,
`tools/lsp/java-semantics/JavaSemantics.java`,
`tools/lsp/go-semantics/go-semantics.go` and
`tools/lsp/typescript-semantics/typescript-semantics.mjs` — one directory per
language, so the four front ends have the same shape; all five are in the
package, so an installed plugin carries its own front ends. The Java one is
run in the compiler's source-file mode, which needs a JDK and writes nothing,
so no cache and no class files are left behind.

The seam itself is the host's, not the plugin's: the host mounts
`@deepseek-ai/dsh-lsp`, and a profile that wants the capability mounts it
alongside the plugin —

```yaml
# in the profile's cordis.patch.yml
- insert:
    - id: lsp
      name: '@deepseek-ai/dsh-lsp'
```

— with `@deepseek-ai/dsh-lsp` in the profile's dependencies. The package
declares no `dsh.bundle` of its own, so the insert is what mounts it; a
profile that lists the plugin alone gets the plugin's other four tools and no
`swarm_lsp`.

## How a prompt is composed

The same shipped text produces three views, and every view is assembled from
the files on disk at prompt-assembly time:

* **Coordinator** — the whole execution policy (sections 1 to 12) and the whole
  delegation briefing. Section 12, Swarm Orchestration, is the Coordinator's
  operating manual.
* **Worker** — sections 1 to 11 of the execution policy (the policy governs
  delegated work as well as direct work), and the three sections of the skill a
  lane cannot infer from its assignment alone: the assignment and reporting
  contract, requirement matching, and requirement handover.
* **Skill** — the skill text itself, with the host line in front of the
  registered description.

The live capability block is generated from the session's own tool registry and
appended to the composed prompt, so the prompt states only the surfaces this
session can actually call. A bullet whose tool is missing is dropped rather
than shown, and a section the shipped file no longer contains is replaced by a
visible notice rather than dropped silently.

## The craft guidance

The craft guidance is additive: the skill owns the process and the roles, the
craft directory owns the craft. It sits under the skill's own directory, so a
lane reads the process and the craft in the same place, and it carries one file
per role.

```
skills/
  swarm-engineering/
    swarm-engineering.md  the role methods (the user's file)
    shared.md             the core every lane uses
    developer.md          the developer's craft
    tester.md             the tester's craft
    reviewer.md           the reviewer's craft
    languages/
      python.md     the Python pieces
      java.md        the Java pieces
      go.md          the Go pieces
      typescript.md  the TypeScript pieces
      rust.md        the Rust pieces
```

### `shared.md`

| Section | What it is |
| --- | --- |
| 1 | how to use this file: which file owns the process and which the craft |
| 2 | the three checks that hold in every language: make the check falsifiable, re-derive every number a second way, validate where the artifact runs |
| 3 | the pieces that hold in every language: boundaries, types, errors, dependencies, state, time, the outside world, performance, tests, security, diagnostics, naming |
| 4 | the same piece in another stack |
| 5 | what this directory does not cover |

### The role files

| File | What it is |
| --- | --- |
| `developer.md` | 1 how to use this file; 2 name the target before the edit; 3 shape the change; 4 make the code say what it means; 5 prove it as you go; 6 the language pieces |
| `tester.md` | 1 how to use this file; 2 choose the oracle; 3 make the check discriminate; 4 cover the boundary, not the middle; 5 prove the check can fail; 6 report honestly |
| `reviewer.md` | 1 how to use this file; 2 read the change as a claim; 3 re-derive the evidence yourself; 4 the review smells; 5 hunt the check that cannot fail; 6 name what you did not check; 7 the severity vocabulary |

Each row names every section of its file, so a brief can point at one by number.
The rule the whole index follows: every craft file opens with a "how to use this
file" section — section 1 in the shared craft and in the three role files,
section 0 in each language file — and the sections after it are the file's own.

### The language files

One file per language: `python.md`, `java.md`, `go.md`, `typescript.md` and
`rust.md`. Each opens with section 0 (how to use this file) and then carries
the same nineteen topics, one per section — the surface and the version floor,
typing, data modelling, collections, iteration, errors, resources, files and
paths, the shell and the outside world, time and clocks, concurrency, testing,
the command line, performance, style and documentation, dependencies and
environments, logging and diagnostics, security, and the common traps — with
each section titled and written in that language's own idioms. The topics are
the same; the section titles are worded per language, and four files word one
of theirs differently: `go.md` names its fifth section
"Iteration and the loop variable" (Go has no lazy sequence), `typescript.md`
names its second "Typing and the compiler options", `java.md` names its
fifteenth "Style, naming and documentation comments", and `rust.md` names its
sixth "Errors and the Result type". A language that deserves its own file gets
one beside it.

The craft reaches the lanes by path, by name, and with the request. The bundle
names the files where the Coordinator writes a brief and where a lane reads
them, and every file is registered as a skill, so a brief names the skill and
the piece that applies to the lane's role — "load `swarm-craft-developer`,
section 3, before you change a module boundary". A brief that gives a lane a
role and no piece leaves the lane guessing what good looks like. On top of
that, the sections a turn needs are delivered with the turn: the injection
reads the request, routes it through the mapping table, and appends the
sections it names as one message, so a lane does not have to know which file
carries the rule it needs, and a rule that is not delivered can be asked for
by its address.

### The craft arrives with the request

| Piece | What it is |
| --- | --- |
| `craft/craft-map.json` | the mapping table: a request names a language and a topic, and the table says which section answers it |
| `craft/craft-notice.md` | the passage the prompt carries, so a lane knows the guidance is coming and how to ask for a section by its address |
| `craft/inject.mjs` | the decision: read the request, choose the sections, cut them out of the shipped files, build the message |

The address of a section is the language and the number — `python#11` is section
11 of the Python file — and the same nineteen topics sit at the same number in
every language file, so a topic maps to one number and the language only
decides which file the text is cut from. Three rules decide what a turn gets:

1. an address in the request wins: the lane asked for that section, so that
   section is what it gets;
2. a topic the request names comes next: the section that answers it is
   delivered, in whichever language the request is about;
3. the language's core sections come last: the surface and the version floor,
   and the common traps.

The budget for one turn is finite and what it withholds is reported: the
delivered message names the sections that were not delivered and how to ask for
one. A section is delivered once per agent, so a lane that keeps asking for
the same rule is not handed it again.

The table also names the title of every section, so a section that was renamed
is refused rather than delivered under a number that no longer means what the
table says: the disagreement is named in the message and reported to the host.

The delivery rides the host's pre-step hook, so it happens while the turn is
still a list of messages and the choice is made from the request itself. A host
that has no such hook keeps the prompt passage and the skills: the delivery is
an addition, not a replacement.

## The workflow

Understand → Investigate → Design → Implement → Verify → Integrate and accept

1. **Understand** — the Coordinator writes the objective, the scope and the
   acceptance criteria, and puts each requirement in the task it creates on
   the shared board: one block per requirement, each with the requirement, the
   observable check that proves it, and its source. The same requirement set is
   written to `.swarm/requirements/<work-item>.md` in the workspace of the work
   item, so the next session in that workspace finds it.
2. **Investigate** — one bounded question, one lane, evidence before
   conclusions.
3. **Design** — the interface and the work boundaries before anything is built.
4. **Implement** — a Developer lane owns its files; parallel lanes get
   disjoint file sets.
5. **Verify** — a Tester lane turns the requirements into black-box checks.
   Two checks per requirement: *discrimination* (would the check fail if the
   behaviour were wrong?) and *intent* (is the behaviour the one the
   requirement asked for?).
6. **Review** — a Reviewer lane matches every requirement against the change
   and reports one verdict per requirement: `met`, `not met`,
   `not demonstrated`, `not in scope`. A verdict without evidence is
   `not demonstrated`, never `met`.
7. **Integrate and accept** — the Coordinator accepts the work against the
   original acceptance criteria. A `not demonstrated` requirement blocks
   acceptance until it is checked, or until an explicit waiver is recorded in
   the ledger row.

**Where the work is written down.** Everything a work item produces is written
into the `.swarm` directory of the workspace it targets:
`.swarm/requirements/<work-item>.md` (the requirement set),
`.swarm/decisions/<YYYY-MM-DD>-<slug>.md` (a decision that changes the work
item) and `.swarm/reports/<work-item>-<lane>.md` (what a lane reported). The
requirement file and the board task carry the same requirement; when they
disagree, the file wins and the disagreement is reported.

**Roles.** *Developer* implements and writes the implementation smoke test.
*Tester* derives the checks from the requirement and owns one test file per
function. *Reviewer* reviews independently and produces the requirement
verdict table. *Coordinator* plans, dispatches, integrates and accepts.

**Every lane reports the same shape:** the investigation question, the
evidence and where it lives, the findings, the assumptions and their
confidence, any material unresolved question, the recommended next action,
and whether the exit criteria are satisfied.

**Independent verification.** This host has no native review or judge command,
so the Coordinator reviews its own diff and states what it verified, or spends
a Reviewer lane — one verification run at acceptance, and a second one is the
user's to start.

## What this bundle has been run against

This bundle has been run against three test beds: one that asked whether the
workflow, the host surfaces and code quality hold when a swarm runs the work;
one that asked whether a lane that loads the craft guidance produces a
different artefact from a lane that does not; and one that asked whether the
workflow holds when the same contract is implemented across five languages.
Their requirement sets and findings live in this repository's `.swarm/` corpus
(`.swarm/requirements/` and `.swarm/reports/`). Two findings are worth
reading before quoting any number — the craft comparison is between two briefs
and not two environments, and one material cross-language divergence (Go
accepts an unknown record key) is left open on purpose.

## Install

**One route: the GitHub address.** In the desktop app open **Plugins → Add
plugin** and paste

```
github:vanpipy/dsh-swarm-workflow
```

or on the command line:

```
dsh plugin --profile desktop add github:vanpipy/dsh-swarm-workflow
```

Two things have to be true before that works:

* **Git on the machine's PATH.** The host resolves a git address by running
  `git ls-remote`, and the app inherits the PATH it was launched with — so
  Git has to be installed (on Windows: `C:\Program Files\Git\cmd`), added to
  the user PATH, and the app restarted once.
* **The Agent Teams rows enabled** in the profile
  (`include:agent-team`, `include:tool-agent-team`, `include:ui-agent-team`) —
  that is what makes the native-team path available. A plain delegated
  subagent works too, with a reduced toolkit.

Then:

1. **Start a new session.** A bundle's code is fixed for the life of a
   session; the prompt files are re-read when they change and the skill is
   re-registered on every re-apply — but validate changed behaviour in a new
   session.
2. **Check it:** run `/swarm`. It prints the live delegation and
   coordination surfaces of the current session.

The profile records the plugin as a git dependency of that repository, so the
installed copy lives in the profile (`node_modules/dsh-swarm-workflow`). To
move to a newer commit, publish it and run the install command again.

Two things about that install are worth knowing before you touch it:

* **The manifest names a branch; the lockfile names a commit.** The profile's
  `package.json` records `github:vanpipy/dsh-swarm-workflow`, and a git
  dependency without a revision follows the default branch. The commit that is
  really installed is pinned in `pnpm-lock.yaml` — read that file, not the
  manifest, to know what runs, and pin the commit yourself when you install:
  `github:vanpipy/dsh-swarm-workflow#<commit>`.
* **The installed copy is hard-linked into the package store.** pnpm links the
  files instead of copying them, so a file edited in place under
  `node_modules/dsh-swarm-workflow` is edited in the store too, for every
  project on that version. Change the checkout, not the installed copy.

Two things about that install are worth knowing before you touch it:

* **The manifest names a branch; the lockfile names a commit.** The profile's
  `package.json` records `github:vanpipy/dsh-swarm-workflow`, and a git
  dependency without a revision follows the default branch. The commit that
  really runs is pinned in `pnpm-lock.yaml` — read that file, not the manifest,
  to know what is installed. A `pnpm update` moves the pin.
* **The installed copy is hard-linked into the package store.** pnpm links the
  files instead of copying them, so a file edited in place under
  `node_modules/dsh-swarm-workflow` is edited in the store too, for every
  project on that version. Change the checkout, never the installed copy.

## Develop

The repository is also the checkout you edit. To work on the plugin itself,
install the bundle from the local path instead of from GitHub:

```
plugin_manager install_bundle   target=D:\project\dsh-plugins\dsh-swarm-workflow
```

The bundle is installed from that path, so an edit is picked up after a
re-apply:

```
plugin_manager set_plugin   include:swarm-workflow   enabled=false
plugin_manager set_plugin   include:swarm-workflow   enabled=true
```

Off then on is the live proof: the `swarm-engineering` skill leaves the skill
catalog and comes back. The local path is a development convenience — it is
not the install route.

## Uninstall and rename

* `plugin_manager remove_bundle dsh-swarm-workflow` — the skill leaves the
  catalog at once.
* A bundle that was installed by **linking** a checkout leaves the
  `node_modules` junction behind. Remove it with
  `cmd /c rmdir <profile>\node_modules\dsh-swarm-workflow` — the junction
  only, never `/s`.
* To go back from a linked install to the published package, restore the
  profile's own `package.json` and `pnpm-lock.yaml` and then reinstall **with
  `--force`**: `pnpm install --frozen-lockfile --force`. The force matters.
  Without it pnpm answers "Already up to date" and leaves the checkout's
  junction in `node_modules`, so the manifest claims the published package
  while the directory is still the checkout — a fork the manifest cannot see.
  An older backup of the profile restores an older **commit of the plugin**, so
  read the commit in `pnpm-lock.yaml` before you restore one.
* To move the install to another repository, remove the bundle **first**, then
  install from the new address: two bundles contributing the same row id is a
  conflict. The scope lives in four places: `package.json`'s name, the patch
  row's name, `client.js`'s module id, and the skill's `source` in `index.js`.

## Files

```
index.js                      the plugin: prompt section, skill, tools, /swarm command
prompt-overlay.md             the global execution policy (the user's text, adapted to this host — the adaptation map lives in .swarm/decisions/)
swarm-prompt.md               the delegation briefing (the user's text, adapted to this host — the adaptation map lives in .swarm/decisions/)
skills/swarm-engineering/swarm-engineering.md  the role methods (the user's text, adapted to this host — the adaptation map lives in .swarm/decisions/)
skills/swarm-engineering/shared.md   the shared craft every lane uses (the plugin's prose)
skills/swarm-engineering/developer.md  the developer's craft (the plugin's prose)
skills/swarm-engineering/tester.md   the tester's craft (the plugin's prose)
skills/swarm-engineering/reviewer.md the reviewer's craft (the plugin's prose)
skills/swarm-engineering/languages/  the language pieces, one file per language (python, java, go, typescript, rust)
craft/                       the runtime craft injection: `craft-map.json` is the mapping table, `inject.mjs` decides what a turn earns, `craft-notice.md` is the passage the prompt carries
cordis.patch.yml              the profile row (id: swarm-workflow)
client.js, locale/, icon.svg  the Web-GUI side: the board card, the composer dock entry and the review queue page (the card and the page render the English literals today, so the locale files are carried for the face that is not wired up yet and no code path reads them)
package.json                   the manifest: the name, the version, and the `files` allowlist that decides what ships
README.md                     this file: what the bundle does, how it is installed, and how it is checked
test/                         the suite that travels with the bundle
tools/task-graph/             the task-graph derivation the `swarm_graph` tool runs: `derive.mjs` reads the artefacts, `ops.mjs` answers the five questions, `index.mjs` is the entry point, `cli.mjs` and `build.mjs` are the command line
tools/review/                 the review queue the `swarm_review` tool reads and writes: `item.mjs` holds the item's shape — the states, the verdicts, the severities — `scan.mjs` derives the items the workspace's own artefacts propose, `store.mjs` owns the item files and the ids they may carry, `repo.mjs` reads the repository facts — the directory, the feature branch, the upstream branch — and it is the only module that calls git, and `index.mjs` is the entry point
tools/code-style/               the style measurement: `check.mjs` takes an implementation and reports, `rules.mjs` holds the corpus's own rule texts and the anchoring check that refuses to measure a rule that has moved, `detectors.mjs` decides the clauses a line's shape can decide — counts and places, no score, no grade — and `semantic.mjs` asks the compiler for the clauses a declaration's kind decides, through the LSP provider's own in-process client (`node tools/code-style/check.mjs <path>`)
tools/lsp/                     the compiler-backed LSP provider: `index.mjs` finds an interpreter, a JDK, a Go toolchain or the TypeScript compiler and answers the seam's four operations for Python, for Java, for Go and for TypeScript/JavaScript — and the fifth question `documentSymbols`, which the style measurement asks in process, so the host's own seam keeps its four — `python-semantics/python-semantics.py` is the analyzer that reads the interpreter's own front end (`ast` and `symtable`), `java-semantics/JavaSemantics.java` is the analyzer that reads javac's own semantic model (`com.sun.source`), `go-semantics/go-semantics.go` is the analyzer that reads the Go toolchain's own type checker (`go/types`), and `typescript-semantics/typescript-semantics.mjs` is the front end that reads the TypeScript compiler's own language service, in process
tools/lane/                    the lane's own activity, measured: `activity.mjs` reads the host's session record and reports what a lane did — the turns, the steps, the reads per path, the edits, the compactions, the distance from the last edit — and the verdict, decided turn by turn, so a lane that is looping is told apart from a lane that is thinking
GRAPH-CAPABILITY.md           the task graph written down: every node and edge type, the rule behind each edge, the five questions, the id conventions, and what is a cache
```

## Tests

```
npm test
```

The runner starts every suite in its own process and exits non-zero when one
fails, and its last line names how many suites ran and how many checks they
made (`ALL SUITES PASSED (31 suites, N checks)`). The suites under `test/` cover
the prompt composition and gating (`render-prompt.test.mjs`), the primitives
against stub host services (`swarm-tools.test.mjs`), the derived task graph and
its own tool (`swarm-graph.test.mjs`), the review queue and its own tool
(`review-queue.test.mjs`), the review queue page and the switch on its own row
under the Components row of the plugin's own page that shows or hides its
sidebar row
(`review-queue-page.test.mjs`), the plugin's own settings field — the volatile
`showReviewQueueInSidebar` and the request to the host's settings service not to
generate a second page for it
(`settings-config.test.mjs`), the parsing and
registration timing (`gating.test.mjs`), the verbatim guarantee — that the
shipped text still carries the user's own anchors and none of the host's
(`verbatim.test.mjs`) — and the skill re-registration stamp, which has to cover
the skill file and every craft file (`skill-stamp.test.mjs`),
the craft wiring — that the bundle names the craft files, that each path is
resolved where the bundle lives, that each craft file is registered as a skill
of its own, and that a CRLF checkout still composes (`method.test.mjs`), the
runtime craft injection — that the mapping table names only sections the
shipped files have, that a request is turned into the sections that answer it,
and that the sections are delivered with the turn, once (`craft-inject.test.mjs`), and
the encoding of the shipped text — that every text file is valid UTF-8 and that
no replacement character, byte order mark or mojibake signature survived in any
file the scan reaches (`encoding.test.mjs`), the live capability block
— that every surface the swarm workflow can use is probed, reported present or
named absent (`capability-probe.test.mjs`), the client half — that it registers
the board as a tool view keyed by the plugin's own wire tool name and that the
dock entry carries a label (`client-registration.test.mjs`), and the truth of the
shipped craft rules — that a rule which was wrong does not come back: each of
them is held by a check that fails on the old text and on the text that
replaced it (`craft-truth.test.mjs`), the craft's worked examples: that every declared example is present in the named file and section exactly as written, that every rule id it names resolves to a rule in that section, that no example carries a placeholder and that no craft file carries an outbound url (`craft-examples.test.mjs`), and the command line and the cache writer
— that a value flag reads its value in either spelling, that a flag without its
value fails loudly instead of guessing, that the five operations answer, and
that the cache writer writes where it was told and labels the snapshot as the
cache it is (`task-graph-cli.test.mjs`, `task-graph-build.test.mjs`). The bundle's
own coverage: that every shipped module is named by a test — a reference by path
counts, so a suite that drives a module as a child process still counts as
naming it — that no module has grown past its recorded line span, and that no
module's longest function has grown past its recorded span
(`module-coverage.test.mjs`). And the graph's five answers are held still: a
frozen corpus fixture is built in a throwaway workspace, the five answers are
compared in full against a golden file — the whole JSON, not a field — and
exactly two things are normalised before the comparison: the volatile
timestamps and the absolute workspace root, which differs on every run
(`task-graph-ops.test.mjs`). And the style measurement is held still itself:
that it decides each of the fifteen corpus rules it names and cites the rule id
and the place, that it refuses to measure when a rule it implements has moved in
the corpus, that a file the corpus has no rule set for is named as not measured
rather than guessed at, that it writes nothing, and that it reports counts and
no score (`style-check.test.mjs`) — and that the clauses a DECLARATION's kind
decides are measured from the compiler's own answer: the oracle is named on
every finding, a violation both passes see is reported once, and a compiler
that cannot answer is named as not measured with its reason. And the LSP provider is held still against the seam and
against the compilers: that the plugin registers exactly one provider, that the
provider claims `.py`, `.java` and `.go` and the seam routes each query to it with the
language id it mapped, that a host without the seam still activates and
registers no LSP tool, that the tool turns the model's one-based coordinates
into the seam's zero-based positions and surfaces the seam's own failure codes,
that the provider refuses to answer — claiming no location — when there is no
interpreter to answer from, names the JDK to set when there is no Java compiler
to answer from, names the Go toolchain to set when there is no Go toolchain to
answer from, and that, where a compiler exists, the answers are the
compiler's and not a text search's: for Python a shadowed name resolves to the
binding the compiler resolved, a builtin claims no location, and an import
names the imported module's own file; for Java a name shadowed by a local
resolves to the local, an overloaded name resolves to the overload the argument
type chooses, an inherited member resolves to the superclass's own file, and an
interface method resolves to the implementation; for Go a field shadowed by a
local resolves to the one under the cursor, the field and the local keep their
own reference sets, a promoted member resolves to the field it was promoted
from, and an interface method resolves to the method that implements it
(`lsp-provider.test.mjs`); and for TypeScript a name imported across a module
boundary resolves to the declaration that import names, the reference set keeps
the import clause among its binding sites, and a JavaScript file is answered by
the same compiler (`lsp-provider.test.mjs`). Each front end is held still on its own: that the Python analyzer tells a module-level constant from a variable by the constant form, and follows an import to the definition it names and to the use sites in the importing file (`lsp-python.test.mjs`); that the Java analyzer refuses a file that does not compile and names the compiler's own diagnostic, resolves an imported type across the packages under either workspace root, and answers a whole package at once (`lsp-java.test.mjs`); that the Go analyzer leaves the defining package and answers a use site in the importing package with the declaration that use names (`lsp-go.test.mjs`); that the TypeScript front end answers a name across a module boundary from the compiler's own program, keeps the import clause among the binding sites, answers a JavaScript file with the same compiler, and refuses the symbol question it does not serve (`lsp-typescript.test.mjs`); and that the seam refuses an operation it does not serve instead of answering an empty one (`lsp-seam.test.mjs`). And the lane's own activity is held still: that a lane is found by its session id, by a substring of its label and by its parent session, that a lane which re-reads one path, compacts and never edits is reported thrashing while a lane that edits is reported working and a lane that only reads is reported reading, that a lane that has been silent is reported idle with the verdict of its last turn named beside it, that one file read by two spellings is one file, that the distance from the last edit is reported in steps, that a lane that is not there and a transcript that cannot be decoded are both refused by name, and that the store is read and never written (`lane-activity.test.mjs`). And the shipped prompt is held still against itself: that every rule the bundle states is present in the file that owns it and in no other file, that the file which lost a rule carries the pointer that names its home, that no long sentence of the shipped prompt is stated twice except the two mirrors the source names — the policy and its method mirror, and the craft files' shared core — and that the four prompt files stay inside the size budget the round reached (`prompt-dedup.test.mjs`). And the bundle is held still against the installed host: the host's own packed container is read, the host's own agent registry build is read out of it and checked for the members it carries, a path the container does not carry reads as null instead of raising, the host's own cordis runtime is extracted from it, the bundle is applied to a context that runtime built, and the prompt is assembled for the Coordinator, for a delegated worker and for a delegated worker the host cannot place — three different answers, and none of them raises (`host-runtime.test.mjs`). The report the measurement writes is held still too: that one path base runs through the whole report, that the walk skips the directories that hold no source, that the files the compiler refused are listed as a list, and that the oracle's reason names the refusal (`style-report.test.mjs`). The method
suite also reads the craft files
themselves: it asserts that each of the nine still carries the sections its
design names — the three checks and the twelve shared pieces in the shared
craft, and the nineteen numbered sections each language file carries, which are
the same count but not the same titles — and that every one of them stays
host-neutral — no plugin marker, no host name, no machine path, and no surface
of another host. The
gating suite runs the same scenarios twice: against the host's real runtime
when this machine has one, and against a local model of the host's service
semantics (`test/lib/cordis-model.mjs`) when it does not — so the suite runs on
a machine with no DSH host at all.

The method suite also checks the README against the bundle itself: that the
README claims no unmodified shipping of the shipped text, that it names the
map where the adaptation is recorded, and that the suite count it states is the
count the runner runs. The checks read the claims themselves, not a copy of the
wording, so a legitimate rewording does not break them.

## Notes

* The compiler-backed arms measure on the installed host. The provider asks the
  host for its runtime payload (`DSH_PRIMARY_RUNTIME`) and offers the
  interpreter under it, so the Python front end answers inside the running app
  without a user-scope environment variable that a running process cannot
  inherit. The suite finds that payload by itself — in the install roots it
  already knows — and reports the adoption (`HOST RUNTIME: the installed
  host's payload = …`), so `npm test` measures the compiler-backed arms on the
  installed host with nothing set by hand. Java and Go are the machine's own:
  the host ships no JDK and no Go toolchain.
* The TypeScript compiler is the bundle's own: `typescript` is a dependency of
  `package.json`, so an installed bundle answers TypeScript and JavaScript
  without the machine carrying a toolchain of its own. The front end runs the
  compiler in process, reads the project's own `tsconfig.json` when there is
  one, and refuses with the same code the other arms refuse with
  (`LSP_COMPILER_UNAVAILABLE`) when the compiler cannot be found at all. A
  compiler that loads but does not offer the API the front end drives — a
  language service, and a way to read a source file — is refused by name and
  with the version it reports, so the answer comes from a compiler that can
  answer it.
* The bundle names the host it runs on: `engines.dsh` in `package.json` is
  `^0.3.0-rc.1`, so the host's own compatibility preflight refuses this bundle
  on a host it cannot run it on, instead of loading it and failing later. The
  surfaces the bundle reads are the tree root (`ctx.subagents.rootOf()`), the
  creator of a session (`session.header.parentSession`), a session's child
  lanes (`ctx.subagents.listDescendants()`), the tools a session can call
  (`ctx.tools.getAll()`) and whether a session is in a team
  (`ctx.agentTeams.isEnabled()`). Each read has a fallback for a host that
  lacks the service behind it, so the bundle still loads and still ships a
  prompt there.
* The plugin describes the **live** host. The prompt is rendered per
  assembly from the bundled files and the host's tool registry, and a bullet
  whose tool is missing is dropped instead of shown. Do not hand-write host
  facts into the shipped text.
* `swarm_worktree` appears only where the host exposes the worktree service
  (the `worktrees` bundle). Where it is absent, the prompt says so.
* The execution policy, the delegation briefing and the skill text are the
  user's own text, carried from the canonical and adapted to this host where
  the canonical named a surface this host does not have. Every adaptation is
  named, with the host surface it replaces, in the decision record under
  `.swarm/decisions/` in this bundle's repository, and the plugin composes a
  view of the shipped text instead of editing it.
* The files under `skills/swarm-engineering/` are plugin prose as well: the
  craft guidance, kept in their own directory under the skill they belong to so
  it can grow without touching the user's text. The bundle names
  them, every brief names the file and the piece that applies, each one is
  registered as a skill of its own, and they are never composed into a prompt —
  a lane loads the skill it was pointed at.
