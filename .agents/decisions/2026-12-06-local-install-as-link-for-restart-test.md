# Decision — the restart test runs against a link, not the published tarball

Date: 2026-12-06
Work item: `graph-task-capability` (Stage 1 verification)
Subject: how the plugin reaches the desktop profile before the restart test

## The question

Stage 1 changed the plugin in two commits that are **not pushed**
(`4d19102`, `c660e3c` on `004-graph-task-capability`). The profile was
holding the plugin as a published package: `github:vanpipy/dsh-swarm-workflow#04f625f`,
a real directory in `node_modules`. That copy cannot contain `swarm_graph`,
because it was taken before the work existed.

To test the new build after a restart of the GUI, the profile has to load the
working tree.

## The options

1. Push the branch and install from GitHub at the new commit. Cost: a push the
   user has not authorised, and the branch is a work branch, not a release.
2. Pack the working tree into a tarball and install that. Cost: the tarball
   must be repacked for every change, so the restart test and the next edit
   cycle are serialised by a packaging step.
3. Install a link to the working tree. Cost: the profile then runs the tree,
   not the published artifact, so this configuration no longer proves the
   packaging.

## The choice

Option 3, for the restart test only.

`pnpm add link:D:/project/dsh-plugins/dsh-swarm-workflow` in
`C:\Users\leroy\.dsh\profiles\desktop` gives the profile a junction onto the
working tree, so the restart picks up `swarm_graph` and the graph module
without any further step.

The packaging is **not** left unproven: `pnpm pack` was run against the same
tree and the tarball carries all five graph modules
(`tools/task-graph/{build,cli,derive,index,ops}.mjs`) plus `index.js`, because
`package.json`'s `files` whitelist already lists `tools/`. The published
artifact and the link differ only in how the tree is obtained.

## What it costs

- `billion-context` was re-resolved from `0.1.216` to `0.1.218` while the
  lockfile was rewritten. The manifest already declared `^0.1.218`; the old
  lockfile resolved it to `0.1.216`, so the installed copy was below the
  declared range. It is now inside it.
  The running `billion-context` server (pid 9060) started on 2026-12-05 and
  still holds the old code in memory while the files on disk are the new ones:
  a lazily required module could be read from the new tree by the old process.
  A restart of the app clears that.
- The profile no longer proves that the published package works. It will again
  when the branch is pushed and the tarball path is retaken.

## How to undo it

The state before this install is kept at
`%TEMP%\dsh-profile-backup-20261206-155344` (`package.json.bak`,
`pnpm-lock.yaml.bak`, `cordis.patch.yml.bak`). To go back to the published
package:

```
cd C:\Users\leroy\.dsh\profiles\desktop
pnpm add "github:vanpipy/dsh-swarm-workflow#04f625f09db94664c1b77767f245cdf58c7fa357"
```

To go back to a link after the branch is pushed, use the same `pnpm add
link:…` command again.

## How it is checked

- `node tools/check-policy.mjs --self` from the **installed** copy: CLEAN,
  24 recorded sections, 0 drifted.
- `node test/run.mjs` from the **installed** copy: ALL SUITES PASSED
  (12 suites, 843 checks), exit 0.
- The graph module imported **through the junction**
  (`file:///C:/Users/leroy/.dsh/profiles/desktop/node_modules/dsh-swarm-workflow/tools/task-graph/index.mjs`)
  exports `MAX_PARENTS, OP_NAMES, SWARM_DIR, deriveGraph, resolveRoot, runOp`;
  `deriveGraph` over this tree returns 495 nodes and 2167 edges, and
  `runOp('coverage', …)` returns the full envelope
  (`op, degraded, degradedReason, degradationChecks, vocabulary, inputs,
  denominator, result, resultKeys`).
- `pnpm pack` on the same tree: the tarball carries all five graph modules.
