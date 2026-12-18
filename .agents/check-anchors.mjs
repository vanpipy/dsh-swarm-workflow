import { readFileSync } from 'node:fs'
import { loadCorpus, RULES, NOT_DECIDED } from '../tools/code-style/rules.mjs'
const corpus = loadCorpus(process.argv[2])
const collapse = (t) => String(t ?? '').replace(/\s+/g, ' ').trim()
let bad = 0
for (const rule of [...RULES, ...NOT_DECIDED]) {
  const found = corpus.get(rule.id)
  if (found === undefined) { console.log('MISSING ' + rule.id); bad++; continue }
  if (collapse(rule.text) !== collapse(found)) { console.log('DRIFT ' + rule.id + '\n  rule: ' + rule.text + '\n  corpus: ' + found); bad++ }
}
console.log(bad === 0 ? 'ALL ' + (RULES.length + NOT_DECIDED.length) + ' ANCHORS RESOLVE (id + text)' : bad + ' ANCHORS BAD')
