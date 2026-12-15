# Must-keep list for `skills/swarm-engineering/tester.md`

Current size: 6388 bytes.

## A rule you must keep, stated here

Each line is a rule the suite owns. Keep the marker text as it is,
or keep a wording that contains it byte for byte. Do not drop the rule.


## Text the test suite asserts

Each line is a literal a suite checks with `includes`. It must survive.

- `function`  — asserted by capability-probe.test.mjs, client-registration.test.mjs, host-runtime.test.mjs, render-prompt.test.mjs, review-queue-page.test.mjs, review-queue.test.mjs, swarm-graph.test.mjs, swarm-tools.test.mjs
- `string`  — asserted by capability-probe.test.mjs, client-registration.test.mjs, craft-examples.test.mjs, craft-inject.test.mjs, gating.test.mjs, lsp-go.test.mjs, lsp-java.test.mjs, lsp-provider.test.mjs, lsp-typescript.test.mjs, module-coverage.test.mjs, render-prompt.test.mjs, review-queue-page.test.mjs, style-check.test.mjs, style-report.test.mjs, swarm-graph.test.mjs, swarm-tools.test.mjs, task-graph-build.test.mjs, task-graph-ops.test.mjs
- `result`  — asserted by client-registration.test.mjs, swarm-graph.test.mjs, swarm-tools.test.mjs, task-graph-cli.test.mjs
- `process`  — asserted by craft-inject.test.mjs
- `swarm-craft`  — asserted by craft-inject.test.mjs
- `, not `  — asserted by craft-truth.test.mjs
- `shared.md`  — asserted by gating.test.mjs, method.test.mjs, render-prompt.test.mjs, skill-stamp.test.mjs
- `, and `  — asserted by lsp-go.test.mjs
- `helper`  — asserted by lsp-go.test.mjs, lsp-provider.test.mjs
- `broken`  — asserted by lsp-java.test.mjs
- `rename`  — asserted by lsp-provider.test.mjs
- `return`  — asserted by lsp-provider.test.mjs
- `shared`  — asserted by method.test.mjs, prompt-dedup.test.mjs, render-prompt.test.mjs
- `1. How to use this file`  — asserted by method.test.mjs
- `tester`  — asserted by method.test.mjs, prompt-dedup.test.mjs, render-prompt.test.mjs
- `The tester's craft`  — asserted by method.test.mjs
- `2. Choose the oracle`  — asserted by method.test.mjs
- `3. Make the check discriminate`  — asserted by method.test.mjs
- `4. Cover the boundary, not the middle`  — asserted by method.test.mjs
- `5. Prove the check can fail`  — asserted by method.test.mjs
- `6. Report honestly`  — asserted by method.test.mjs
- `reviewer`  — asserted by method.test.mjs, prompt-dedup.test.mjs, render-prompt.test.mjs
- `reviewer.md`  — asserted by method.test.mjs, render-prompt.test.mjs
- `**process**`  — asserted by method.test.mjs
- `languages/`  — asserted by method.test.mjs
- `**craft of the check**`  — asserted by method.test.mjs
- `check:`  — asserted by method.test.mjs
- `swarm-craft-tester`  — asserted by render-prompt.test.mjs, skill-stamp.test.mjs
- `requirements`  — asserted by review-queue.test.mjs, swarm-graph.test.mjs, task-graph-build.test.mjs, task-graph-cli.test.mjs, task-graph-ops.test.mjs
- `second`  — asserted by review-queue.test.mjs
- `review`  — asserted by review-queue.test.mjs
- `# The tester's craft`  — asserted by skill-stamp.test.mjs
- `whenToUse:`  — asserted by skill-stamp.test.mjs
- `oracle`  — asserted by style-check.test.mjs
- `languages`  — asserted by style-check.test.mjs
- `coverage`  — asserted by swarm-graph.test.mjs, task-graph-cli.test.mjs, task-graph-ops.test.mjs
- `writes`  — asserted by swarm-graph.test.mjs
- `description`  — asserted by swarm-graph.test.mjs
- `running`  — asserted by swarm-tools.test.mjs

## Headings

The heading list stays as it is, in the same order:

- `# The tester's craft`
- `## 1. How to use this file`
- `## 2. Choose the oracle`
- `## 3. Make the check discriminate`
- `## 4. Cover the boundary, not the middle`
- `## 5. Prove the check can fail`
- `## 6. Report honestly`

