/**
 * Measure which topics the shipped craft files actually cover, and in which
 * section.
 *
 * The runtime injection is only accurate if the map's topic -> section rows are
 * derived from what the files say, not from what a topic is called. This probe
 * answers one question per topic: which sections of which language file carry
 * at least one of the topic's keywords.
 *
 * Usage: node .agents/tools/measure-craft-topics.mjs
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const ROOT = new URL('../../', import.meta.url)
const LANGUAGES = ['python', 'java', 'go', 'typescript', 'rust']

const TOPICS = {
  timeout: ['timeout', 'time out', 'timed out', 'deadline', 'hang', 'hangs', 'cancellation', 'cancel', 'abort', 'without a timeout'],
  concurrency: ['goroutine', 'thread', 'thread-safe', 'mutex', 'lock', 'semaphore', 'concurrent', 'race', 'deadlock', 'channel', 'async', 'await', 'promise', 'future', 'pool'],
  errors: ['error handling', 'exception', 'panic', 'propagat', 'raise ', 'throw ', 'error envelope', 'exit code', 'stack trace', 'recover'],
  paths: ['path', 'paths', 'filepath', 'directory', 'symlink', 'traversal', 'canonicalize', 'normalize', 'absolute'],
  money: ['money', 'currency', 'decimal', 'float', 'overflow', 'rounding', 'precision'],
  typing: ['typing', 'type annotation', 'generic', 'union', 'null', 'nullable', 'type system', 'type check', 'type checke'],
  process: ['subprocess', 'child process', 'exec', 'spawn', 'shell', 'environment variable', 'env=', 'argv', 'stdin', 'stdout'],
  testing: ['test', 'mock', 'fixture', 'coverage', 'assertion', 'flaky', 'deterministic'],
  security: ['secret', 'credential', 'injection', 'sanitiz', 'escap', 'tls', 'certificate', 'verif', 'hash', 'compare_digest', 'constant time'],
  dependencies: ['dependency', 'dependencies', 'lock file', 'lockfile', 'pin', 'semver', 'breaking change', 'version floor', 'minimum version'],
  logging: ['log', 'logger', 'logging', 'metric', 'telemetry', 'trac', 'observab', 'correlation'],
  performance: ['performance', 'benchmark', 'latency', 'throughput', 'allocat', 'profil', 'hot loop', 'memory'],
  files: ['read_text', 'write_text', 'encoding', 'utf-8', 'newline', 'atomic', 'write'],
  state: ['state', 'mutable', 'global', 'cache', 'idempot', 'stateless'],
  api: ['api', 'contract', 'schema', 'validat', 'versioning', 'deprecat', 'public surface'],
  cli: ['argument', 'flag', 'exit code', 'stdout', 'stderr', 'json output', 'argparse', 'parseargs'],
  collections: ['list', 'dict', 'map', 'set', 'slice', 'array', 'iterator', 'collection'],
  iteration: ['loop', 'iterat', 'generator', 'lazy', 'comprehension'],
}

/** Split a craft file into its numbered sections. */
function sections(text) {
  const out = []
  const re = /^##\s+(\d+)\.\s+(.*)$/gm
  const marks = []
  let match
  while ((match = re.exec(text)) !== null) {
    marks.push({ number: Number(match[1]), title: match[2].trim(), start: match.index, bodyStart: match.index + match[0].length })
  }
  for (const [index, mark] of marks.entries()) {
    const end = index + 1 < marks.length ? marks[index + 1].start : text.length
    out.push({ number: mark.number, title: mark.title, body: text.slice(mark.bodyStart, end) })
  }
  return out
}

const rows = []
for (const language of LANGUAGES) {
  const file = fileURLToPath(new URL(`skills/swarm-engineering/languages/${language}.md`, ROOT))
  const text = readFileSync(file, 'utf8')
  const parsed = sections(text)
  for (const [topic, keywords] of Object.entries(TOPICS)) {
    const hits = []
    for (const section of parsed) {
      const body = section.body.toLowerCase()
      const found = keywords.filter((keyword) => body.includes(keyword))
      if (found.length > 0) hits.push({ n: section.number, title: section.title, keywords: found })
    }
    rows.push({ language, topic, hits })
  }
}

for (const row of rows) {
  const list = row.hits.map((hit) => `${hit.n}:${hit.title.slice(0, 34)} [${hit.keywords.join(',')}]`).join(' | ')
  console.log(`${row.language.padEnd(11)} ${row.topic.padEnd(14)} ${row.hits.length === 0 ? 'NONE' : list}`)
}

console.log('')
console.log('--- section sizes (bytes) ---')
for (const language of LANGUAGES) {
  const file = fileURLToPath(new URL(`skills/swarm-engineering/languages/${language}.md`, ROOT))
  const parsed = sections(readFileSync(file, 'utf8'))
  const total = parsed.reduce((sum, section) => sum + section.body.length, 0)
  console.log(`${language} total=${total}`)
  console.log(parsed.map((section) => `  ${String(section.number).padStart(2)} ${String(section.body.length).padStart(5)}  ${section.title}`).join('\n'))
}
