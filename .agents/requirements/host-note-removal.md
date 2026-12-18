# The host note is removed

The user ordered (m02637): "移除 runtime-note.md 以及相关引用" — remove
`runtime-note.md` and the references to it. This file is the requirement of
record for that work item.

The host note was the plugin's own file: the only shipped file that carried
scope markers (`<!-- swarm:note ... -->`), gating markers
(`<!-- swarm:requires ... -->`) and the capability marker. It was composed into
the Coordinator prompt, the worker prompt and the skill bodies, and it carried
the host identity, the Jcode-to-DeepSeek-Harness surface map, the requirement
handover, the verification path and the live capability block.

Removing it is a removal of prose, not of a store: no graph, board or corpus
data moves, and the plugin keeps the same behaviour everywhere else.

## HN-1 — the file and every reference to it are gone

`runtime-note.md` is deleted from the bundle, and no shipped file names it.

check: `runtime-note.md` does not exist in the bundle root, and a scan of
every shipped text file finds no occurrence of `runtime-note` outside the
historical records under `.agents/` and `test/method-report.md`, except the one
line in `test/gating.test.mjs` that asserts the module does not name it.

source: user instruction m02637; the same shape the `docs/` removal followed
(commit 816cec6).

## HN-2 — the prompts are composed without the note

The Coordinator prompt is the policy plus the delegation briefing; the worker
prompt is the policy cut at the worker cut, the numbering note and the three
skill sections; the skill body is the skill file's own content. The live
capability block still reaches the prompt, and no shipped file carries a marker
any more, so the gating engine that stays in the module has nothing to gate.

check: `composeCoordinatorPrompt` and `composeWorkerPrompt` take no `note`
input; the capability block is still appended to the composed prompt; the
registered skill body is the parsed file body with no host block prepended.

source: the removal decision (`.agents/decisions/2026-12-06-the-host-note-is-removed.md`).

## HN-3 — the plugin's public surface no longer exposes the note's parser

`parseRuntimeNote` is not exported any more, and no note-specific code
(`NOTE_MARKER`, `noteBlocks`, `resolveNote`, `CRAFT_TOKEN`, `RUNTIME_NOTE`)
remains in the module.

check: `import * as bundle from '../index.js'` exposes no `parseRuntimeNote`,
and a grep of `index.js` for the note's identifiers returns nothing.

source: the removal decision.

## HN-4 — the shipped suite proves the bundle without the note

No test reads the deleted file, and the suite that ships with the bundle still
passes. A test whose subject was the note is removed rather than rewritten into
a test of nothing.

check: `node test/run.mjs` exits 0, and a grep of `test/` for `runtime-note`
finds no read of a file that no longer exists.

source: the removal decision.

## HN-5 — the adaptation map survives the file that carried it

The surface map recorded which passage of the shipped text was adapted to this
host and which host surface it names. Its home is gone, so the map moves to the
decision record instead of being dropped with the file.

check: `.agents/decisions/2026-12-06-the-host-note-is-removed.md` carries the
adapted passages and the host surface each one names.

source: the removal decision.
