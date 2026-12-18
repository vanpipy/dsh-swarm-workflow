# Round 3 - the craft-parity adjustment (task-30)

Requirement: **task-30** (board task, revision 2, owner `skill-lane`); durable copy
`.agents/requirements/swarm-plugin-consistency-fixes.md` F-19 / F-22.
Role: Developer. Round 3 of the V-01 audit fix round (F-22 plus the two non-blocking
guard findings: the wrong per-file number, and rule ids the guard does not implement).

**Nothing in the live bundle was changed.** Every edit was made in a throwaway copy; the
live tree's three files are byte-identical to the copies I started from (proof below),
and the canonical repository was never written to.

## Deliverables

| What | Where |
|---|---|
| the three changed files | `%TEMP%\dsh-campaign-fix-craft\out\` (`out\tools\check-policy-sync.ps1`, `out\skills\swarm-engineering\languages\typescript.md`, `out\test\method.test.mjs`) |
| the patch | `%TEMP%\dsh-campaign-fix-craft\changes.diff` (10,120 B, 167 lines, LF, bundle-relative `a/` `b/` headers) |
| the working copy the evidence was produced in | `%TEMP%\dsh-campaign-fix-craft\bundle\` (a copy of the live bundle as it was when this lane started) |
| this report | `.agents\reports\adjust-craft.md` (the only file written inside the bundle) |

**How to apply the patch.** The bundle's own `core.autocrlf` is `true`, and only
`skills/swarm-engineering/languages/typescript.md` is marked `-text` in the bundle's
`.gitattributes`. A plain `git apply changes.diff` therefore rewrites the other two
files to CRLF (observed: `git apply` outside a repository produced 203 CR bytes in a
file whose source has 0). Use:

```
git -c core.autocrlf=false apply %TEMP%\dsh-campaign-fix-craft\changes.diff
```

or copy the three files out of `out\` directly. `git -c core.autocrlf=false apply --check`
exits 0 against a pristine copy of the three files, and after the apply the three files
are byte-identical to the ones in `out\` (SHA-256 compared, all three equal).

## What changed, requirement by requirement

### R1 - the five language files' section 0 have the same shape

`skills/swarm-engineering/languages/typescript.md:16-19` - the section-0 paragraph now
carries the clause, the quoted example naming TypeScript, and the closing sentence, in
the shape the other four carry. No other language file was touched.

Before (verbatim, `typescript.md:16-18`):

```
Read the piece that matches what you are changing, before you change it: "read
§6 of the TypeScript craft before you touch the error handling". Everything here
is checkable — a rule that cannot be checked is advice, not guidance.
```

After (verbatim, `typescript.md:16-19`):

```
Read the piece that matches what you are changing, before you change it. A
brief names the piece: "read §6 of the TypeScript craft before you touch the
error handling". Everything here is checkable — if a rule cannot be checked,
treat it as advice rather than guidance.
```

### R2 - the guard carries a repair rule for the typescript difference

The bundle's typescript section 0 now differs from the canonical's (the canonical's
`config/skills/swarm-craft-typescript/SKILL.md:15-17` uses the colon form and the
shorter closing sentence). Without a repair rule the craft comparison would fail, so
the guard gains **L-03**, which maps the bundle's wording back to the canonical's -
exactly like L-01 (Rust) and L-02 (Go).

Added, `tools/check-policy-sync.ps1:404` (verbatim):

```
  @{ id = 'L-03'; kind = 'rx'; rx = 'before\s+you\s+change\s+it\.\s+A\s+brief\s+names\s+the\s+piece:\s*"read\s+\u00A76\s+of\s+the\s+TypeScript\s+craft\s+before\s+you\s+touch\s+the\s+error\s+handling"\.\s*Everything\s+here\s+is\s+checkable\s+\u2014\s+if\s+a\s+rule\s+cannot\s+be\s+checked,\s+treat\s+it\s+as\s+advice\s+rather\s+than\s+guidance\.'; to = "before you change it: `"read $([char]0x00A7)6 of the TypeScript craft before you touch the error handling`". Everything here is checkable $([char]0x2014) a rule that cannot be checked is advice, not guidance." }
```

The replacement text is built with `$([char]0x00A7)` / `$([char]0x2014)` because the
guard file is pure ASCII with no BOM; a literal em dash in it would be misread by
Windows PowerShell 5.1.

The rule is documented where the other rules are, `tools/check-policy-sync.ps1:396-402`
(verbatim, the table's comment):

```
# (4b) the language craft files' own repairs.  Three of the bundle's language
#     copies carry a wording the canonical does not: the Rust copy names a
#     piece in its example, the Go copy writes the section sign where the
#     canonical writes the section out, and the TypeScript copy of section 0
#     carries the "A brief names the piece" clause and the long closing
#     sentence where the canonical writes a colon and a shorter sentence.
#     All three map the bundle's wording back to the canonical's.
```

and in the guard's own rules summary, `tools/check-policy-sync.ps1:1002-1005`
(verbatim):

```
  "   rules     : 11 path->Skill, 14 file->Skill wordings, the core file's R-A, R-B,"
  "               R-C, R-D, R-F, R-G, R-H, R-I, R-J, the tester's process-skill"
  "               naming, the language files' L-01, L-02, L-03, D-C2's description"
  "               exception (D-C2-exception), and a sentence-initial capital"
```

**L-03 is load-bearing - proved.** In a throwaway copy the L-03 line was deleted and
the guard run again:

```
FAIL  swarm-craft-typescript  (typescript.md vs SKILL.md)  body differs after the D-C3 rewrite table
DRIFT CHECK: 3 policy files, 9 craft files, 1 drifted, 0 not comparable, 0 skipped | ...
  passed: 36   failed: 1   not comparable: 0   skipped: 0
RESULT: NOT CLEAN - 1 failed, 0 not comparable, 0 skipped (0 blocking)
```

exit code 1.

### R3 - the suite's section-0 check covers all five language files

`test/method.test.mjs:460-496` adds one check that iterates all five files. The
existing python-only check at `test/method.test.mjs:454-459` is **unchanged** - not
removed, not softened.

Added (verbatim, `test/method.test.mjs:460-496`):

```
// F-22: the five language files' section 0 must have the same shape.  The suite
// used to check Python alone, so one of the other four could drift away from
// the rest of them and the suite stayed green.  Every language file has to
// carry the same clause, the same example naming its own language, and the same
// closing sentence.
const LANGUAGE_CRAFT = [
  { key: 'python', language: 'Python' },
  { key: 'java', language: 'Java' },
  { key: 'go', language: 'Go' },
  { key: 'typescript', language: 'TypeScript' },
  { key: 'rust', language: 'Rust' },
]
check('craft: every language file\'s section 0 names the piece, the example and the closing sentence', () => {
  for (const entry of LANGUAGE_CRAFT) {
    const craft = CRAFT_FILES.find((file) => file.key === entry.key)
    if (craft === undefined) throw new Error(`the suite has no ${entry.key} craft file`)
    const howTo = find(craft.headings, 2, '0. How to use this file')
    if (howTo === undefined) throw new Error(`${craft.name} has no "0. How to use this file" section`)
    const body = flat(howTo.body)
    if (!body.includes('A brief names the piece')) {
      throw new Error(`${craft.name} section 0 does not carry the "A brief names the piece" clause`)
    }
    const example = `"read §6 of the ${entry.language} craft before you touch the error handling"`
    if (!body.includes(example)) {
      throw new Error(`${craft.name} section 0 does not carry the example ${example}`)
    }
    if (!body.includes('Everything here is checkable')) {
      throw new Error(`${craft.name} section 0 does not carry the closing sentence`)
    }
    if (!body.includes('swarm-engineering') || !body.includes('**process**') ||
        !body.includes('**shared pieces**') || !body.includes('**idioms**') ||
        !body.includes('../shared.md') || !/§\d+/.test(body)) {
      throw new Error(`${craft.name} section 0 does not say which file owns the idioms`)
    }
  }
  return true
})
```

### R4 - the per-file label shows that file's own count

`tools/check-policy-sync.ps1:735` initialises a per-file counter next to the file's
record entries (verbatim):

```
  # the count for THIS file: the sections of this file that are in sync with the
  # canonical.  The label below used to print the running total of every file
  # compared so far, so a file with no in-sync section showed the number of the
  # file before it.
  $fileInSync = 0
```

`tools/check-policy-sync.ps1:823` counts it (verbatim):

```
            $policyInSync++
            $fileInSync++
```

`tools/check-policy-sync.ps1:890` prints it (verbatim, before -> after):

```
-    $label = "{0}  ({1} sections, {2} adapted, {3} in sync)" -f $p.Label, $bSections.Count, (@($entries).Count), $policyInSync
+    $label = "{0}  ({1} sections, {2} adapted, {3} in sync)" -f $p.Label, $bSections.Count, (@($entries).Count), $fileInSync
```

### R5 - the guard names no repair id it does not implement

`tools/check-policy-sync.ps1:314-316` (verbatim, before -> after):

```
-#   * the core craft file carries its own repairs (R-A..R-H);
+#   * the core craft file carries its own repairs (R-A, R-B, R-C, R-D, R-F, R-G,
+#     R-H, R-I, R-J - the ids are not consecutive, and every id this script names
+#     exists in the tables below);
```

`tools/check-policy-sync.ps1:319-321` - the craft list now names the TypeScript copy
and its rule (verbatim, before -> after):

```
-#   * three of the bundle's craft files carry wording the canonical does not:
-#     the core file's section 4 (R-I, R-J), the Rust copy's example (L-01) and
-#     the Go copy's section sign (L-02).  Each of those rules maps the bundle's
-#     wording back to the canonical's, so the comparison still works.
+#   * four of the bundle's craft files carry wording the canonical does not:
+#     the core file's section 4 (R-I, R-J), the Rust copy's example (L-01), the
+#     Go copy's section sign (L-02) and the TypeScript copy's section 0 (L-03).
+#     Each of those rules maps the bundle's wording back to the canonical's, so
+#     the comparison still works.
```

The summary's rule list was the other false statement; it is fixed in R2's quote above
(`the core file's R-A..R-J` -> the nine ids, `L-01/L-02` -> `L-01, L-02, L-03`).

`tools/check-policy-sync.ps1:305-308` - the port's decision ids are now labelled as
what they are, so that no reader mistakes them for repair ids (verbatim, before ->
after):

```
-# The rules below are LITERALS IN THIS SCRIPT.  They were transcribed from the
-# port decision (D-C1..D-C7) and from the port scripts that produced the
+# The rules below are LITERALS IN THIS SCRIPT.  They were transcribed from the
+# port decision (D-C1 through D-C7 - those are the port's own decision ids, not
+# repair ids in the tables below) and from the port scripts that produced the
```

### R6 - no weakening

The guard still makes **37** comparisons in Check mode and **27** in Self mode, and the
suite's per-suite counts went up, not down (see A2, A3). No existing check was removed
or softened: the python section-0 check is byte-identical, and the five other suites
were not touched.

## Acceptance criteria

All commands were run from `%TEMP%\dsh-campaign-fix-craft\bundle` with
`C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin` on PATH
(Node v24.21.0).

### A1 - the guard, Check mode

```
> node tools/check-policy.mjs
  PASS  prompt-overlay.md  (50 sections, 10 adapted, 40 in sync)
  PASS  swarm-prompt.md  (1 sections, 1 adapted, 0 in sync)
  PASS  swarm-engineering skill  (80 sections, 13 adapted, 67 in sync)
  PASS  swarm-craft-typescript  (typescript.md vs SKILL.md)
DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted, 0 not comparable, 0 skipped | canonical @ f301fe05eecf69b41913efe00b6f3a33b1c2af1b (the revision the record was written against), HEAD f301fe05eecf69b41913efe00b6f3a33b1c2af1b | working tree: clean
  policy sections: 24 adapted (each recorded with a reason), 107 in sync with the canonical
  passed: 37   failed: 0   not comparable: 0   skipped: 0
RESULT: CLEAN - every comparison was made and every one of them agreed
```
exit code **0**. "0 drifted" ✓, "passed: 37 failed: 0 not comparable: 0 skipped: 0" ✓,
the typescript craft comparison is a PASS, not "body differs" ✓.

### A2 - the guard, Self mode

```
> node tools/check-policy.mjs --self
SELF CHECK: 24 recorded section(s), 0 drifted, 0 not comparable, 2 skipped, canonical: SKIPPED (the record pins canonical f301fe05eecf69b41913efe00b6f3a33b1c2af1b)
  policy sections: 24 adapted (each recorded with a reason), 0 in sync with the canonical
  passed: 27   failed: 0   not comparable: 0   skipped: 2
RESULT: CLEAN - every comparison the self-check makes agreed; the canonical half and the craft files are skipped by design
```
exit code **0**.

### A3 - the suite

```
> node test/run.mjs
=== the size of this run ===
  render-prompt.test.mjs   153 checks
  method.test.mjs          166 checks
  swarm-tools.test.mjs     79 checks
  gating.test.mjs          81 checks
  verbatim.test.mjs        45 checks
  skill-stamp.test.mjs     108 checks
  encoding.test.mjs        4 checks
  7 test suites, 636 checks executed (the policy self-check is step 8 of 8 and prints its own counters)

ALL SUITES PASSED (8 suites, 636 checks)
```
exit code **0**. 636 >= 635 ✓. The method suite went from **165** to **166** checks
(measured: the live, unpatched `test/method.test.mjs` against the same tree reports
`SUITE CHECKS: 165`); no other suite's count changed.

### A4 - the five section-0 paragraphs

The second paragraph of each file's `0. How to use this file` (verbatim; the first
paragraph of all five - the "process / shared pieces / idioms" one - is unchanged and
identical in all five):

```
--- python.md ---
Read the piece that matches what you are changing, before you change it. A
brief names the piece: "read §6 of the Python craft before you touch the error
handling". Everything here is checkable — if a rule cannot be checked, treat
it as advice rather than guidance.
--- java.md ---
Read the piece that matches what you are changing, before you change it. A
brief names the piece: "read §6 of the Java craft before you touch the error
handling". Everything here is checkable — if a rule cannot be checked, treat
it as advice rather than guidance.
--- go.md ---
Read the piece that matches what you are changing, before you change it. A
brief names the piece: "read §6 of the Go craft before you touch the error
handling". Everything here is checkable — if a rule cannot be checked, treat
it as advice rather than guidance.
--- rust.md ---
Read the piece that matches what you are changing, before you change it. A
brief names the piece: "read §6 of the Rust craft before you touch the error
handling". Everything here is checkable: a rule you cannot check is advice, not
guidance.
--- typescript.md ---
Read the piece that matches what you are changing, before you change it. A
brief names the piece: "read §6 of the TypeScript craft before you touch the
error handling". Everything here is checkable — if a rule cannot be checked,
treat it as advice rather than guidance.
```

All five carry the clause, the quoted example naming their own language, and the
closing sentence. Rust's closing sentence is worded differently - see "Requirement
conflicts" below; it is the canonical rust file's own wording and R1 says the other
four are not to be touched.

### A5 - the per-file counts, before and after

Before (the live guard, as captured in round 3 of the fault-injection campaign, from a
guard file byte-identical to the one this lane started from):

```
  PASS  prompt-overlay.md  (50 sections, 10 adapted, 40 in sync)
  PASS  swarm-prompt.md  (1 sections, 1 adapted, 40 in sync)
  PASS  swarm-engineering skill  (80 sections, 13 adapted, 107 in sync)
  policy sections: 24 adapted (each recorded with a reason), 107 in sync with the canonical
```

After:

```
  PASS  prompt-overlay.md  (50 sections, 10 adapted, 40 in sync)
  PASS  swarm-prompt.md  (1 sections, 1 adapted, 0 in sync)
  PASS  swarm-engineering skill  (80 sections, 13 adapted, 67 in sync)
  policy sections: 24 adapted (each recorded with a reason), 107 in sync with the canonical
```

40 + 0 + 67 = 107 ✓ - the summary total is the sum of the per-file counts. The old
wrong output (`swarm-prompt.md ... 40 in sync`) cannot appear: the string
`$policyInSync` is no longer in the label line, and the run above is its proof.

### A6 - the section-0 check fails when a file loses the clause

On a throwaway copy of the final tree, the clause was removed from `typescript.md`'s
section 0 (and nothing else):

```
> node test/method.test.mjs
FAIL  craft: every language file's section 0 names the piece, the example and the closing sentence -> typescript.md section 0 does not carry the "A brief names the piece" clause
SUITE CHECKS: 166
1 CHECK(S) FAILED
```
exit code **1**.

The contrast that shows this is new coverage and not a coincidence: the same broken
file, run against the **live (unpatched)** `test/method.test.mjs`, passes -
`SUITE CHECKS: 165` / `ALL CHECKS PASSED`, exit code **0**. The old python-only check
cannot see a defect in the other four files; that was F-22.

### A7 - the guard names no repair id it does not implement

The guard's own rule tables (verbatim, from the patched guard):

```
@{ id = 'p01'; ... } @{ id = 'p11'; ... }          11 path->Skill rules
@{ id = 'h01'; ... } @{ id = 'h14'; ... }          14 file->Skill wordings
@{ id = 'R-A'; kind = 'lit'; from = '| File | What it is |'; to = '| Skill | What it is |' }
@{ id = 'R-B'; kind = 'rx'; ... }
@{ id = 'R-C'; kind = 'rx'; ... }
@{ id = 'R-D'; kind = 'rx'; ... }
@{ id = 'R-F'; kind = 'rx'; ... }
@{ id = 'R-G'; kind = 'rx'; ... }
@{ id = 'R-H'; kind = 'rx'; ... }
@{ id = 'R-I'; kind = 'rx'; ... }
@{ id = 'R-J'; kind = 'rx'; ... }
@{ id = 'T-01'; kind = 'lit'; from = 'The skill owns the **process**'; to = 'The `swarm-engineering` skill owns the **process**' }
@{ id = 'L-01'; kind = 'rx'; ... }
@{ id = 'L-02'; kind = 'rx'; ... }
@{ id = 'L-03'; kind = 'rx'; ... }
$DescriptionException = @(
@{ id = 'D-C2-exception'; kind = 'lit'; from = 'the core the role files apply'; to = 'the core the role Skills apply' }
```

Every id string the guard names, scanned mechanically:

```
D-C2  ->  port decision id (not a repair id)
D-C1  ->  port decision id (not a repair id)
D-C7  ->  port decision id (not a repair id)
D-C3  ->  port decision id (not a repair id)
R-A .. R-J  ->  in a table
L-01, L-02, L-03  ->  in a table
p01 .. p11  ->  in a table
h01 .. h14  ->  in a table
T-01  ->  in a table
D-C2-exception  ->  in a table
ids named by the guard that are not in a table and are not port decision ids: (none)
R-E appears in the guard: false
```

`R-E` is gone from the guard; the id list is spelled out instead of given as a range,
so no range can hide a gap.

## Requirement conflicts I found (reported, not resolved silently)

1. **The requirement's quoted text for "the other four" does not match three of them.**
   The board task's R1 says the other four read
   `Everything here is checkable: a rule you cannot check is advice, not guidance.`
   That is rust.md's text. python.md, java.md and go.md actually read
   `Everything here is checkable — if a rule cannot be checked, treat it as advice rather than guidance.`
   I gave typescript.md the majority form (python/java/go), because R1 scopes the change
   to typescript.md and forbids touching the other four, and because the durable
   F-22 check - "the five language files' §0 each contain the example; the suite checks
   all five, not Python alone" - is satisfied by that choice. Rust keeps its own
   closing sentence, which is the canonical rust file's wording (the canonical rust
   SKILL.md has no example at all, which is what L-01 exists for).
2. **R4's wording about the summary line.** R4 says the summary "reports the same
   wrong total". It did not: `107` was already the correct sum (40 + 0 + 67). Only the
   three per-file labels were wrong, and only they are changed; the summary line is
   byte-identical to before.
3. **D-C1..D-C7 are port decision ids, not repair ids.** The guard implements one of
   them (`D-C2-exception`). The comment that names them now says so explicitly rather
   than dropping the provenance.

## What I deliberately did NOT change

- `skills/swarm-engineering/languages/{python,java,go,rust}.md` - R1 forbids it, and
  their wording is their canonical's wording.
- `docs/host-adaptation.json` / `docs/host-adaptation.md` - out of scope for this lane.
  Note for the Lead: the record still describes the bundle's section-0 wording; the
  record holds hashes for the *policy* files, and the craft files are compared against
  the canonical through the guard's own rules, so no record change was needed here.
  F-19/F-22 in the requirement file remain open until the Lead refreshes the record.
- The guard's Refresh mode - it writes the record, and the record is the Lead's.
- `test/run.mjs` and the other six suites - out of scope, and they needed no change.
- The canonical repository - read only; it was read with `git show <pinned>:<path>`,
  which never touches the working tree.

## Failures I hit, verbatim

1. `git show --output=<path> HEAD:<path>` wrote **0-byte** files (git reported
   `fatal: could not open '' for writing: Invalid argument` when the path came from a
   PowerShell expression). Worked around with `cmd /c "git show ... > file"`.
2. `Out-File -Encoding ascii` wrote the diff with CRLF line endings, so the patch did
   not apply:
   ```
   error: patch failed: skills/swarm-engineering/languages/typescript.md:13
   error: patch failed: test/method.test.mjs:457
   error: patch failed: tools/check-policy-sync.ps1:303
   ```
   Worked around by writing the diff with `cmd /c "git diff > changes.diff"` (CR=0).
3. `git apply` outside a repository applied the patch but rewrote the files to CRLF
   (203 CR bytes in a file whose source has 0). Worked around with
   `git -c core.autocrlf=false apply`, and it is why the Lead should use that form too.

## Hygiene

- Live bundle: the three files are byte-identical to the copies I started from
  (SHA-256 equal for all three, re-checked after the work).
- Canonical `D:\project\lazible-jcode`: never written to; the guard reports
  `working tree: clean` and HEAD `f301fe05eecf69b41913efe00b6f3a33b1c2af1b`.
- Only `.agents/reports/adjust-craft.md` was written inside the bundle.
- The scratch root `%TEMP%\dsh-campaign-fix-craft\` is kept because it holds the
  deliverables (`out\`, `changes.diff`).

## Not covered

- The guard's Refresh mode (it writes the record; out of scope and it would change a
  file I may not touch).
- The craft files' sections 1 and beyond - only section 0 is in scope; the other
  sections were read, not compared.
- The canonical's other language SKILL.md files were not re-read at the pinned revision
  (only the typescript one, through `git show`); the guard's own comparison covers them.
- No Windows CRLF checkout of the bundle was exercised; the byte-exactness of
  `tools/check-policy-sync.ps1` and `test/method.test.mjs` after a checkout depends on
  `.gitattributes`, which marks `typescript.md` `-text` but not those two.
- The suite's other seven suites were not fault-injected here (that was round 3 of the
  campaign, task-24).
