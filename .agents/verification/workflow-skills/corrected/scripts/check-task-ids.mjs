import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
let invalid = false

for (const [index, line] of readFileSync(resolve(root, 'TASKS.md'), 'utf8').split(/\r?\n/).entries()) {
  const match = line.match(/^\s*-\s+(\d+):/)
  if (!match) continue
  invalid = true
  console.error(`TASKS.md:${index + 1}: bare task id "${match[1]}"; write TASK-${match[1]} instead`)
}

if (invalid) process.exit(1)
console.log('Task IDs use TASK-<number>.')
