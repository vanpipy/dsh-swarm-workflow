# Audit E - encoding integrity across the bundle

**Lane:** `audit-encoding-integrity` (Lead-owned) · **Requirement:** `task-13` (R-E1)
**Durable requirement copy:** `.agents/requirements/swarm-plugin-consistency-audit.md` (R-E1 `:186-195`)
**Subject:** every tracked and new text file in `D:\project\dsh-plugins\dsh-swarm-workflow`
**Verdict:** **0 Blocking / 1 Material / 0 Non-blocking / 4 Legitimate** (R-E1 **not met**)

Nothing was fixed. The only file this lane wrote is this report.

---

## 1. What was scanned

| Set | Count | How it was obtained |
|---|---|---|
| Tracked files | 161 | `git ls-files` in the bundle |
| Tree files (tracked + new) | 185 | full recursive walk, `.git` excluded |
| Text files scanned | 183 | 2 binaries skipped (a byte `0` found in them) |
| New (untracked) files | 24 | `.agents/**`, `docs/host-adaptation.md`, `docs/host-adaptation.json` |

Method: each file is read as bytes; a file containing a `0` byte is binary and is skipped; every other file is decoded with a **fatal** UTF-8 decoder (so an invalid sequence throws rather than being replaced), then the decoded text is split into lines and each line is searched for `U+FFFD` and for any character in the CJK / full-width ranges (`U+3000-U+303F`, `U+3400-U+4DBF`, `U+4E00-U+9FFF`, `U+F900-U+FAFF`, `U+FF00-U+FFEF`).

Script: `D:\project\.tmp-audit\encoding-final.mjs` (scratch, deleted after the audit).

## 2. Result

**Invalid UTF-8: 0 files.** Every text file in the bundle decodes as strict UTF-8.

### 2.1 The one defect - mojibake in `docs/host-adaptation.md`

| Line | Text as stored | Byte sequence |
|---|---|---|
| 1 | `# Host adaptation 鈥?the shipped text, adapted to DeepSeek Harness` | `e9 88 a5 3f` |
| 5 | `- `prompt-overlay.md` 鈥?the global execution policy` | `e9 88 a5 3f` |
| 6 | `- `swarm-prompt.md` 鈥?the delegation briefing` | `e9 88 a5 3f` |
| 7 | `- `skills/swarm-engineering/swarm-engineering.md` 鈥?the role methods` | `e9 88 a5 3f` |

`e9 88 a5` is the UTF-8 encoding of `U+9225` (`鈥`) and `3f` is `?`. The intended text is an em dash followed by a space: `e2 80 94 20`. Decoding `e2 80 94 20` as GBK yields `鈥` for `e2 80` and `?` for the invalid pair `94 20` - the em dash **and** the space it carried were both consumed. The file was written by a GBK-mis-decoding writer; the same file's other em dashes are intact, so this is a four-occurrence localised defect, not a whole-file encoding failure.

**Impact:** low severity, high visibility - this is the heading of the record that every adapted passage points at, and it is the first line of the file.

**Fix:** replace the four `鈥?` sequences with `— ` (U+2014 + space). The file is a generated document (`-Mode Refresh` rewrites the table between the markers `<!-- host-adaptation:table -->` and `<!-- /host-adaptation:table -->`; the heading and the three bullet lines above the table are hand-written), so the fix belongs in the hand-written part and survives a refresh.

### 2.2 Legitimate occurrences - not defects

| File:line | What it is |
|---|---|
| `locale/zh.json:3-4` | the Chinese locale file. Its purpose is Chinese text. |
| `.agents/decisions/2026-11-26-dsh-policy-adaptation.md:5`, `.agents/reports/fix-cold-boot-and-doc-drift-lead.md:10`, `.agents/reports/policy-resync.md:5`, `.agents/requirements/dsh-policy-adaptation.md:5`, `.agents/requirements/fix-policy-resync.md:4` | the user's own Chinese requests, quoted verbatim inside English records. |
| `docs/validation/audit-rounds/HT-R3.md:176`, `docs/validation/audit-rounds/HT-R4.md:110`, `docs/validation/swarm-lab/report-workflow-api.md:117`, `docs/validation/swarm-lab/report-workflow-tests-docs.md:560` | `U+FFFD` inside quoted console output that the records are describing. Historical records; not to be rewritten. |
| `docs/validation/mixed-lab/report-go.md:144` | `caf茅` inside a quoted console rendering, described in the sentence around it. Historical record. |

## 3. Requirement verdict

**R-E1 - "No shipped file carries mojibake" - NOT met.**

The check itself was performed on the whole file set (183 text files, 0 invalid UTF-8). The state it checks is violated in one file, at four lines: `docs/host-adaptation.md:1,5,6,7`. Everything else in the bundle is clean, including `README.md` (its `U+2192` arrows are correct UTF-8; the mangling seen in shell output is the console code page, not the file).

## 4. Not covered

- The two binary files (skipped by the `0`-byte test) were not decoded - no image or archive payload can hide a text defect in a markdown bundle.
- `.git/` internals (object store, index) are not scanned.
- The canonical repository `D:\project\lazible-jcode` is out of scope for this work item.
- The `.agents/**` records of this audit are written by the Lead in UTF-8 and are re-scanned by the next round's scan; they are not a shipped artefact of the bundle.
