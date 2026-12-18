/**
 * Regenerate the worked-example declarations in `craft/craft-map.json` from the
 * craft files themselves.
 *
 * The declarations are a copy of what the craft files already say: every
 * example is a meta line that names its rule, its version floor and its
 * source, and the declaration repeats that in the mapping table so the runtime
 * can answer an address without reading every file. A copy that is written by
 * hand drifts; this writes it from the files.
 *
 * The script is deliberately narrow:
 *
 *   - it only touches the top-level `examples` key of the mapping table;
 *   - it refuses to write when the rest of the table would change, so a
 *     reformat of the file is never smuggled in with the new declarations;
 *   - it prints what it would write, and writes only with `--write`.
 *
 * Usage:
 *
 *   node .agents/tools/regenerate-examples.mjs            # print the proposal
 *   node .agents/tools/regenerate-examples.mjs --write    # write it
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { parseExamples } from '../../craft/parse-craft.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..', '..')
const mapPath = join(root, 'craft', 'craft-map.json')
const current = readFileSync(mapPath, 'utf8')
const map = JSON.parse(current)

/**
 * The declarations the craft files carry, grouped by language, in the order the
 * mapping table lists the languages.
 * @returns {object} the declarations.
 */
function collect() {
  const examples = {}
  for (const [language, entry] of Object.entries(map.languages ?? {})) {
    const file = String(entry.file).replace('./', '')
    const text = readFileSync(join(root, file), 'utf8')
    const found = parseExamples(text)
    if (found.length === 0) continue
    examples[language] = found.map((example) => ({
      file,
      section: example.section,
      rule: example.rule,
      language: example.language,
      floor: example.floor,
      source: example.source,
    }))
  }
  return examples
}

// The mapping table keeps the line endings it has: the file in the repository
// is CRLF, and a script that wrote LF would reformat every line of it.
const eol = current.includes('\r\n') ? '\r\n' : '\n'
const serialize = (value) => `${JSON.stringify(value, null, 2).replace(/\n/g, eol)}${eol}`

const proposals = collect()
const next = { ...map, examples: proposals }
const serialized = serialize(next)

// The guard: the table with the old declarations back in place must be the file
// as it stands, character for character. If it is not, the file was written with
// another convention and this script would reformat it; refuse instead.
const roundTrip = serialize(map)
if (roundTrip !== current) {
  console.log('REFUSED: the mapping table does not round-trip, so writing it would reformat it.')
  console.log(`  current length ${current.length}, round-trip length ${roundTrip.length}`)
  process.exit(1)
}

const before = Object.keys(map.examples ?? {}).length
const after = Object.keys(proposals).length
console.log(`languages with declarations: ${before} -> ${after}`)
for (const [language, entries] of Object.entries(proposals)) {
  const chars = entries.reduce((total, entry) => total + entry.rule.length, 0)
  console.log(`  ${language}: ${entries.length} example(s), rule ids ${entries.map((entry) => entry.rule).join(', ')} (${chars} chars of rule ids)`)
}

if (process.argv.includes('--write')) {
  writeFileSync(mapPath, serialized, 'utf8')
  console.log('WROTE craft/craft-map.json')
} else {
  console.log('DRY RUN: nothing written. Pass --write to apply.')
}
