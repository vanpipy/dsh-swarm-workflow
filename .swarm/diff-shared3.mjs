import { readFileSync } from 'node:fs'
import { parseSections } from '../craft/parse-craft.mjs'
const bullets = (p) => {
  const s3 = parseSections(readFileSync(p, 'utf8')).find((x) => x.number === 3)
  return s3 ? s3.bullets.map((b) => b.text) : []
}
const head = bullets(process.argv[2])
const now = bullets(process.argv[3])
console.log('HEAD ' + head.length + ' bullets, NOW ' + now.length + ' bullets')
const nowSet = new Set(now)
for (const [i, text] of head.entries()) {
  if (!nowSet.has(text)) console.log('REMOVED (was HEAD #' + (i + 1) + '): ' + text.slice(0, 100))
}
const headSet = new Set(head)
for (const [i, text] of now.entries()) {
  if (!headSet.has(text)) console.log('REWORDED (now #' + (i + 1) + '): ' + text.slice(0, 100))
}
