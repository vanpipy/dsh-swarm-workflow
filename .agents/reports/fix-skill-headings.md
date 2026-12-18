# Fix: the skill's §14 titles must state what their bodies say

Work item: `swarm-plugin-consistency-fixes` · Board task: `task-16` (claimed by `skill-lane`, revision 2) · Blocks: **task-16 / F-09**, **task-16 / F-10**

Requirement set: `.agents/requirements/swarm-plugin-consistency-fixes.md` (durable copy; blocks F-09, F-10). Source anchors: `.agents/reports/audit-summary.md` M1 (`swarm-engineering.md:845` vs `:847-851`) and M2 (`:866` vs `:868-871`).

Owned files (the only two written): `skills/swarm-engineering/swarm-engineering.md`, `test/verbatim.test.mjs`.

---

## 1. Title mapping — for the Lead's adaptation record

| section | old title (canonical key) | new title (bundle key) | file:line |
|---|---|---|---|
| §14 | `## 14. Native Verification Surfaces` | `## 14. The Verification Paths This Host Offers` | `skills/swarm-engineering/swarm-engineering.md:845` |
| §14.1 | `### 14.1 The end-of-turn trigger is mode-dependent` | `### 14.1 No End-of-Turn Trigger Exists on This Host` | `skills/swarm-engineering/swarm-engineering.md:867` |

Heading **level and number are unchanged** (`## 14.` / `### 14.1.`). No heading was renumbered, renamed beyond these two, moved, deleted or reordered: the file still carries **79 headings in the same order** (grep `^#{1,4} ` → 79 matches, output in §4.4).

The new §14 title names the two paths the body offers (the change under review in your own tree, or a worker). The new §14.1 title states the fact the body asserts (no end-of-turn trigger exists on this host, in any mode). Neither title asserts a native command, a native reviewer or an end-of-turn trigger.

## 2. Body changes — 2, both inside the two renamed sections

1. `skills/swarm-engineering/swarm-engineering.md:855-856`

   - before: `The rule that path served still holds, in the form this host supports:`
   - after: `The rule the native-review path served still holds, in the form this host` / `supports:`
   - why: once the title named the two verification paths, the demonstrative "that path" had no antecedent — the body names two paths and neither of them is native. The referent is now explicit.

2. `skills/swarm-engineering/swarm-engineering.md:869-871`

   - before (4 lines): `There is no end-of-turn trigger on this host, so the question this subsection` / `answers does not arise: no local turn path exists to hang a hook on, and no` / `remote mode bails out of one. Nothing fires automatically at the end of a` / `turn, in any mode.`
   - after (3 lines): `There is no end-of-turn trigger on this host: no local turn path exists to hang` / `a hook on, and no remote mode bails out of one. Nothing fires automatically at` / `the end of a turn, in any mode.`
   - why: "the question this subsection answers does not arise" was a leftover of the question-form title; the new title states the fact, so the clause goes. The claim itself is unchanged and is still there verbatim in substance: no trigger fires automatically, in any mode.

No other body text was touched. The §14 body still states that this host has no native review command and names the two paths (own tree → read the diff and run the checks; not in your tree → spend a worker: a Reviewer lane or a native teammate). The §14.1 body still states that nothing fires at the end of a turn in any mode, and still carries the Reviewer consequences and the "the two paths are not interchangeable" note.

Net line count of the file is unchanged (889): +1 line from change 1, −1 line from change 2.

## 3. The test change — `test/verbatim.test.mjs`

**Before:** §4 `NEW_ANCHORS` (`test/verbatim.test.mjs:98-112`) pinned overlay §2.2.1–§2.2.5, `### 12.8`, skill §2.3.1–§2.3.5, `### 11.1` and one brief-contract string. **The two §14 titles were not pinned**, so a revert to the canonical titles would have passed the suite silently — the titles were load-bearing for the drift guard (it keys sections by heading text) but unprotected by the suite.

**After:** `test/verbatim.test.mjs:117-129` adds a comment saying the two headings are adapted titles recorded in `docs/host-adaptation.md`, plus:

```js
const ADAPTED_SKILL_HEADINGS = [
  [/^## 14\. The Verification Paths This Host Offers$/m, 'keeps the adapted §14 heading'],
  [/^### 14\.1 No End-of-Turn Trigger Exists on This Host$/m, 'keeps the adapted §14.1 heading'],
]
for (const [anchor, what] of ADAPTED_SKILL_HEADINGS) {
  check(`${SKILL}: ${what}`, anchor.test(skill))
}
```

The comment deliberately **does not quote the old canonical title strings**, so a future "the old title must not appear anywhere in the bundle" check cannot trip on this test file.

## 4. Checks run — actual output

### 4.1 `node test/verbatim.test.mjs` (green)

Command (Node is not on PATH by default):

```
$env:Path = 'C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin' + ';' + $env:Path
node test/verbatim.test.mjs
```

Output (the two added lines plus the verdict; 45 checks, all `ok`):

```
ok    skills/swarm-engineering/swarm-engineering.md: keeps the adapted §14 heading
ok    skills/swarm-engineering/swarm-engineering.md: keeps the adapted §14.1 heading
ALL CHECKS PASSED
EXIT=0
```

### 4.2 Failure proof — the check can fail (produced, then reverted)

Both titles were temporarily reverted to the canonical ones and the suite re-run:

```
FAIL  skills/swarm-engineering/swarm-engineering.md: keeps the adapted §14 heading
FAIL  skills/swarm-engineering/swarm-engineering.md: keeps the adapted §14.1 heading
2 CHECK(S) FAILED
EXIT=1
```

Then both titles were restored and the suite re-run: `ALL CHECKS PASSED`, `EXIT=0` (output in §4.1). The restored file was verified byte-level, not by the edit tool's return value:

```
HAS_CR=False LEN=38509 LINES=889
845|## 14. The Verification Paths This Host Offers|
867|### 14.1 No End-of-Turn Trigger Exists on This Host|
869|There is no end-of-turn trigger on this host: no local turn path exists to hang|
```

`LEN=38509` is identical to the value before the revert, and `HAS_CR=False` confirms LF endings and no BOM.

### 4.3 Change scope — `git status --porcelain` (repo `D:\project\dsh-plugins\dsh-swarm-workflow`)

My two files: `M skills/swarm-engineering/swarm-engineering.md`, `M test/verbatim.test.mjs`.
Every other entry belongs to another lane or to the Lead and was **not** touched by me: `README.md`, `index.js`, `prompt-overlay.md`, `runtime-note.md`, `swarm-prompt.md`, `skills/swarm-engineering/{developer,shared,tester}.md`, `skills/swarm-engineering/languages/{go,rust}.md`, `test/{gating,method,render-prompt}.test.mjs`, `test/method-report.md`; untracked: `docs/host-adaptation.md`, `docs/host-adaptation.json`, `.agents/`.

`git diff --stat -- skills/swarm-engineering/swarm-engineering.md` → **602 insertions, 434 deletions**. This is the whole working-tree delta against HEAD and therefore **includes the earlier task-8 delta** — it is not a task-16-only figure.

### 4.4 Heading structure — grep `^#{1,4} ` in the skill file

79 matches. Order and numbers identical to before this round (`1. Purpose` … `13. Requirement Handover`, then §14 at :845 and §14.1 at :867, both with their new titles). No other heading differs.

## 5. References to the old titles elsewhere in the bundle

Bundle-wide grep for both old title strings:

| file:line | text | who fixes it |
|---|---|---|
| `skills/swarm-engineering/swarm-engineering.md:845` | `## 14. Native Verification Surfaces` | **me — fixed** |
| `skills/swarm-engineering/swarm-engineering.md:866` | `### 14.1 The end-of-turn trigger is mode-dependent` | **me — fixed** |
| `test/gating.test.mjs:339` | `!bundle.extractSection(skill, '13. Requirement Handover').includes('## 14. Native Verification Surfaces')` | **Lead's file — REPORTED, not fixed.** It still passes, but it has become **vacuous**: it asserts that §13 does not contain the old §14 title, which is now trivially true because §14's title is gone. It no longer checks anything about §14. |
| `docs/host-adaptation.md:73-74` | the recorded §14 / §14.1 mapping | **Lead's record — needs the new titles from §1 above** |
| `docs/host-adaptation.json:262,272` | same, machine-readable | **Lead's record — needs the new titles from §1 above** |

Two further matches, both non-actionable:

- `runtime-note.md:69` mentions "end-of-turn trigger" in prose describing the Jcode CLI's `run-visible` mode — it is not a heading reference and not a claim that this host has one.
- `docs/validation/audit-rounds/*` matches are **historical records** about a different, older §14 ("Coordinator Practice"); historical records are not rewritten.

**No composition cut point uses a §14 title.** `index.js` cuts the worker's skill by `WORKER_SKILL_SECTIONS` (`index.js:103`), applied at `index.js:546-549` through `extractSection(skill, title)` (`index.js:391`); that list contains §8, §12 and §13 only, and the bundle-wide grep for `Native Verification Surfaces` matched no line in `index.js`. §14 is not composed into any prompt, so the rename changes no composed output and no plan.

## 6. Not covered

- I did **not** run the rest of the bundle's suite (`test/gating.test.mjs`, `test/method.test.mjs`, `test/render-prompt.test.mjs`): the Lead's validation instruction named `node test/verbatim.test.mjs` only, and other lanes are editing those files at this moment. `test/gating.test.mjs:339` will still pass (vacuously — see §5).
- I did **not** touch `docs/host-adaptation.md` / `docs/host-adaptation.json` (Lead owns the record). Until the Lead records the mapping in §1 above, the drift guard will report these two renames as structural differences — expected per the brief, not a defect in this change.
- I did **not** modify the canonical repository `D:\project\lazible-jcode`.
- I did **not** re-read the whole skill file end to end after the edit. I verified the changed region byte-level, the full heading list (79 headings) and the suite. The rest of the file is the task-8 state, which I did not re-verify line by line in this round.
- I did **not** check whether the other test files pin §14 titles beyond the bundle-wide title grep, which covered them (`test/gating.test.mjs:339` was the only test-file hit).

## 7. Requirement verdict

| requirement | verdict | evidence |
|---|---|---|
| task-16 / F-09 — §14's title must agree with its body; no native surface asserted | **met** | `swarm-engineering.md:845` = `## 14. The Verification Paths This Host Offers`; body `:847-851` unchanged and states the absence of a native review command and the two paths; no native command, reviewer or trigger is named in the title |
| task-16 / F-10 — §14.1's title must agree with its body | **met** | `swarm-engineering.md:867` = `### 14.1 No End-of-Turn Trigger Exists on This Host`; body `:869-871` states the same fact, mode-independently |
| task-16 check — `test/verbatim.test.mjs` pins the new titles deliberately | **met** | `test/verbatim.test.mjs:117-129`; green at EXIT=0; failure proof at EXIT=1 (§4.2) |
| task-16 check — renames reported with old and new key for the Lead's record | **met** | §1 of this report |
| shared constraint — no heading renumbered / moved / deleted / reordered | **met** | 79 headings, same order (§4.4) |
| shared constraint — diff confined to the owned files | **met** | §4.3 |
