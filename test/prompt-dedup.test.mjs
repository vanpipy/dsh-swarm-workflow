// Guard the post-split prompt structure against reintroducing the removed
// monolithic method or copying the same long instruction into every document.
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const read = (relative) => readFileSync(`${root}/${relative}`, 'utf8')
const documents = {
  policy: read('prompt-overlay.md'),
  coordinator: read('swarm-prompt.md'),
  worker: read('worker-prompt.md'),
}
const roleFiles = readdirSync(`${root}/skills/roles`).filter((name) => name.endsWith('.md')).sort()
const roles = Object.fromEntries(roleFiles.map((name) => [name, read(`skills/roles/${name}`)]))
let checks = 0
let failures = 0
const check = (label, ok) => {
  checks += 1
  if (ok) console.log(`ok    ${label}`)
  else { failures += 1; console.log(`FAIL  ${label}`) }
}
const paragraphs = (text) => text.split(/\r?\n\s*\r?\n/).map((part) => part.replace(/\s+/g, ' ').trim()).filter((part) => part.length >= 100)
const seen = new Map()
let duplicate = false
for (const [name, text] of Object.entries(documents)) {
  for (const paragraph of new Set(paragraphs(text))) {
    if (seen.has(paragraph) && seen.get(paragraph) !== name) duplicate = true
    seen.set(paragraph, name)
  }
}
check('Shared policy, Coordinator method, and worker handoff contain no duplicate long paragraph', !duplicate)
check('Policy no longer carries the removed numbered Coordinator orchestration', !/^## \d+\. Swarm Orchestration/m.test(documents.policy))
check('Coordinator method does not restate the shared policy', !documents.coordinator.includes('# Shared engineering policy'))
check('Worker handoff does not contain Coordinator-only role selection', !documents.worker.includes('## Choose the next role'))
check('Removed mega-skill path is absent from shipped prompts', !Object.values(documents).some((text) => text.includes('skills/swarm-engineering/swarm-engineering.md')))
check('The four dedicated role skill files exist', roleFiles.join(',') === 'coordinator.md,developer.md,reviewer.md,tester.md')
const names = Object.values(roles).map((text) => /^name:\s*(.+)$/m.exec(text)?.[1])
check('Role skills have distinct registered names', new Set(names).size === 4 && names.join(',') === 'swarm-coordinator,swarm-developer,swarm-reviewer,swarm-tester')
check('Tester and Reviewer do not receive Coordinator dispatch instructions', !roles['tester.md'].includes('swarm_delegate_developer') && !roles['reviewer.md'].includes('swarm_delegate_developer'))
check('Developer and Tester are distinct responsibilities', roles['developer.md'].includes('# Developer') && roles['tester.md'].includes('# Tester') && !roles['developer.md'].includes('# Tester'))
check('Each role skill states its own role-specific boundary', Object.entries(roles).every(([file, text]) => text.includes(`# ${file.replace('.md', '').replace(/^./, (c) => c.toUpperCase())}`)))
check('Role skills do not retain old numbered mega-skill headings', !Object.values(roles).some((text) => /^## \d+\./m.test(text)))
check('Shipped prompts retain the live capability marker contract', (await import('../index.js')).renderPrompt('<!-- swarm:capabilities -->', ['subagent'], {}).includes('## Host capabilities'))
console.log(`SUITE CHECKS: ${checks}`)
if (failures > 0) console.log(`${failures} CHECK(S) FAILED`)
process.exitCode = failures === 0 ? 0 : 1
