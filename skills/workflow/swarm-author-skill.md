---
name: swarm-author-skill
whenToUse: When creating or revising a reusable skill, or turning a repeated successful practice into an on-demand workflow for DSH.
description: Author or revise one self-contained DeepSeek Harness skill, place it in the correct project or plugin owner, and validate its discovery and behavior.
---

# Author a skill

Turn a recurring, decision-changing practice into a skill another agent can load
cold and use. A skill is an on-demand instruction bundle, not a grant of tools,
permissions, or external authority. If the current role cannot edit the target
or run the required check, report the blocked step rather than bypassing it.

## Decide the owner and location

- **Project skill:** write one canonical bundle at
  `<project>/.agents/skills/<name>/SKILL.md`. DSH also scans
  `<project>/.dsh/skills/` first. If an existing same-name skill lives there,
  update that definition rather than shadowing it. Project roots belong to the
  nearest ancestor with `.git`, or the working directory when there is none.
  Do not write a project skill into the user profile or an installed plugin.
- **Plugin-owned skill:** edit the plugin's source tree, where its package and
  registration declare shipped files. For `dsh-swarm-workflow`, keep bundled
  skills under its `skills/` directory, register the file explicitly, and give
  plugin-owned skills the `swarm-` prefix. Do not edit the installed copy or
  profile as a shortcut, and do not run an authoring workflow that writes into
  that other owner.
- Keep one authoritative copy. Before choosing a name, search existing project
  and plugin catalogs for overlap. Prefer revising a narrow overlapping skill
  to adding a competing route.

DSH discovers a directory bundle at `<root>/<name>/SKILL.md` or a flat
`<root>/<name>.md`, one level below the scanned root. Files in subdirectories
can be resources but are not discovered as separate skills. Resource links are
relative to the skill's directory. Do not depend on a skill, template, or path
outside this bundle unless it is guaranteed by the host or the workflow
explicitly handles its absence.

## Write for a cold reader

Frontmatter needs a kebab-case `name` and a one-line `description` that says
what the skill does and when to load it. `whenToUse` is optional. Make the
description discriminating enough that an unrelated task does not match it.

Write the smallest body that changes a decision:

1. State the outcome, when to use it, and any precondition or boundary before
   the procedure that depends on it.
2. Give an ordered procedure with observable completion conditions. Prefer the
   project's actual command, path, selector, or interface over generic advice.
3. Explain a rule only when the reader would choose wrongly without the reason.
   Delete background prose, repeated rules, and warnings the tool result already
   makes obvious.
4. Put detailed references in bundle-local resources and load them only for the
   branch that needs them. Every pointer must resolve, and the reader must know
   when to follow it.
5. Keep constraints in the skill that needs them. A skill cannot enforce a
   permission boundary; if a task needs a tool the role lacks, say so.

For a plugin-owned skill, also make the owner visible in the package registry,
README, and source tests. Do not copy its prose into role prompts merely to make
it available.

## Validate the skill

Check the concrete artifact, not just its style:

- **Format and reachability:** frontmatter has the intended unique name and
  description; the file is at a discovered depth; every local reference exists;
  no placeholder, stale command, or assumed tool remains.
- **Trigger and boundary:** the description names the task that should load it;
  the body does not claim permissions or responsibilities the loading role
  lacks. A neighboring skill must retain a distinct purpose.
- **Behavior:** for structural or deterministic rules, test a concrete input
  and failure as well as the success. Use a fresh DSH session to confirm the
  skill appears in the catalog and `skill` returns its body. When the task
  changes discovery or generation, load the generated skill in another fresh
  session and follow its instructions once against a real target. Inspect what
  it produced and clean up what the run created. Evidence belongs in the
  project's `.agents/` record; do not keep test artifacts that alter a real
  user workspace.
- Purely subjective guidance has no deterministic pass oracle. Do not invent
  one: report what was structurally checked and what behavioral effect remains
  unverified. Missing credentials, tools, or an unavailable target is a gap,
  not a pass.

If validation fails, correct the owner's source and rerun the affected check.
Then report the skill's location and owner, the behavior it changes, exact
validation performed, and remaining gaps. Commit or publish only when the
assignment asks for it.
