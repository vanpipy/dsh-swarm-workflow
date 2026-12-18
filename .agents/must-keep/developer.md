# Must-keep list for `skills/swarm-engineering/developer.md`

Current size: 7233 bytes.

## A rule you must keep, stated here

Each line is a rule the suite owns. Keep the marker text as it is,
or keep a wording that contains it byte for byte. Do not drop the rule.

- **a failed read is not a read**
  - keep this pointer here: `a read that fails is not a read you repeat`
  - this text belongs to skill: do NOT restate it here, and do not copy it here
- **the first obligation is a write**
  - keep this pointer here: `The design travels in writing`
  - this text belongs to skill: do NOT restate it here, and do not copy it here

## Text the test suite asserts

Each line is a literal a suite checks with `includes`. It must survive.

- `function`  — asserted by capability-probe.test.mjs, client-registration.test.mjs, host-runtime.test.mjs, render-prompt.test.mjs, review-queue-page.test.mjs, review-queue.test.mjs, swarm-graph.test.mjs, swarm-tools.test.mjs
- `string`  — asserted by capability-probe.test.mjs, client-registration.test.mjs, craft-examples.test.mjs, craft-inject.test.mjs, gating.test.mjs, lsp-go.test.mjs, lsp-java.test.mjs, lsp-provider.test.mjs, lsp-typescript.test.mjs, module-coverage.test.mjs, render-prompt.test.mjs, review-queue-page.test.mjs, style-check.test.mjs, style-report.test.mjs, swarm-graph.test.mjs, swarm-tools.test.mjs, task-graph-build.test.mjs, task-graph-ops.test.mjs
- `process`  — asserted by craft-inject.test.mjs
- `docstring`  — asserted by craft-inject.test.mjs
- `swarm-craft`  — asserted by craft-inject.test.mjs
- `, not `  — asserted by craft-truth.test.mjs
- `swarm-engineering`  — asserted by gating.test.mjs, method.test.mjs, skill-stamp.test.mjs, style-check.test.mjs
- `shared.md`  — asserted by gating.test.mjs, method.test.mjs, render-prompt.test.mjs, skill-stamp.test.mjs
- `compaction`  — asserted by lane-activity.test.mjs
- `, and `  — asserted by lsp-go.test.mjs
- `broken`  — asserted by lsp-java.test.mjs
- `return`  — asserted by lsp-provider.test.mjs
- `number`  — asserted by lsp-python.test.mjs
- `module`  — asserted by lsp-python.test.mjs
- `shared`  — asserted by method.test.mjs, prompt-dedup.test.mjs, render-prompt.test.mjs
- `1. How to use this file`  — asserted by method.test.mjs
- `developer`  — asserted by method.test.mjs, prompt-dedup.test.mjs, render-prompt.test.mjs
- `The developer's craft`  — asserted by method.test.mjs
- `2. Name the target before the edit`  — asserted by method.test.mjs
- `3. Shape the change`  — asserted by method.test.mjs
- `4. Make the code say what it means`  — asserted by method.test.mjs
- `5. Prove it as you go`  — asserted by method.test.mjs
- `6. The language pieces`  — asserted by method.test.mjs
- `**process**`  — asserted by method.test.mjs
- `languages/`  — asserted by method.test.mjs
- `TypeScript`  — asserted by method.test.mjs
- `Python`  — asserted by method.test.mjs
- `a read that fails is not a read you repeat`  — asserted by prompt-dedup.test.mjs
- `The design travels in writing`  — asserted by prompt-dedup.test.mjs
- `swarm-craft-developer`  — asserted by render-prompt.test.mjs, skill-stamp.test.mjs
- `second`  — asserted by review-queue.test.mjs
- `# The developer's craft`  — asserted by skill-stamp.test.mjs
- `whenToUse:`  — asserted by skill-stamp.test.mjs
- `languages`  — asserted by style-check.test.mjs
- `description`  — asserted by swarm-graph.test.mjs
- `detail`  — asserted by swarm-graph.test.mjs
- `diagnostic`  — asserted by swarm-tools.test.mjs

## Headings

The heading list stays as it is, in the same order:

- `# The developer's craft`
- `## 1. How to use this file`
- `## 2. Name the target before the edit`
- `## 3. Shape the change`
- `## 4. Make the code say what it means`
- `## 5. Prove it as you go`
- `## 6. The language pieces`

