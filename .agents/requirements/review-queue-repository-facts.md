# Review queue: the repository facts

Work item: `review-queue-repository-facts`
Plugin: `dsh-swarm-workflow` (the existing plugin; this work adds no plugin)
Date: 2026-12-13
Asked for by: the user, in the Web GUI — "I think the review queue should include the
repository information like the directory, feature branch name and upstream branch like
`main` or others."

## Part 1 — The design of record

### D1 — What an item records about the work

A queue item says which work it covers. That work lives somewhere: a directory, a
feature branch, and the upstream branch the feature branch is based on. Today the
item's subject carries only the requirement set's path, the repository directory and
two revisions. The branch names are missing, and they are the facts a reviewer
reaches for first: "which branch is this? based on `main`?"

The subject therefore gains two fields beside the ones it has:

| field | meaning |
| --- | --- |
| `repo` | the directory the work happened in (already there) |
| `branch` | the feature branch the work is on |
| `upstream` | the branch the feature branch is based on, e.g. `main` |
| `base` | the base revision (already there) |
| `head` | the head revision (already there) |

The names are the ones the user used: the directory, the feature branch name, the
upstream branch.

### D2 — Where the facts come from

The caller of `swarm_review record` may name the facts. When it does not, the store
derives them from git and writes them into the item, so an item is complete without
the agent having to remember the branch it is on. The derivation:

1. the repository directory: the subject's `repo` when it is a directory, otherwise
   the workspace root;
2. the feature branch: the local branch that contains the item's `head` revision when
   the item names one, otherwise the branch that is checked out;
3. the upstream branch, in this order: the branch's own upstream (`<branch>@{u}`),
   then the remote's default branch (`origin/HEAD`), then the remote branch that
   contains the revision. The remote's name is stripped, so `origin/main` is recorded
   as `main`.

Every git call is bounded (a timeout, no shell) and every failure is absorbed: a
directory that is not a repository yields empty facts, and the recording still
succeeds. Reading the facts never fails a review.

The caller's values win: a caller that names a branch keeps it.

### D3 — The module

A new shipped module `tools/review/repo.mjs` owns the derivation. It is the only
place that runs git. The store asks it for the facts; the item's normalizer keeps
the two new fields; the barrel re-exports it.

### D4 — What the page shows

The list row gains a facts line under the title: the repository's name, the feature
branch, and the upstream branch, e.g. `swarm-lab · master → main`. The detail pane
gains a "Repository" card beside the status card, with the directory, the feature
branch, the upstream branch and the revisions. The search field matches the facts
too, so `main` finds the items based on `main`.

An item that carries no facts shows the honest empty text, not a guess.

### D5 — What must not drift

- The item's schema string stays `swarm.review/1`: the two fields are additive, and
  an item written before this round still reads.
- The page still never writes. The tool writes.
- The five states, the verdicts and the severities do not change.

## Part 2 — The requirements

| id | requirement | observable check |
| --- | --- | --- |
| RF-1 | The item's subject carries `branch` and `upstream` beside `repo` | `normalizeSubject` returns both, and an item file written by `record` carries them |
| RF-2 | `swarm_review record` derives the facts when the caller does not name them | the item file of a recording in a git repository names the directory, the feature branch and the upstream branch |
| RF-3 | The caller's facts win over the derived ones | a recording that names a branch keeps that branch in the file |
| RF-4 | A directory that is not a repository yields no facts and no failure | `repoFacts` on a plain directory returns empty fields; the recording still succeeds |
| RF-5 | The derivation runs in one module that owns every git call | `tools/review/repo.mjs` is the only module that runs git, and it is shipped and covered by a test |
| RF-6 | The list row shows the facts | the row carries a facts line with the repository's name, the feature branch and the upstream branch |
| RF-7 | The detail shows the facts | the detail carries a "Repository" card with the directory, the feature branch, the upstream branch and the revisions; an item without facts says so |
| RF-8 | The search matches the facts | searching for the branch name keeps the item in the list |

## Part 3 — Not in scope

- The queue's states, the verdicts and the severities: unchanged.
- The remote branches the derivation may name: only the local branch and the upstream
  branch are recorded.
- The commits, the diff and the review layers: the queue names the work, it does not
  show it.
- A separate plugin: the work lands in `dsh-swarm-workflow`.

## Part 4 — Evidence

The suites run with the host's own binary as Node:
`& "C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe" test\run.mjs`
in `D:\project\dsh-plugins\dsh-swarm-workflow` → **ALL SUITES PASSED (31 suites, 2324 checks)**, exit 0.
`review-queue.test.mjs` (the host half) grew from 38 to 55 checks; `review-queue-page.test.mjs` (the client
half) grew from 22 to 26.

| id | how it was checked | what the check said |
| --- | --- | --- |
| RF-1 | `test/review-queue.test.mjs` — "the record writes the feature branch into the item", "…the upstream branch…" | the item file carries `subject.branch` and `subject.upstream`; `tools/review/item.mjs`'s `normalizeSubject` returns both |
| RF-2 | a git fixture of the suite's own: `git init -b main`, a clone, a `feature/x` branch and an orphan `other` branch; "the facts name the branch the work is on", "the facts name the upstream branch the work is based on", "the record writes the directory/feature branch/upstream branch into the item" | `feature/x`, `main`, and the directory are written into the item file; the record touches nothing but that one file |
| RF-3 | "the caller's repository wins over the derived one", "…branch…", "…upstream…" | `caller-branch` / `caller-upstream` / `D:/nowhere/other` survive the record |
| RF-4 | "a directory that is not a repository yields no facts", "a path that is not a directory yields no facts" | empty `{repo, branch, upstream}`; the suite's own recording in a plain directory still succeeds |
| RF-5 | "one module owns every git call" — the suite reads every `tools/review/*.mjs` | exactly one module mentions `child_process`: `tools/review/repo.mjs` |
| RF-6 | `test/review-queue-page.test.mjs` — "the row carries the repository facts of its item" | the row carries `swarm-lab · feature/x → main`, and the line's `title` is the directory |
| RF-7 | "the detail carries the repository card", "an item that records no repository says so" | the card carries Directory / Feature branch / Upstream branch / Base revision / Revision; an item without facts says "This item records no repository." |
| RF-8 | "the search field matches the branch of an item" | searching `feature/x` keeps exactly the item that is on that branch |

Beyond the suites, the round was verified in the running GUI (the plugin was toggled off and on, then the
window was refreshed):

- the list row reads `swarm-lab word frequency` / `swarm-lab · master` / `changes-requested  8/9 claims
  5 open`;
- the detail bar carries the pill `swarm-lab · master`;
- the **Repository** card reads: Directory `D:/project/swarm-lab`, Feature branch `master`, Upstream branch
  `master`, Revision `127047e`;
- the status line reads `live · 1 items · session-12624105-fe0c-457c-9ed5-e12f1de254d7`.

The live queue item `D:\project\.agents\reviews\swarm-lab-word-frequency.json` was written before the queue
carried the facts, so it was backfilled once with the plugin's own module
(`tools/review/repo.mjs` → `repoFacts('D:/project/swarm-lab', '127047e')` → `master` / `master`); only the
subject was touched, and the claims, the findings and the provenance of the review are untouched.

The module-coverage baseline was re-recorded for the round: the shipped set moves from 20 modules and 14 495
lines to 21 modules and 15 037 lines (`tools/review/repo.mjs` is the new module; `client.js` 2 009 → 2 084;
`index.js` 2 977 → 2 994; `tools/review/store.mjs` 233 → 294; `tools/review/item.mjs` 146 → 148;
`tools/review/index.mjs` 50 → 57).

