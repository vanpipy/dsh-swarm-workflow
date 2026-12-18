# The `docs/` tree is removed from the plugin, and every reference to it with it

Date: 2026-12-06
Work item: `task-graph-establishment`
Requirement of record: `.agents/requirements/task-graph-establishment.md` (T1…T5)
Supersedes: the W4 line of `.agents/decisions/2026-12-06-the-capability-is-establishing-the-task-graph.md`

## The user's order

On 2026-12-06 the user asked, in this order:

1. "请确认一下，swarm-lab 只是进行测试的场所，D:\project\dsh-plugins\dsh-swarm-workflow 才是实际的dsh插件" —
   confirm that `swarm-lab` is only a place where tests run, and that this repository is the actual DSH plugin.
   Confirmed and recorded: the plugin is this package (`package.json` → `index.js`), installed into the profile
   as a junction onto this very directory, so the plugin and the records were never two copies.
2. "移除 ./docs" — remove `./docs`.
3. When the consequences were put to them as a choice, the user answered: "插件本身不需要，删掉docs和所有的相关引用"
   — the plugin itself does not need it; delete `docs` and all the related references.

## The options, and the choice

| option | what it means | why it was not chosen |
| --- | --- | --- |
| keep the tree | `docs/` stays, the references stay | the user asked for the removal |
| keep the tree, drop the references | the records stay as an archive, the plugin stops pointing at them | the user's answer named the removal of the tree itself, not only of the pointers |
| **remove the tree and every reference** | **chosen** | — |

## What was removed, and why each removal follows from the tree

| what | why it goes with the tree |
| --- | --- |
| `docs/host-adaptation.md` + `docs/host-adaptation.json` | the machine-readable record of the adapted passages. It was the **input** of the drift guard: with it gone, every adapted section reads as drift, so the guard cannot function. |
| `tools/check-policy-sync.ps1` + `tools/check-policy.mjs` | the guard itself. With its only input removed it is dead code that can only fail, so it goes with the record. |
| `docs/validation/**` | the three test beds' evidence and the proof bed (`graph-lab`) that carried the mutation matrix, the known-defect register and the per-fix failure proofs. |
| `docs/graph-capability/README.md` | the task graph's written-down vocabulary — **moved, not lost**: it is now `GRAPH-CAPABILITY.md` at the bundle root, because the requirement of record (T1) names that document as the deliverable and a requirement's deliverable may not vanish with an unrelated tree. |

## What replaced the references

- **The adaptation map moved into `runtime-note.md`** — the file the plugin already wrote for exactly this purpose
  ("the host facts this plugin wrote") — whose surface map already names every adapted passage and the host
  surface each one replaces. The README's claims now name that map instead of the record.
- **`package.json`** no longer ships `docs/`; the file allowlist names `GRAPH-CAPABILITY.md` instead.
- **The encoding suite's exemption for `docs/validation/`** is gone: the exemption existed because the historical
  reports quoted damaged text as evidence, and those reports left with the tree. The suite now scans every text
  file it reaches, with no exemption.

## What this costs, stated plainly

1. **The plugin no longer carries a machine check that the shipped text still matches the canonical it was carried
   from.** That check was the guard's whole job. The surface map in `runtime-note.md` records *which* passage was
   adapted and *why*, but nothing compares the two byte for byte any more. A drift between the canonical and this
   bundle is now found by a reader, not by a command.
2. **The task graph's proof bed left with the tree.** The per-fix failure proofs, the known-defect register and the
   mutation matrix were the bed's. The known defects still open (B-07, H-04, H-05) lost the place that named them.
   What survives is the shipped suite (`test/swarm-graph.test.mjs`), whose five-question assertions compare VALUES,
   so an empty answer fails it — but a shipped suite is a different instrument from a mutation matrix: it proves the
   answers are true, not that each fix is individually discriminated.
3. **The requirement of record needed an addendum, not a rewrite**, because its `source:` pointers have to resolve.
   The addendum states that the bed's documents are recoverable at commit `60d0fe8`.

## What was deliberately not changed

- **The corpus's historical records.** `.agents/reports/**` and the older requirement sets still name the files they
  cited. They are records of what was true when they were written, and rewriting them would make the record lie
  about its own past. The live documents — the requirement of record, this decision, the board tasks — resolve.
- **The shipped text itself.** No policy, briefing or skill passage was reworded to accommodate the removal; only
  the pointers to the removed tree changed.

## Recovery

Everything deleted is in commit `60d0fe8` on branch `004-graph-task-capability`:

```
git show 60d0fe8:docs/host-adaptation.md
git show 60d0fe8:docs/validation/graph-lab/expectation-vs-defects.md
git show 60d0fe8:docs/validation/graph-lab/requirements.md
```

The commit was made before the removal, for exactly this reason. Restoring a single file is therefore a one-line
command; restoring the tree is `git checkout 60d0fe8 -- docs tools/check-policy-sync.ps1 tools/check-policy.mjs`,
which would also require re-adding the guard's step to the runner and its checks to the method suite.
