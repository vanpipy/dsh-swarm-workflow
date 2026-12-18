# Follow-up: the served prompt (①) and the numbering ambiguity (②)

Work item: the plugin `dsh-swarm-workflow` (`D:\project\dsh-plugins\dsh-swarm-workflow`).
State when this report was written: git HEAD `7653903`, the whole tree uncommitted —
the Lead owns the commit. (Superseded: committed as `04f625f` and pushed; see §8.)
Date: 2026-11-26.
Asked for: "1，2" — locate the construction site behind finding **F1** of
`.agents/reports/prompt-effect-on-agent-workflow.md`, and fix finding **F2**
(the §8/§12 numbering ambiguity in the worker's prompt).

Outcome in one line: **F1 is refuted** — the prompt an agent reads carries no raw
marker and no bullet for an absent surface; the earlier text counted the *source*
file. **F2 is fixed** — the worker's skill headings now carry the document they
belong to, and a note says in words which document each number belongs to.

---

## 1. ① The construction site

The whole path, in one line:

```
apply()                          index.js:1634
  └─ ctx.systemPrompt.section({ name: 'swarm-workflow:swarm', order: SECTION_ORDER(8000),
                                 interpolate: false, text: (context) => … })
       ├─ composeCoordinatorPrompt   index.js:669-676   (note → whole overlay → whole briefing)
       └─ composeWorkerPrompt        index.js:688-708   (note → overlay cut at §12 → three skill sections)
            └─ renderPrompt          index.js:932-966
```

`renderPrompt` does exactly three things to the text it is given:

1. **drops** every line whose `<!-- swarm:requires … -->` marker names a surface
   the registry does not offer (`isLineSatisfied`; `,` = all required, `|` = one
   alternative; an unparsable marker counts as unsatisfied);
2. **strips** the markers themselves (`REQUIRE_MARKER_STRIP`);
3. **substitutes** `<!-- swarm:capabilities -->` with the generated live-capability
   block (`capabilityBlock`, `index.js:813`).

`referencedTools` collects the marker-named tools, so the ones the registry lacks
are reported on the block's "Absent in this session" line. There is **no other
path in the bundle that produces prompt text for an agent**: the skill
registration (`syncSkills`) is a separate path, and the markers in the note's
skill-scoped blocks are consumed the same way there (the host probe asserts that
no marker survives in a registered skill's content either).

The audience is decided by `isCoordinator` (`index.js:714-…`): an assembly that
names no agent is the session's own prompt, so it is the Coordinator's.

## 2. ① The F1 verdict: REFUTED

The claim under test, quoted from the earlier report:

> "the prompt the agent actually read carries 13 raw `<!-- swarm:requires … -->`
> markers and keeps the `list_subagent_models` and `swarm_worktree` bullets
> although the same prompt's live-capability block says both are absent."

The claim is **false**. What it counted was the source file, not the served
prompt.

| | source `runtime-note.md` | served coordinator prompt |
| --- | --- | --- |
| raw markers | **17** marker-bearing lines (13 in the coordinator block at `:269-281`, 4 in the worker block at `:295,:298,:299,:300`) | **0** |
| bullet for `list_subagent_models` | present (`:270`) | **dropped** |
| bullet for `swarm_worktree` | present (`:280`) | **dropped** |
| prose mentions of the two names | — | present (mapping table `index.js` note row, delegation briefing) — and each defers to the live block in words |
| "Absent in this session" line | — | names both, plus the rest the registry lacks |

So the markers live in the source **by design** — they are the gating
instructions, and the composition consumes them. The served prompt keeps the
promise and drops the promise it cannot keep.

Three independent kinds of evidence:

1. **This session's own prompt.** It carries no `<!-- swarm:requires … -->`; the
   two absent surfaces appear only on the "Absent in this session" line, never as
   bullets; the live block reports "Tools this agent's registry lists: 46".
2. **The probe** `.agents/probes/served-prompt-probe.mjs` (9 checks, all green):
   it renders both audiences from the repo's `index.js` with a registry derived
   from the note's own marker names, minus the two absent surfaces, and reports
   the marker count, the bullets, the absent line and the live-capability
   region.
3. **Two mutations that make the probe fail** (a check that passes whatever
   happens is not verification):

   | mutation | result |
   | --- | --- |
   | `REQUIRE_MARKER_STRIP` neutered to `/(?!)/g` | exit 1 — `no raw marker survives in the served coordinator prompt` and `… in the served worker prompt` fail |
   | the `list_subagent_models` bullet re-marked as satisfied (`swarm:requires wait_agent`) | exit 1 — `the bullet of an absent surface does not survive in the served prompt` fails (`list_subagent_models: 1 bullet/bullets`) |

The earlier draft's "unresolved" item — *which path produced the copy the agent
reads* — is settled: there is no such copy. The note's markers are consumed by
`renderPrompt` on the one path that builds prompt text.

## 3. ② The fix

### What changed

| File | Change |
| --- | --- |
| `index.js:493` | `splitSectionNumber(title)` → `{ number, title }` |
| `index.js:508` | `SKILL_SECTION_LABEL = 'Skill §'` |
| `index.js:518` | `labelSkillSection(section)` (exported) — relabels the first heading of a skill section: `## 8. Assignment and Reporting Contract` → `## Skill §8. Assignment and Reporting Contract` |
| `index.js:541` | `skillNumberingNote(policy)` — the generated note that names both documents' numbers |
| `index.js:688-708` | `composeWorkerPrompt` labels each skill section and inserts the note between the policy and the sections |
| `index.js:14-20` | the header comment no longer claims the composition "never rewrites" the shipped text; it says what it does: cuts, drops, labels |
| `test/render-prompt.test.mjs` | the worker expectations are derived through `labelSkillSection`; six new checks |
| `docs/host-adaptation.md:39-40` | the prose about `index.js` now states the same three things |
| `docs/validation/swarm-lab/tools/host_prompt_probe.mjs` | the worker anchors accept the labelled form (the installed copy may predate the change) |

### Why at render time and not in the shipped files

`prompt-overlay.md`, `swarm-prompt.md` and `skills/swarm-engineering/swarm-engineering.md`
are mirrored from the canonical (`D:\project\lazible-jcode\config` @
`f301fe05eecf69b41913efe00b6f3a33b1c2af1b`) and guarded by
`tools/check-policy-sync.ps1`. Editing a heading there would show as drift
against the canonical. The composition is the bundle's own business: it already
cuts the policy and drops gated lines, and now it labels the skill's headings
for the audience it composes for. The shipped files stay byte-identical to the
canonical — `node tools/check-policy.mjs` still reports `RESULT: CLEAN`
(37 comparisons, 0 failed, canonical @ `f301fe05`, working tree clean).

### The note the worker reads

> The sections below are the swarm-engineering skill's own sections, so their
> headings carry the skill's number: skill §8 (Assignment and Reporting
> Contract), skill §12 (Requirement Matching), skill §13 (Requirement Handover).
> The global execution policy above is numbered on its own - its section 8 is
> Verification and Review Discipline; it stops before section 12 (Swarm
> Orchestration), the Coordinator's manual, which stays with the Coordinator.

The skill's headings in the worker's prompt, as rendered:

```
## 11. Policy and Tool Boundaries
## Skill §8. Assignment and Reporting Contract
## Skill §12. Requirement Matching
## Skill §13. Requirement Handover
```

A worker that says "section 8" now resolves to one section inside its own
prompt, and "section 12" says which document it means. The Coordinator's prompt
is untouched: it never carried the skill's sections, so it never had the
ambiguity.

### The checks, and the proof that they can fail

New checks in `test/render-prompt.test.mjs`:

- `worker: every skill section heading names the document it belongs to`
- `worker: the policy headings keep their own numbers`
- `worker: a number that names two sections names the document of each`
- `worker: the note names the skill sections it labels`
- `worker: the note says where the policy stops`
- `coordinator: the worker note is not in the coordinator view`

plus the existing worker checks re-derived through `labelSkillSection` (the
section-set check, the order check, the thin-skill check, the three CRLF checks
and the CRLF note check), so a regression in the labelling breaks them too.

Mutation proofs on throwaway copies (`%TEMP%\dsh-mut-a`, `%TEMP%\dsh-mut-b`;
the live tree was never touched):

| mutation | result |
| --- | --- |
| `labelSkillSection(section)` → `section` (no labelling) | exit 1 — **9** checks fail, among them the section-set check ("missing: Skill §8. Assignment and Reporting Contract \| missing: Skill §12. Requirement Matching \| missing: Skill §13. Requirement Handover"), the order check and the new label check |
| `skillNumberingNote(policy)` removed | exit 1 — exactly the **3** note checks fail |

One defect was found and fixed on the way: the first version of
`labelSkillSection` dropped the space between the hashes and the title
(`##Skill §8. …`), which made the skill headings invisible to the heading scan
*and* the derived expectation empty — so the section-set check and the CRLF
checks passed **vacuously**. The probe caught it
(`HEADINGS: []`), the space was put back, and the mutations above then prove the
checks fail when the labelling is gone.

## 4. Verification

| command | result |
| --- | --- |
| `node test/run.mjs` | `ALL SUITES PASSED (11 suites, 749 checks)` — exit 0 (743 before this change) |
| `node tools/check-policy.mjs` | `RESULT: CLEAN - every comparison was made and every one of them agreed` — 37 passed, 0 failed, 0 not comparable, 0 skipped; canonical @ `f301fe05`, working tree clean — exit 0 |
| `node .agents/probes/served-prompt-probe.mjs` | `ALL CHECKS PASSED` — 9 checks — exit 0 |
| the two probe mutations | exit 1 each, with the named check failing |
| the two composition mutations | exit 1 each, with 9 and 3 named checks failing |

The suite's own self-check (`SELF CHECK: 24 recorded section(s), 0 drifted`) and
the guard agree with the file-level drift check: the three policy files and the
nine craft files are untouched by this change.

## 5. What this does NOT establish

- **The host-side prompt builder** is outside the bundle: whether the host
  composes the plugin's section, and how, is not measured here. What is settled
  is the bundle's half: the text the bundle hands the host carries no marker and
  no dead bullet.
- **The session store** (`C:\Users\leroy\.dsh\sessions\…\session.v4.jsonl.zstd`)
  is multi-frame zstd and no decoder available here reads past the first frame,
  so the served prompt was proven by rendering the bundle's own composition
  path, not by reading the store back. The two agree: this session's prompt
  shows the same absence line and no markers.
- **The installed copy** (`C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow`)
  still serves the unlabelled form until it is reinstalled; the lab probe accepts
  both forms and reports which one it saw. **Superseded by §8:** the copy was
  reinstalled at 17:54 and the live app now serves the labelled form.
- **The browser side** (`client.js`) renders the swarm card; nothing here
  measures it.

## 6. Artefacts

- `index.js` — `splitSectionNumber` (`:493`), `SKILL_SECTION_LABEL` (`:508`),
  `labelSkillSection` (`:518`), `skillNumberingNote` (`:541`),
  `composeWorkerPrompt` (`:688-708`), header comment (`:14-20`).
- `test/render-prompt.test.mjs` — six new checks, six re-derived expectations.
- `docs/host-adaptation.md:39-40` — the prose about what the composition does.
- `docs/validation/swarm-lab/tools/host_prompt_probe.mjs` — the worker anchors.
- `.agents/probes/served-prompt-probe.mjs` — the served-prompt probe (9 checks).
- `.agents/reports/prompt-effect-on-agent-workflow.md` — corrected in place: a
  banner at the top, F1 rewritten as refuted, F2 marked fixed, F3 corrected,
  and the artefacts section updated.
- Scratch copies used for the mutation proofs (deleted afterwards):
  `%TEMP%\dsh-mut-a`, `%TEMP%\dsh-mut-b`, `%TEMP%\dsh-probe-mut1`,
  `%TEMP%\dsh-probe-mut2`.

## 7. Three-round verification (2026-11-26, after the change)

Asked for: "运行3轮测试 进行验证" — run the suite three times and check that it
is green and repeatable.

| round | exit | result |
| --- | --- | --- |
| 1 | 0 | `ALL SUITES PASSED (11 suites, 749 checks)` |
| 2 | 0 | `ALL SUITES PASSED (11 suites, 749 checks)` |
| 3 | 0 | `ALL SUITES PASSED (11 suites, 749 checks)` |

All three rounds agree on every line: the same per-suite counts
(`render-prompt` 161, `method` 179, `swarm-tools` 79, `gating` 121,
`verbatim` 46, `skill-stamp` 108, `encoding` 5, `capability-probe` 22,
`client-registration` 10, `host-surface` 18, self-check 27), the host arm ran
each time (`SUITE ARM: host asar = ran (D:\software\dsh\resources\app.asar)`),
and the policy self-check reported `RESULT: CLEAN` with 27 passed / 0 failed /
2 skipped (the canonical half and the craft files are skipped by design in
Self mode; the dev guard `node tools/check-policy.mjs` covers them and was
CLEAN at 37/0 against canonical `f301fe05`).

**Repeatability.** The three logs were normalised (blank lines dropped, lines
trimmed) and hashed: all three give `sha256 = E79C49EC7C32E9FB…`, 781 lines
each — the run is byte-identical across rounds, so the suite has no
order-dependent or time-dependent state.

The three logs were temporary (`%TEMP%\dsh-3run-*`) and were deleted after
the hashes were taken; no copy of them is an artefact.

## 8. The installed copy and the live app (2026-11-26, 17:54–18:00)

The change was committed as `04f625f` ("fix(bundle): the worker's skill sections say
which document numbers them") and pushed to `origin/main`.

**The installed copy had to be reinstalled.** The profile
(`C:\Users\leroy\.dsh\profiles\desktop`) pinned `github:vanpipy/dsh-swarm-workflow#2d03832`
in both the manifest and the lockfile — one commit behind the new HEAD — and the
installed copy is a real directory, not a link. Before the reinstall its `index.js`
carried none of `SKILL_SECTION_LABEL` (:508), `labelSkillSection` (:518) or
`skillNumberingNote` (:541), and 4 files differed from the source tree.

Reinstalled by commit (the README's recommended form, not a branch):

```
pnpm -C C:\Users\leroy\.dsh\profiles\desktop add "github:vanpipy/dsh-swarm-workflow#04f625f09db94664c1b77767f245cdf58c7fa357"
→ Done in 6.1s, exit 0
```

- the manifest and the lockfile now pin `04f625f`; the lockfile line count did not
  change (812 → 812) and `billion-context` stayed at `0.1.216`, so the install brought
  no unrelated change;
- installed copy vs source tree: **0 content differences** over 170 source files (only
  `.gitattributes` / `.gitignore` are absent — the pack step never carried them);
- run **inside the installed copy**: `node test/run.mjs` → `ALL SUITES PASSED (11 suites, 749 checks)`
  exit 0; `node tools/check-policy.mjs --self` → `RESULT: CLEAN` (27 passed / 0 failed /
  2 skipped) exit 0;
- backup of the previous manifest, lockfile and the 168-file copy:
  `%TEMP%\dsh-profile-backup-20261126-175401`.

**The live app.** The plugin is applied at app start, so the copy only reaches a
running agent after a restart. The app was restarted at 17:56:44 (after the 17:54:19
install), and the served worker prompt was read from a real lane spawned after that
restart. It carries

```
## Skill §8. Assignment and Reporting Contract
## Skill §12. Requirement Matching
## Skill §13. Requirement Handover
```

with the numbering note above them and **no** raw `<!-- swarm:requires … -->` marker,
while the policy keeps `## 8. Verification and Review Discipline` with §8.1–§8.4. So
both halves of the change are live: the labels and the numbering note are served, and
the marker stripping still holds.
