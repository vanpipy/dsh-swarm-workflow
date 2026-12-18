# Adjust the skill synchronization so a refusal is reported

Requirement: **task-31** (board `task-31`, the durable copy in
`.agents/requirements/swarm-plugin-consistency-fixes.md`, F-13 — "a throwing tool
registry must be covered" — plus the lane's own acceptance criteria).

Role: Developer. Files owned and written: `index.js`, `test/gating.test.mjs`,
and this report. Nothing else was written; the canonical repository was read
only.

## 1. What was wrong

The bundle registers ten skills (the `swarm-engineering` skill plus the nine
craft files). The registration lived inside `syncSkills()` and called
`ctx.skills.register(...)` directly. A host whose skill registry refuses a
skill therefore threw out of three different places, and every one of them
loses the failure:

- `index.js:1586-1592` — the effect that applies the plugin calls `syncSkills()`
  while the plugin is being applied. A throw there escapes `ctx.plugin(...)`,
  and the plugin never finishes applying.
- `index.js:1570` (before this change) — the registration loop called
  `ctx.skills.register(...)` with no guard, so the first refusal skipped every
  skill after it: one refusal by the host cost the whole catalog.
- `index.js:1635-1637` (before this change) — the prompt section's `text`
  callback wrapped `syncSkills()` in `try { … } catch { … }` with an empty
  catch. The error argument was not even bound. The prompt kept composing, and
  the reason the catalog was short went unrecorded: a refusal nobody can see
  is a refusal that is swallowed.

The tool path already had the right shape: `index.js:1518-1526` catches a
refused tool registration, abandons that one primitive whole, lets the others
register, and reports the refusal through `reportRefusedRegistration()`
(`index.js:918-921`) on the console.

## 2. What changed

### `index.js`

| Line | Change |
| --- | --- |
| `index.js:935-938` | New module-level `reportRefusedSkill(name, error)`: `console.warn(\`swarm: the host refused to register the skill "${name}": ${reason}\`)`. Same channel as `reportRefusedRegistration` (`index.js:918-921`), same shape, one word apart: *tool* becomes *skill*. |
| `index.js:950-953` | New module-level `reportFailedSkillSync(error)`: `console.warn(\`swarm: the skills could not be synchronized: ${reason}\`)`. This is the report for a synchronization that failed as a whole, where there is no single skill to name. |
| `index.js:1474-1475` | Two per-apply maps: `pendingSkills` (the definitions the host refused) and `reportedFailures` (the reason last reported for each key). |
| `index.js:1489-1494` | `reportOnce(key, error, report)` — the proportionality mechanism, described in §3. |
| `index.js:1506-1518` | `registerSkill(definition)` — the registration moved out of the loop into a helper that catches the refusal. The error never escapes; the refused skill is abandoned whole (nothing of it is half-registered); the other skills still register; the refused definition is kept in `pendingSkills`; the refusal is reported through `reportOnce`. On success the skill is removed from `pendingSkills` and its reported-reason entry is cleared, so a refusal that comes back later is a new failure rather than a repeat of the old one. |
| `index.js:1528-1530` | `retryPendingSkills()` — tries the refused definitions again. |
| `index.js:1555-1561` | In `syncSkills()`, the unchanged-stamp branch is now `if (stamp === skillStamp) { retryPendingSkills(); return }`. Before this change the branch was `if (stamp === skillStamp) return`. The stamp is not advanced when a registration throws, so the next render re-runs the whole loop — which means the refusal repeats on every render, and that is exactly why the report has to be deduplicated. The retry keeps the refused skill from being lost for good: a host that was busy is not a host that will never accept it. |
| `index.js:1565` | `pendingSkills.clear()` on a full pass, so the pending list only ever holds skills the host actually refused. |
| `index.js:1570-1582` | The registration loop now calls `registerSkill({ name, description, content, source, whenToUse })` instead of calling `ctx.skills.register(...)` itself. The definition is built exactly as before. |
| `index.js:1635-1638` | The prompt section's empty catch is now `catch (error) { reportOnce('the skill catalog', error, reportFailedSkillSync) }`. The error is bound and reported; the prompt still composes. This is the backstop for a synchronization that fails as a whole. |

### `test/gating.test.mjs`

| Line | Change |
| --- | --- |
| `test/gating.test.mjs:87` | The JSDoc of `hostServices` gained `@param {object} [options.skills] - the skill registry the host exposes.` |
| `test/gating.test.mjs:94` | `skills: options.skills ?? { register: () => () => {} }` — a scenario can now hand the host a skill registry of its own. |
| `test/gating.test.mjs:256-306` | A new scenario **K — the host's skill registry refuses a skill**, placed after scenario J (the refusing tool registry) and before the `// --- E:` block. It provides a skill registry whose `register` throws for `swarm-craft-python`, captures `console.warn` into `warnings` and restores it in a `finally`, renders the prompt three times, and asserts six things (lines `300-305`): |

```
300: check(prefix('K the prompt still composes when a skill is refused'), typeof prompt === 'string' && prompt.length > 0, true)
301: check(prefix('K the refused skill is not registered'), registered.includes('swarm-craft-python'), false)
302: check(prefix('K the other skills still register'), registered.includes('swarm-engineering') && registered.includes('swarm-craft-shared'), true)
303: check(prefix('K the refusal is reported'), warnings.some((line) => line.includes('swarm-craft-python') && line.includes('refused')), true)
304: check(prefix('K a continuing refusal is reported once'), reports(), 1)
305: check(prefix('K the refused skill is tried again on the next render'), refused.length > 1, true)
```

`reports()` counts the captured warning lines that name `swarm-craft-python`.
The scenario runs twice per suite run — once in the host-runtime arm and once
in the local-model arm — so every check passes in both.

## 3. The mechanism that keeps the report proportionate

```js
const reportOnce = (key, error, report) => {
  const reason = error instanceof Error ? error.message : String(error)
  if (reportedFailures.get(key) === reason) return
  reportedFailures.set(key, reason)
  report(error)
}
```

The key is the skill's name, and the reason is part of what is compared:

- the same skill failing with the same reason is one failure, and it prints
  once — not once per prompt render;
- the same skill failing with a **different** reason is a different failure and
  prints again;
- a skill that registers successfully clears its entry
  (`index.js:1513`), so a refusal that comes back later is reported rather than
  swallowed by the old entry.

Two details matter for this to hold:

1. `reportedFailures` is **per-apply**, not module-level (`index.js:1475`).
   The suite runs the scenarios twice in one process — the host-runtime arm and
   the local-model arm — so a module-level deduplication would suppress the
   second arm's report and the new check would fail there for the wrong reason.
2. The retry is what makes the failure *continue*: the stamp is not advanced
   when a registration throws (`index.js:1555-1561`), so the next render
   re-runs the loop and the host is asked again. Without the retry, "reported
   once" would be trivial — the failure would simply stop happening. With it,
   the check `K a continuing refusal is reported once` is a real test of the
   deduplication.

## 4. The checks, with their commands and their real output

Node v24.21.0 from `C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin`
(not on `PATH`; prepended for every run). Shell: Windows PowerShell 5.1. Working
directory: `D:\project\dsh-plugins\dsh-swarm-workflow`.

### 4.1 `node test\gating.test.mjs`

Exit code **0**. stderr empty.

```
SUITE ARM: host runtime = ran (D:\software\dsh\resources\app.asar)
SUITE CHECKS: 93
ALL CHECKS PASSED (93 checks) - host runtime arm: ran (D:\software\dsh\resources\app.asar) - local model arm: ran
```

All six K checks pass in both arms.

### 4.2 `node test\run.mjs`

Exit code **0**.

```
ALL SUITES PASSED (8 suites, 657 checks)
```

No `FAIL` line. The count was 635 checks before this lane's work; the +22
includes this lane's 12 K checks (six checks × two arms) and the other lanes'
uncommitted work in the same tree.

### 4.3 `node tools\check-policy.mjs`

Exit code **0**.

```
DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted, 0 not comparable, 0 skipped | canonical @ f301fe05eecf69b41913efe00b6f3a33b1c2af1b (the revision the record was written against), HEAD f301fe05eecf69b41913efe00b6f3a33b1c2af1b | working tree: clean
  passed: 37   failed: 0   not comparable: 0   skipped: 0
RESULT: CLEAN - every comparison was made and every one of them agreed
```

`index.js` is not a policy file, so the adaptation record does not change. The
guard's `-Mode Refresh` was **not** run.

## 5. The discrimination proof

A throwaway copy of the bundle was made at
`%TEMP%\dsh-campaign-fix-skill\bundle` (the bundle minus `.git`,
`node_modules` and `.agents\reports`; `ROBOCOPY_EXIT=1`, i.e. files copied).
**One** line was removed from the copy's `index.js` — the reporting call:

```
reportOnce(definition.name, error, (thrown) => reportRefusedSkill(definition.name, thrown))
```

replaced with the comment `// the reporting removed for the discrimination
proof` (the needle matched exactly once, so the replacement was exact and
nothing else moved).

`node test\gating.test.mjs` in that copy exits **1** with:

```
FAIL [host runtime] K the refusal is reported -> false (expected true)
FAIL [host runtime] K a continuing refusal is reported once -> 0 (expected 1)
FAIL [local model] K the refusal is reported -> false (expected true)
FAIL [local model] K a continuing refusal is reported once -> 0 (expected 1)
4 CHECK(S) FAILED - host runtime arm: ran (D:\software\dsh\resources\app.asar) - local model arm: ran
```

That is what the proof has to show: without the reporting the new check
**fails**, and with it the suite passes. The other four K checks still passed in
that run — the prompt still composed, the refused skill was still absent, the
other skills still registered, and the refused skill was still retried. Only the
report was missing, which is exactly the defect being fixed.

The live tree was not touched by the proof: the live `index.js` and the copy's
`index.js` have different SHA-256 digests (`DIFFER=True`). The scratch
directory was deleted afterwards (`SCRATCH_BEFORE=True` → `SCRATCH_AFTER=False`).

## 6. What was deliberately not changed, and why

- **The tool path was left alone.** `index.js:1518-1526` already reports a
  refused tool, abandons that primitive whole and lets the others register.
  The skill path now matches it; changing the tool path would have been a
  second change with no failing check behind it.
- **The skill path's failure was not made louder.** The brief asked for a
  report on the same channel as the tool refusal, not for a new channel. Both
  reports go to `console.warn`.
- **`registerSkill` does not rethrow.** A refusal must not take the other
  skills with it, and it must not break the prompt. The error is bound and
  reported at the site where it happened.
- **The `pendingSkills` retry was not made conditional.** A host that refuses a
  skill once may refuse it forever, but the alternative — never trying again
  until a file changes on disk — loses the skill for the rest of the session.
  The retry is one `register` call per refused skill per render, and the report
  stays at one line per distinct failure.
- **No file outside `index.js`, `test/gating.test.mjs` and this report was
  written.** `README.md`, `docs/**`, `prompt-overlay.md`, `runtime-note.md`,
  `swarm-prompt.md`, `skills/**`, `package.json` and `tools/**` were not
  touched — the Lead is editing several of them concurrently. The canonical
  repository `D:\project\lazible-jcode` was read only; its `git status
  --porcelain` is empty and its HEAD is still
  `f301fe05eecf69b41913efe00b6f3a33b1c2af1b`.
- **The board was not moved.** `task-31` stays `in_progress`; the Lead closes
  it.
- **The line endings were preserved.** `index.js` is CRLF (74,594 bytes,
  CR=1701, LF=1701) and `test/gating.test.mjs` is CRLF (27,070 bytes, CR=547,
  LF=547), with no trailing whitespace on any line — as they were before.

## 7. Targets not covered

- The other target-list files were not changed because nothing in them
  contradicts the fix: `.agents/reports/audit-fix-round.md` §3 (the O-2
  finding) records the swallowed failure and is a report, not code;
  `.agents/requirements/swarm-plugin-consistency-fixes.md` F-13 states the
  principle and is a requirement; `.agents/requirements/verification-campaign.md`
  V-04 and V-06 belong to the campaign's other rounds.
- `test/lib/cordis-model.mjs` was read, not written. It was the one logged
  target-set change: the local model's `effect(fn)` runs `fn()` immediately, so
  it is what shows that a throw out of `ctx.skills.register` escapes
  `ctx.plugin(...)` and breaks the plugin's application. It needed no change.
- A host whose skill registry throws **a different error each time** is
  reported every time, by design (§3). No check covers that case; the
  deduplication compares the reason, and a reason that changes is a new
  failure.
- The `skills` service of a real host is not exercised against a throwing
  registry outside the two suite arms. The scenario drives the bundle's own
  `ctx.skills.register` call through both arms, so the bundle's behaviour is
  covered; the host's own registry is not.
- `index.js` also carries other lanes' uncommitted work, so
  `git diff --stat -- index.js test/gating.test.mjs` reports
  "2 files changed, 428 insertions(+), 65 deletions(-)". The stat counts
  those changes too; the diff of this lane is the nine hunks listed in §2.

## 8. Conclusion

The requirement of **task-31** is met:

1. a skill re-registration failure is reported on the same channel as
   `reportRefusedRegistration` (`console.warn`, `index.js:935-938`) and prompt
   composition still succeeds (`index.js:1635-1638`, and the check
   `K the prompt still composes when a skill is refused`);
2. the report is proportionate — one report per distinct failure
   (`reportOnce`, `index.js:1489-1494`), proved by
   `K a continuing refusal is reported once`;
3. the check discriminates — with the reporting removed the new check fails
   with exit 1 while the prompt still composes (§5), and with it the suite
   exits 0 (§4).

Nothing remains open on this lane. The board task stays `in_progress` for the
Lead to close.
