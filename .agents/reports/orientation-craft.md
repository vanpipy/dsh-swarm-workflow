# Orientation — the craft guidance under `skills/swarm-engineering/`

Lane: analyst (read-only). Requirement carrier: shared task `task-1`, durable copy
`.agents/requirements/orientation.md` (lines 16–22).

Requirement under this lane:

> The craft guidance under skills/swarm-engineering/ is characterized: each file's
> section list is reported, and each file's registered skill name is reported.
>     check: one entry per craft file (shared, developer, tester, reviewer, python,
>     java, go, typescript, rust) carrying its sections and the skill name it
>     registers under, read from the file itself.
>     source: the assignment

**Verdict: `task-1` — met.** All nine craft files were read in full or by complete
heading enumeration, each frontmatter was dumped byte-wise, and the registration
path was traced through `index.js`. Evidence is below, per file and per claim.

Everything in this report was read out of the files themselves. The one exception is
flagged explicitly in §7.

---

## 1. The nine craft files

The plugin's own map is `index.js:71-81`:

```js
const CRAFT_FILES = {
  shared: './skills/swarm-engineering/shared.md',
  developer: './skills/swarm-engineering/developer.md',
  tester: './skills/swarm-engineering/tester.md',
  reviewer: './skills/swarm-engineering/reviewer.md',
  python: './skills/swarm-engineering/languages/python.md',
  java: './skills/swarm-engineering/languages/java.md',
  go: './skills/swarm-engineering/languages/go.md',
  typescript: './skills/swarm-engineering/languages/typescript.md',
  rust: './skills/swarm-engineering/languages/rust.md',
}
```

| # | Path (relative to the bundle root) | Bytes | Registered skill name | Name source |
|---|---|---|---|---|
| 1 | `skills/swarm-engineering/shared.md` | 14,762 | `swarm-craft-shared` | frontmatter `name:` (line 2) |
| 2 | `skills/swarm-engineering/developer.md` | 7,521 | `swarm-craft-developer` | frontmatter `name:` (line 2) |
| 3 | `skills/swarm-engineering/tester.md` | 6,964 | `swarm-craft-tester` | frontmatter `name:` (line 2) |
| 4 | `skills/swarm-engineering/reviewer.md` | 5,858 | `swarm-craft-reviewer` | frontmatter `name:` (line 2) |
| 5 | `skills/swarm-engineering/languages/python.md` | 9,638 | `swarm-craft-python` | frontmatter `name:` (line 2) |
| 6 | `skills/swarm-engineering/languages/java.md` | 10,107 | `swarm-craft-java` | frontmatter `name:` (line 2) |
| 7 | `skills/swarm-engineering/languages/go.md` | 11,783 | `swarm-craft-go` | frontmatter `name:` (line 2) |
| 8 | `skills/swarm-engineering/languages/typescript.md` | 10,740 | `swarm-craft-typescript` | frontmatter `name:` (line 2) |
| 9 | `skills/swarm-engineering/languages/rust.md` | 11,177 | `swarm-craft-rust` | frontmatter `name:` (line 2) |

**Every one of the nine carries a `name:` in its frontmatter, so the frontmatter always
wins.** `index.js:288-310` (`parseSkillFile`) reads the frontmatter and returns
`name: fields.name ?? fallbackName` (line 299); the fallback is only used when a file
has no frontmatter at all (line 291). The fallback is `fallbackSkillName()` at
`index.js:194-198`:

```js
function fallbackSkillName(file) {
  if (file === SKILL_FILE) return 'swarm-engineering'
  const base = file.split('/').pop()?.replace(/\.md$/, '') ?? 'craft'
  return `swarm-craft-${base}`
}
```

For all nine craft files the fallback would produce **the same string** the frontmatter
states (`shared` → `swarm-craft-shared`, `python` → `swarm-craft-python`, …), because the
fallback takes the file's base name. So the registered name is the same either way —
but it is the **frontmatter** that supplies it in every case.

**Registration order** (`index.js:1411`, `files = [SKILL_FILE, ...Object.values(CRAFT_FILES)]`):
`swarm-engineering`, `swarm-craft-shared`, `swarm-craft-developer`, `swarm-craft-tester`,
`swarm-craft-reviewer`, `swarm-craft-python`, `swarm-craft-java`, `swarm-craft-go`,
`swarm-craft-typescript`, `swarm-craft-rust`.

**Two facts about what is actually registered** (`index.js:1432-1444`):

* `description: HOST_NOTE + parsed.description` — the file's own `description:` stays
  byte-for-byte, but the host note is **prepended** to it. `HOST_NOTE`
  (`index.js:207-208`) is: *"On this host the runtime is DeepSeek Harness, not Jcode: the
  methods are the same, and the live surfaces are the ones the runtime note names. "*
  So the catalog line an agent reads is **not** the frontmatter line verbatim — it is the
  frontmatter line behind that host sentence. This is the plugin's doing, not the craft
  file's: the craft files themselves name no host (§6).
* `whenToUse` is the file's own `whenToUse` when it has one; for the main skill file the
  plugin substitutes `MAIN_WHEN_TO_USE` (`index.js:179-180`), and a craft file with no
  `whenToUse` would fall back to `DEFAULT_WHEN_TO_USE` (`index.js:183-184`). All nine
  craft files have their own `whenToUse`, so the fallback never fires for them.

---

## 2. Per-file detail

### 2.1 `skills/swarm-engineering/shared.md` — 14,762 B, 298 lines → `swarm-craft-shared`

Frontmatter, verbatim:

```
name: swarm-craft-shared
description: The shared craft every lane works by - the three checks that hold in every language, the pieces that shape the code, and the same piece in another stack.
whenToUse: Read in any lane before a non-trivial edit: the core the role files apply.
```

Sections, in file order:

* `# The shared craft` (title)
* `## 1. How to use this file`
* `## 2. The three checks that hold in every language`
  * `### 2.1 Make the check falsifiable`
  * `### 2.2 Re-derive every number a second way`
  * `### 2.3 Validate where the artifact runs`
* `## 3. The pieces that hold in every language`
  * `### 3.1 Boundaries and modules`
  * `### 3.2 Types and contracts`
  * `### 3.3 Errors, exit codes and streams`
  * `### 3.4 Dependencies and the standard library`
  * `### 3.5 State, data and its shape`
  * `### 3.6 Time, concurrency and ordering`
  * `### 3.7 Input, output and the outside world`
  * `### 3.8 Performance, and how you know`
  * `### 3.9 Tests and test design`
  * `### 3.10 Security and secrets`
  * `### 3.11 Diagnostics and logging`
  * `### 3.12 Naming, comments and documentation`
* `## 4. The same piece in another stack`
* `## 5. What this directory does not cover`

**What it is for:** the language-agnostic core every lane works by — the three checks, the
twelve pieces, and a short version of the same piece in six other stacks.

### 2.2 `skills/swarm-engineering/developer.md` — 7,521 B, 141 lines → `swarm-craft-developer`

```
name: swarm-craft-developer
description: The developer's craft - name the target before the edit, shape the change, make the code say what it means, prove it as you go.
whenToUse: Read in a Developer lane before it changes code.
```

* `# The developer's craft`
* `## 1. How to use this file`
* `## 2. Name the target before the edit`
* `## 3. Shape the change`
* `## 4. Make the code say what it means`
* `## 5. Prove it as you go`
* `## 6. The language pieces`

**What it is for:** how a Developer lane applies the shared core while writing — naming
the target, shaping the diff, making the finished code self-explanatory, and proving the
behaviour as the edit lands.

### 2.3 `skills/swarm-engineering/tester.md` — 6,964 B, 136 lines → `swarm-craft-tester`

```
name: swarm-craft-tester
description: The tester's craft - choose the oracle, make the check discriminate, cover the boundary rather than the middle, prove the check can fail, report honestly.
whenToUse: Read in a Tester lane before it writes or judges a check.
```

* `# The tester's craft`
* `## 1. How to use this file`
* `## 2. Choose the oracle`
* `## 3. Make the check discriminate`
* `## 4. Cover the boundary, not the middle`
* `## 5. Prove the check can fail`
* `## 6. Report honestly`

**What it is for:** the craft of a check — picking an observable oracle, making the check
able to give two different answers, covering the edges instead of the middle, showing the
check can fail, and reporting the four outcomes (passed / failed / blocked / not tested)
apart.

### 2.4 `skills/swarm-engineering/reviewer.md` — 5,858 B, 124 lines → `swarm-craft-reviewer`

```
name: swarm-craft-reviewer
description: The reviewer's craft - read the change as a claim, re-derive the evidence yourself, hunt the check that cannot fail, name what you did not check.
whenToUse: Read in a Reviewer lane before it reviews a change.
```

* `# The reviewer's craft`
* `## 1. How to use this file`
* `## 2. Read the change as a claim`
* `## 3. Re-derive the evidence yourself`
* `## 4. The review smells`
* `## 5. Hunt the check that cannot fail`
* `## 6. Name what you did not check`
* `## 7. The severity vocabulary`

**What it is for:** how a Reviewer lane reads somebody else's change as a claim, re-derives
the reporter's evidence itself, hunts the check that cannot fail, fixes its severity
vocabulary to four terms, and states the boundary of what it did not check.

### 2.5 The five language files — one section per topic

All five share the same shape: a `# The <Language> pieces` title, `## 0. How to use this
file`, then **nineteen numbered topic sections, §1–§19**. Section count = 20 `##`
headings per file, of which §0 is the usage preamble and §1–§19 are the topics.

The nineteen topics, with the exact title each file gives them:

| § | Title (python / java / typescript / rust) | Title (go) |
|---|---|---|
| 1 | The surface: layout, packaging, the version floor | *same* |
| 2 | Typing | Typing *(typescript: "Typing and the compiler options")* |
| 3 | Data modelling | *same* |
| 4 | Collections and the standard library | *same* |
| 5 | Iteration and laziness | Iteration and the loop variable |
| 6 | Errors | *same* *(rust: "Errors and the Result type")* |
| 7 | Resources | *same* |
| 8 | Files and paths | *same* |
| 9 | The shell and the outside world | *same* |
| 10 | Time and clocks | *same* |
| 11 | Concurrency | *same* |
| 12 | Testing | *same* |
| 13 | The command line | *same* |
| 14 | Performance | *same* |
| 15 | Style, naming and docstrings | *same* *(java: "Style, naming and documentation comments")* |
| 16 | Dependencies and environments | *same* |
| 17 | Logging and diagnostics | *same* |
| 18 | Security | *same* |
| 19 | The common traps | *same* |

Four of the twenty headings are worded differently in one language each (§2 typescript,
§5 go, §6 rust, §15 java); the nineteen **topics** are the same in all five. That is what
`shared.md:26-29` means by *"each one carries the same nineteen sections in that language's
own idioms"*, and the plugin's own test encodes the per-language titles exactly this way
(`test/method.test.mjs:88-221`).

| # | Path | Bytes | Lines | Registered name | `description:` (verbatim) | `whenToUse:` (verbatim) |
|---|---|---|---|---|---|---|
| 5 | `skills/swarm-engineering/languages/python.md` | 9,638 | 220 | `swarm-craft-python` | The Python pieces - the idioms, the version floors and the traps, one section per topic. | Read in any lane that changes Python code, before it changes it. |
| 6 | `skills/swarm-engineering/languages/java.md` | 10,107 | 222 | `swarm-craft-java` | The Java pieces - the idioms, the version floors and the traps, one section per topic. | Read in any lane that changes Java code, before it changes it. |
| 7 | `skills/swarm-engineering/languages/go.md` | 11,783 | 222 | `swarm-craft-go` | The Go pieces - the idioms, the version floors and the traps, one section per topic. | Read in any lane that changes Go code, before it changes it. |
| 8 | `skills/swarm-engineering/languages/typescript.md` | 10,740 | 202 | `swarm-craft-typescript` | The TypeScript pieces - the idioms, the version floors and the traps, one section per topic. | Read in any lane that changes TypeScript code, before it changes it. |
| 9 | `skills/swarm-engineering/languages/rust.md` | 11,177 | 228 | `swarm-craft-rust` | The Rust pieces - the idioms, the version floors and the traps, one section per topic. | Read in any lane that changes Rust code, before it changes it. |

All frontmatter is plain ASCII (verified: no non-ASCII byte in any of the 45 frontmatter
lines). The hyphen in `pieces - the idioms` is an ASCII `-`, not an em dash.

**What each is for:** the idioms of one language — the layout and packaging rules, the
version floor, the type model, the collection and iteration choices, error handling,
resources, files and paths, the shell boundary, time and clocks, concurrency, testing,
the command line, performance, style, dependencies, logging, security, and the traps the
language has shipped — in that language's own words.

---

## 3. `shared.md`'s three checks (quoted as the file gives them)

`shared.md` §2, "The three checks that hold in every language":

1. **`### 2.1 Make the check falsifiable`**
2. **`### 2.2 Re-derive every number a second way`**
3. **`### 2.3 Validate where the artifact runs`**

Each carries the same three labels: `**The principle.**`, `**In practice.**`,
`**How you show it.**`. `shared.md:39-40` says of them: *"These three are not in the
skill, and they are the difference between a lane that finished and a lane that knows
whether it finished."*

The plugin's own suite encodes the same three names (`test/method.test.mjs:223-228`).

---

## 4. The twelve pieces `shared.md` names

`shared.md` §3, "The pieces that hold in every language" — `shared.md:90-94` describes
each as *"a set of rules with a named trap"*, and §92-94 notes the worked examples are
Python but *"the rules are not Python's"*.

1. `### 3.1 Boundaries and modules`
2. `### 3.2 Types and contracts`
3. `### 3.3 Errors, exit codes and streams`
4. `### 3.4 Dependencies and the standard library`
5. `### 3.5 State, data and its shape`
6. `### 3.6 Time, concurrency and ordering`
7. `### 3.7 Input, output and the outside world`
8. `### 3.8 Performance, and how you know`
9. `### 3.9 Tests and test design`
10. `### 3.10 Security and secrets`
11. `### 3.11 Diagnostics and logging`
12. `### 3.12 Naming, comments and documentation`

Same twelve names in `test/method.test.mjs:231-245`.

**Related, in `shared.md` §4, "The same piece in another stack"** (`shared.md:241-285`):
seven stacks get a paragraph each — **TypeScript and JavaScript**, **Go**, **Rust**, **Java
and Kotlin**, **C#**, **Ruby**, **Shell**. Note that C#, Ruby and Shell have **no language
file** in the bundle; they live only here.

---

## 5. The nineteen topics the language files claim to cover

`shared.md:26-29`: *"The language files that ship with this bundle are
`languages/python.md`, `languages/java.md`, `languages/go.md`, `languages/typescript.md` and
`languages/rust.md`; each one carries the same nineteen sections in that language's own
idioms."*

The nineteen topics = §1–§19 of every language file (the table in §2.5 above). §0
("How to use this file") is the preamble, not a topic. The file names the same five
languages and the same nineteen sections; `index.js:71-81` ships exactly those five
language files; `test/method.test.mjs:88-221` asserts the exact per-language §0–§19
heading list.

Each language file's §0 states its own division of labour, e.g. `python.md:10-13`:
*"The `swarm-engineering` skill owns the **process** — what a lane does, what it reports —
and `../shared.md` owns the **shared pieces** that hold in every language. This file owns
the **idioms**."* (The relative path `../shared.md` from `languages/python.md` resolves to
`skills/swarm-engineering/shared.md` — correct.)

---

## 6. Host-neutrality: the falsifiable claim, and the literal evidence

### 6.1 The claim, and where it is made falsifiable

`test/method.test.mjs:18-20`: *"Every file is host-neutral on purpose: it names no host,
no machine path and no plugin marker, so the craft travels with the bundle wherever it is
installed."* The suite enforces it per file, eight assertions each
(`test/method.test.mjs:456-467`):

```js
for (const craft of CRAFT_FILES) {
  check(`craft: ${craft.name} carries no plugin marker`, () => !/<!--\s*swarm:/i.test(craft.text))
  check(`craft: ${craft.name} carries no gating fragment`, () => !/swarm:requires/i.test(craft.text))
  check(`craft: ${craft.name} carries no host prose`, () => !/deepseek harness/i.test(craft.text))
  check(`craft: ${craft.name} does not name the host note`, () => !/runtime-note/i.test(craft.text))
  check(`craft: ${craft.name} carries no unresolved token`, () => !CRAFT_TOKEN.test(craft.text))
  check(`craft: ${craft.name} names no absolute path of any drive`, () => !/(?<![A-Za-z0-9])[A-Za-z]:[\\/]/.test(craft.text))
  check(`craft: ${craft.name} names no D: path of this machine`, () => !craft.text.includes('D:\\'))
  check(`craft: ${craft.name} names no C: path of this machine`, () => !craft.text.includes('C:\\'))
}
```

(`CRAFT_TOKEN` = `/\{\{swarm:[a-z-]+\}\}/`, `test/method.test.mjs:247`.)

### 6.2 The literal search I ran, over the nine craft files only

Pattern (case-sensitive): `swarm:requires|swarm:note|\{\{swarm:|Jcode|DeepSeek|DSH|D:\\|C:\\|~/`

```
shared.md       bytes=14762  hits=0
developer.md    bytes=7521   hits=0
tester.md       bytes=6964   hits=0
reviewer.md     bytes=5858   hits=0
python.md       bytes=9638   hits=0
java.md         bytes=10107  hits=0
go.md           bytes=11783  hits=0
typescript.md   bytes=10740  hits=0
rust.md         bytes=11177  hits=0
```

**Zero hits in all nine files. No line of any of the nine craft files carries a plugin
marker, a host name, or a machine path.**

Wider case-insensitive sweep — `swarm:|jcode|deepseek|\bdsh\b|[a-z]:\\|~[/\\]|/home/|/Users/|windows|powershell|macos|linux`
— returned **exactly one hit in all nine files**:

```
rust.md:108: * On Windows a `.bat` or `.cmd` target still goes through `cmd.exe`.
```

That is a **platform fact about Rust's `std::process::Command`**, not a host name, a
plugin marker, or a path — but it is the one line in the nine files that names an
operating system, and I am reporting it rather than rounding it away.

### 6.3 The contrast that proves the search was pointed the right way

The same pattern over the whole `skills/swarm-engineering/` directory **does** hit — but
only in `swarm-engineering.md`, the role-methods file that is out of my scope:

```
skills/swarm-engineering/swarm-engineering.md:3:  description: Engineering execution methods for Jcode Swarm workers. …
skills/swarm-engineering/swarm-engineering.md:594: Workers must follow the actual runtime capabilities and tool restrictions of the active Jcode version.
skills/swarm-engineering/swarm-engineering.md:630: Jcode has no separate requirements file. …
skills/swarm-engineering/swarm-engineering.md:650: Jcode verifies independently without a worker. …
```

So the host-specific text is deliberately confined to the one file that carries the
process, and the nine craft files carry none of it. The `{{swarm:...}}` tokens that *do*
name craft files live in `runtime-note.md:214` and `runtime-note.md:228` — the note, not
the craft.

---

## 7. Inconsistencies found

Reported, not fixed. Ranked by how much they could mislead a lane.

### 7.1 Material — `tester.md:16-17` misplaces "the review smells"

> "`shared.md`, beside this file, holds the shared core: the three checks that hold in
> every language, the twelve pieces, **the review smells**."

The review smells are in **`reviewer.md` §4 "The review smells"** (`reviewer.md:52-71`),
not in `shared.md`. `shared.md`'s fourth section is "The same piece in another stack"
(`shared.md:241`). The first two clauses of the sentence are accurate; the third points
a Tester at the wrong file. `developer.md:15-18` and `reviewer.md:15-17` describe
`shared.md` correctly, so `tester.md` is the odd one out.

### 7.2 Material — `developer.md:138-139` and `shared.md:26-29` count the language files differently

> developer.md: *"A language that deserves its own file gets one, under `languages/`: the
> same **twelve** pieces, in that language's own idioms."*
> shared.md: *"each one carries the same **nineteen** sections in that language's own
> idioms."*

Both describe the same five language files. The files themselves have **nineteen** topic
sections (§1–§19) and they are **not** organised as the twelve shared pieces — the
mapping is many-to-one (e.g. language §2 Typing ← shared §3.2, language §10 Time and
clocks + §11 Concurrency ← shared §3.6). So "the same twelve pieces" is inaccurate on two
counts; "the same nineteen sections" (shared.md) is the accurate one. This matters
because a brief says "read §6 of the Python craft", and a lane that expected a
piece-shaped §6 would look for the wrong kind of section.

### 7.3 Non-blocking — `test/method.test.mjs:10-16` says five craft files; nine ship

> "Five files ship under `skills/swarm-engineering/`: the shared craft every lane works
> by, the craft of the Developer, of the Tester, of the Reviewer, and the pieces of one
> language (Python today)."

The suite's own `CRAFT_FILES` array (`test/method.test.mjs:25-221`) has **nine** entries,
and `index.js:71-81` ships nine. The header comment is stale prose describing the
five-file design the suite was written for; the assertions underneath it cover all nine.
The same stale framing is echoed in `docs/validation/method-report.md:18` ("the five craft
files themselves … **83 checks**"), which is out of my scope but is the same claim.

### 7.4 Non-blocking — `tester.md:10` drops the skill's name

`developer.md:10` and `reviewer.md:10` write *"The `swarm-engineering` skill owns the
**process**"*; `tester.md:10` writes only *"The skill owns the **process**"*. Nothing
names the skill, so the sentence is ambiguous about which document is meant.

### 7.5 Verified consistent — everything else checked

* Each `description:` maps onto its own body: shared → §2/§3/§4; developer → §2/§4/§5;
  tester → §2/§3/§4/§5/§6; reviewer → §2/§3/§5/§6.
* Each `whenToUse:` matches the role the file is for.
* Every `shared.md` §N.N cross-reference inside the craft files resolves to a real
  heading. `developer.md` §3 cites all twelve pieces (§3.2, §3.1, §3.3, §3.7, §3.5, §3.6,
  §3.4, §3.9, §3.10, §3.8, §3.11, §3.12); `reviewer.md:56` cites `shared.md` §2.1.
* `shared.md:17-23`'s table names `shared.md`, `developer.md`, `tester.md`,
  `reviewer.md`, `languages/<language>.md` — matching the directory and `index.js`.
* The language files' `../shared.md` relative path resolves correctly from `languages/`.

---

## 8. What I could NOT determine

Stated plainly, per the reporting contract.

1. **I did not read the bodies of the five language files beyond the head of each**
   (frontmatter + §0 + the first topic of python.md). Their section *lists* are
   exhaustive and exact — every `##` heading was enumerated by a regex sweep and the
   counts cross-checked against `test/method.test.mjs:88-221` — but I did not verify
   that each of the nineteen sections in each of the five files carries rules, or that
   their advice is sound. The requirement asked for the section list and the registered
   name; that is what this report certifies.
2. **I did not run the test suite.** `test/method.test.mjs` was read as source; its
   checks were not executed, so "the suite asserts X" is a claim about the code, not an
   observed pass. My own §6.2 sweep is an independent run and stands on its own.
3. **I did not read `swarm-engineering.md`** (the role-methods file) except for the four
   lines its host-name grep surfaced, which is out of scope by the assignment. I cannot
   say whether it contains other host-specific claims.
4. **I did not read anything under `docs/`** (out of scope). The two stale-five-files
   references I cite in §7.3 came from a repository-wide grep, not from reading those
   files.
5. **The registered-description string was not observed at runtime.** `HOST_NOTE +
   parsed.description` is read from `index.js:1438`; I did not boot the plugin and read
   the catalog. The concatenation is certain from the source; the exact catalog rendering
   is not something I ran.
6. **Byte counts are the on-disk sizes at read time** and will move if any file changes.

---

## 9. Method

* Read in full: `shared.md`, `developer.md`, `tester.md`, `reviewer.md`.
* Read in full (frontmatter + §0 + topic 1 of python.md) and enumerated every heading of
  all five language files via `^#{1,4} .+` over `skills/swarm-engineering/languages/`.
* Read `index.js:50-109`, `index.js:165-314`, `index.js:1380-1469` (the `CRAFT_FILES`
  map, `fallbackSkillName`, `parseSkillFile`, `syncSkills`).
* Read `test/method.test.mjs:1-300` and `:440-470` to locate the falsifiable
  host-neutrality claim and the suite's own section/piece lists.
* Ran a per-file `Select-String` scan for the host-marker pattern over all nine files
  (§6.2), and a wider case-insensitive sweep for OS names and absolute paths.
* Dumped the first five lines of each of the nine files byte-wise to confirm the
  frontmatter fields and check them for non-ASCII.
* **Wrote exactly one file:** this report. No repository file was modified; no git
  command of any kind was run.
