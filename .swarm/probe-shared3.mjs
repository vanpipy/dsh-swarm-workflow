import { readFileSync } from 'node:fs'
import { parseSections } from '../craft/parse-craft.mjs'
const show = (text, label) => {
  const s3 = parseSections(text).find((x) => x.number === 3)
  console.log(label + ': section 3 has ' + (s3 ? s3.bullets.length : '?') + ' bullets')
  if (s3) for (const b of s3.bullets) console.log('  #' + b.ordinal + ' ' + b.text.slice(0, 76))
}
show(readFileSync(process.argv[2], 'utf8'), process.argv[3])
