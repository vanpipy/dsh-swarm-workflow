# Decision — the craft carries worked examples, bounded, gated and asked for

Date: 2026-12-08
Work item: `global-design`
Status: decided by the coordinator; the user's question is answered here and in the design of record §3.6 and round
G7. No shipped file changed.

## The question

The user (2026-12-08): "所以其实除了……我们应该还需要对不同的编程语言出具一份具体的编程实现示例集合吗？比如注释怎么写，SOLID具体的示例之类的？" — besides the six-layer design, should the plugin also ship a concrete set of implementation examples per programming language: how a comment is written, what SOLID looks like in practice.

## What was measured before answering

- **The craft corpus carries no worked example.** Measured across `skills/swarm-engineering/languages/*.md`: no fenced
  code block anywhere. Every snippet is an inline fragment inside a bullet
  (`subprocess.run([...], check=True, capture_output=True, text=True)`). No whole function, no whole error path, no
  whole comment is ever shown.
- **The comment policy is already there; the example is not.** `shared.md` §3.12 carries five bullets on naming and
  comments; each language file's §15 carries the mechanism (a docstring, a `///` comment, a `//` comment). The gap
  is the worked shape, not the rule and not the mechanism.
- **SOLID is absent everywhere.** The 24-topic sweep over the nine craft files finds no dependency-direction or
  substitutability topic. `shared.md` §3.1 (boundaries) and §3.4 (dependencies) are adjacent but do not state it.
- **Examples compete with rules for the delivery budget.** `craft/inject.mjs:142-144, 217, 237`: `maxSections` (5)
  and `maxChars` (6000) are card-wide — the selector keeps a running total and drops the section that would exceed
  it. An example carried inside a section spends the shared budget and silently costs the card other sections.
- **The craft files' parsers are fence-unaware.** `test/method.test.mjs:278-292` (`blocks`) reads any line that
  starts with `#` as a heading, and `:299` (`bullets`) reads any line that starts with `- ` as a bullet, whether or
  not it sits inside a fenced block. A block carrying a `##` line would break the section-order pin.

## The decision

1. **Yes — a worked-example layer, bounded.** At most six examples per language file, at most twelve lines each, one
   per rule family, each bound to a rule id. The corpus grows by at most twenty per cent. An example costs at most
   the prose it replaces.
2. **The seam is the seam of the two layers.** Policy language-neutral (it lands in `practices.md`), mechanism per
   language (§15 and its siblings), example per language only where the shape differs. SOLID becomes the fourteenth
   practice topic — *dependency direction and substitutability* — with one realisation bullet and **one** worked
   example per language, not five principles per language.
3. **Examples never ship before the rules they demonstrate.** They come after G1 (the rules are true) and G2 (the
   practices document exists). An example that demonstrates a wrong rule teaches the wrong rule: `rust.md:38` would
   have shipped an example saying that `?` needs `E: Debug`.
4. **The rules ride the card; the examples are asked for.** The card keeps its 6000 characters for rules; an example
   is addressed by `<language>#<number>^`, extending the address space that already exists.
5. **A gate that can fail.** `craft-examples`: declaration and presence in both directions, a known language tag, a
   rule id that resolves, a declared version floor, no placeholder tokens, and two size caps. It is proved red by a
   mutation.
6. **The honest limit is written down.** The gate proves an example is well-formed and bound to a rule. It cannot
   prove the example is correct: the plugin ships zero dependencies and runs on Node, so Python, Java, Go and Rust
   cannot be executed here. Correctness is a periodic lane verification against each language's own documentation,
   recorded in the lane report — not a CI.

## What this decision does not do

- It does not create a per-language example encyclopedia (five languages × nineteen sections × examples). That is
  roughly ten times the current corpus, for the text that rots fastest, with no CI able to execute it.
- It does not put examples in the card, and it adds no document family: an example lives inside an existing section
  of an existing file.
- It does not touch the canonical repository, which stays out of scope (route B — the plugin's craft copies are the
  working copies).
- It does not change the nineteen-section shape of the language files, so none of the eleven pins of the design's
  §1.6 moves — with one exception to be settled inside the round: the craft files' markdown parsers must learn
  fences, or the examples must avoid the shapes that break them. The round records which way it went.
