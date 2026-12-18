import { readFileSync } from 'node:fs'
import { parseSections } from '../craft/parse-craft.mjs'
const md = readFileSync(process.argv[2], 'utf8')
const s3 = parseSections(md).find((x) => x.number === 3)
console.log('section 3 bullets: ' + s3.bullets.length)
const lines = md.split(/\r?\n/)
let inS3 = false
for (const line of lines) {
  if (/^##\s+3\./.test(line)) { inS3 = true; continue }
  if (/^##\s+/.test(line)) { inS3 = false }
  if (inS3 && /^###\s+/.test(line)) console.log('  ' + line)
}
const rules = readFileSync(process.argv[3], 'utf8')
console.log('--- verifyAnchors callers ---')
