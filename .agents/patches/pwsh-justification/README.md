# PowerShell empty-justification compatibility (2026-12-23)

Experiment 003 recorded 39 failed pwsh calls: Standard 8 (7 danger-full-access, 1 workspace-write), Swarm 31 (20 danger-full-access, 11 workspace-write), all with an explicitly supplied empty reason while session standing mode was danger-full-access. `test/fixtures/pwsh-justification-cases.json` preserves the actual role, session, step and relevant argument fields. The native model-facing schema advertised sandbox_permissions and justification as optional; the model emitted empty strings. No conclusion about upstream provider wire transformation is necessary.

The installed DSH module `@deepseek-ai/dsh-tool-pwsh/src/index.ts` validates the reason before resolving standing policy. The shared `@deepseek-ai/dsh-sandbox/src/escalation.ts` approval branch treats equal/weaker requests as no-ops with no permission change. The native source fix is retained as `pwsh-justification.patch`, relative to the PowerShell package root. It resolves effective policy first, ignores a valid redundant target, normalizes an unused blank reason and still validates genuine widening before the unchanged approval seam. The installed Electron archive is intentionally untouched. Native build and full Host deployment of that patch remain unverified.

The Swarm-owned operational mitigation is in `prompt-overlay.md` and `role-policy.js`: explicit guidance before model calls plus a monotonic deny-only guard that returns a concrete corrective retry instruction on a blank reason. This does NOT automatically execute the rejected command or alter arguments; the Host tool API explicitly protects logged arguments and only permits allow/deny/ask decisions. Valid native calls and approvals remain unchanged; read-only Reviewer still denies PowerShell. This mitigates avoidable retry loops but cannot guarantee no first malformed call. No security bypass, new tool or generic permission waiver is introduced. Standard sessions are not changed by Swarm role policy.

## Reproduce without external experiment files

From the repository root, choose a new scratch directory:

```powershell
$scratch = Join-Path $env:TEMP ('swarm-pwsh-fix-' + [guid]::NewGuid().ToString('N'))
node .agents/patches/pwsh-justification/prepare.mjs D:/software/dsh/resources/app.asar $scratch
node .agents/patches/pwsh-justification/replay.mjs $scratch
node test/run.mjs --only preset-alignment,reviewer-tools,coordinator-queue,prompt-budget,module-coverage,specialization
```

The prepare script reads the actual archive and produces a source and compiled-JS candidate in scratch; it refuses a pre-existing scratch directory. The replay extracts the original and patched authorization prefix and reuses the actual historical permission arguments, with harmless placeholder command metadata; it executes no shell commands and stubs approval outcomes. Observed original 39/39 rejected, patched 39/39 pass with zero approval calls, 16/16 boundary cases pass. The upstream patch was also checked with git apply --check against matching extracted source. The repository runner passed 6 suites / 297 checks, including 31 historical Swarm guard cases and positive permission boundaries, prompt contract, and real Host specialization. No CI run or fresh autonomous efficacy trial yet.

Recorded normalized prompt size: overlay 4989 -> 5273 bytes, shipped 27803 -> 28087, corpus 162711 -> 162995; duplicate limits unchanged. Role-policy module 236 -> 248 lines, longest function 54 -> 60. Baseline records retain previous module spans. No new skill. Reinstall/restart linked plugin before next experiment; current Host core is not patched by the plugin.
