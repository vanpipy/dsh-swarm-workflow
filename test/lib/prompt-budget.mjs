/**
 * One prompt-budget and duplication checker, with a written oracle.
 *
 * There is one checker in the repository for this question, so no lane writes
 * another script for it. Its oracle is the recorded budget in
 * `test/fixtures/prompt-budget.json`.
 *
 * WHAT IS MEASURED
 *
 *   - the corpus: 21 files - `prompt-overlay.md`, `swarm-prompt.md`,
 *     `worker-prompt.md`, `craft/craft-notice.md`, `skills/roles/*.md` (4),
 *     `skills/swarm-engineering/*.md` (4),
 *     `skills/swarm-engineering/languages/*.md` (5), `skills/workflow/*.md` (4);
 *   - the seven shipped prompt files: the three prompt documents and the four
 *     role skills;
 *   - the bytes: LF-normalised UTF-8 bytes. `core.autocrlf` is true, so the
 *     line endings are normalised before the bytes are counted, and the
 *     recorded values are the repository form;
 *   - a paragraph: a blank-line-separated block whose whitespace is collapsed,
 *     kept when the collapsed block is at least 100 characters;
 *   - a sentence: YAML front matter and markdown heading lines are metadata,
 *     never part of the sentence that follows them; the remaining text is split on
 *     `/(?<=[.!?])\s+/` - a look-behind with NO capturing group, because a
 *     capturing group changes `String.split`'s output - whose whitespace is
 *     collapsed, kept when the collapsed sentence is at least 60 characters;
 *   - a duplicate: the same normalised block in two different files;
 *   - the byte cost of a duplicated block: the bytes of the block's
 *     occurrences. The budget records BOTH accountings, because the budget of
 *     record uses both: the corpus-wide figures count every occurrence of a
 *     duplicated block, and the seven shipped prompt files' figure counts the
 *     occurrences after the first. The bytes of a block are the bytes of its
 *     normalised (whitespace-collapsed) form, which is the form the duplicate
 *     is defined on.
 *
 * The corpus root comes from an environment seam, so a fault injection can
 * point the checker at a corpus with one file grown or one sentence copied:
 *
 *   DSH_PROMPT_CORPUS_ROOT=<a corpus root> node test/prompt-budget.test.mjs
 */

import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

/** The corpus: the patterns that name the files the corpus holds. */
export const CORPUS_PATTERNS = [
  'prompt-overlay.md',
  'swarm-prompt.md',
  'worker-prompt.md',
  'craft/craft-notice.md',
  'skills/roles/*.md',
  'skills/swarm-engineering/*.md',
  'skills/swarm-engineering/languages/*.md',
  'skills/workflow/*.md',
]

/** The seven shipped prompt files: the three prompt documents and the four role skills. */
export const SHIPPED_PROMPT_FILES = [
  'prompt-overlay.md',
  'swarm-prompt.md',
  'worker-prompt.md',
  'skills/roles/coordinator.md',
  'skills/roles/developer.md',
  'skills/roles/reviewer.md',
  'skills/roles/tester.md',
]

/** A paragraph is a blank-line-separated block. */
export const PARAGRAPH_SPLIT = /\n[ \t]*\n/

/**
 * A sentence ends at a full stop, a question mark or an exclamation mark
 * followed by whitespace. The split carries NO capturing group: a capturing
 * group puts the separator back into `String.split`'s output.
 */
export const SENTENCE_SPLIT = /(?<=[.!?])\s+/

/** A paragraph is kept when its normalised form is at least this long. */
export const PARAGRAPH_MIN_LENGTH = 100

/** A sentence is kept when its normalised form is at least this long. */
export const SENTENCE_MIN_LENGTH = 60

/**
 * The root the corpus is read from.
 *
 * @returns {string} the corpus root
 */
export function corpusRoot() {
  const seam = process.env.DSH_PROMPT_CORPUS_ROOT
  if (seam !== undefined && seam.trim().length > 0) return seam.trim()
  return join(dirname(dirname(dirname(fileURLToPath(import.meta.url)))))
}

/**
 * The corpus files, by their path relative to the corpus root.
 *
 * @param {string} root - the corpus root.
 * @returns {string[]} the relative paths, sorted.
 */
export function corpusFiles(root) {
  const files = new Set()
  for (const pattern of CORPUS_PATTERNS) {
    if (!pattern.includes('*')) {
      files.add(pattern)
      continue
    }
    const directory = pattern.slice(0, pattern.lastIndexOf('/'))
    const prefix = pattern.slice(pattern.lastIndexOf('/') + 1, pattern.indexOf('*'))
    for (const name of readdirSync(join(root, directory)).sort()) {
      if (name.startsWith(prefix) && name.endsWith('.md')) files.add(`${directory}/${name}`)
    }
  }
  return [...files].sort()
}

/**
 * The whitespace-collapsed form of a block.
 *
 * @param {string} text - the block.
 * @returns {string} the normalised block.
 */
export function normalize(text) {
  return text.replace(/\s+/g, ' ').trim()
}

/**
 * The paragraphs of one file.
 *
 * @param {string} text - the file's text.
 * @returns {string[]} the normalised paragraphs.
 */
export function paragraphs(text) {
  return text
    .split(PARAGRAPH_SPLIT)
    .map((block) => normalize(block))
    .filter((block) => block.length >= PARAGRAPH_MIN_LENGTH)
}

/**
 * The sentences of one file.
 *
 * @param {string} text - the file's text.
 * @returns {string[]} the normalised sentences.
 */
export function sentences(text) {
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  let first = 0
  if (lines[0] === '---') {
    const close = lines.indexOf('---', 1)
    if (close !== -1) first = close + 1
  }
  const body = []
  for (const line of lines.slice(first)) {
    // Front matter and a heading label the text below them; neither is the
    // start of that text. Dropping those lines makes them boundaries, so a
    // sentence written directly under a heading is still measured whole.
    if (/^ {0,3}#{1,6}(?:[ \t]|$)/.test(line)) continue
    body.push(line)
  }
  return body
    .join('\n')
    .split(SENTENCE_SPLIT)
    .map((sentence) => normalize(sentence))
    .filter((sentence) => sentence.length >= SENTENCE_MIN_LENGTH)
}

/**
 * The key a normalised block is recorded under.
 *
 * @param {string} block - the normalised block.
 * @returns {string} the key.
 */
export function blockKey(block) {
  let hash = 0x811c9dc5
  for (let index = 0; index < block.length; index += 1) {
    hash ^= block.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash.toString(16).padStart(8, '0')
}

/**
 * The duplicated blocks of a set of files.
 *
 * @param {string[]} files - the relative paths.
 * @param {string} root - the corpus root.
 * @param {'paragraph' | 'sentence'} kind - the kind of block.
 * @returns {Array<object>} the duplicated blocks, each with its occurrences.
 */
export function duplicates(files, root, kind) {
  const groups = new Map()
  for (const file of files) {
    const text = readFileSync(join(root, file), 'utf8').replace(/\r\n/g, '\n')
    const blocks = kind === 'paragraph' ? paragraphs(text) : sentences(text)
    for (const block of blocks) {
      if (!groups.has(block)) groups.set(block, [])
      groups.get(block).push({ file, bytes: Buffer.byteLength(block, 'utf8') })
    }
  }
  const duplicated = []
  for (const [block, occurrences] of groups) {
    if (new Set(occurrences.map((occurrence) => occurrence.file)).size < 2) continue
    const bytes = occurrences.map((occurrence) => occurrence.bytes)
    duplicated.push({
      kind,
      key: blockKey(block),
      label: block.slice(0, 80),
      files: [...new Set(occurrences.map((occurrence) => occurrence.file))],
      occurrences: occurrences.length,
      bytesAllOccurrences: bytes.reduce((sum, value) => sum + value, 0),
      bytesAfterFirst: bytes.slice(1).reduce((sum, value) => sum + value, 0),
    })
  }
  return duplicated.sort((left, right) => left.key.localeCompare(right.key))
}

/**
 * The measurement of a corpus.
 *
 * @param {string} root - the corpus root.
 * @returns {object} the measurement.
 */
export function measure(root) {
  const files = corpusFiles(root)
  const shipped = SHIPPED_PROMPT_FILES.filter((file) => files.includes(file))
  const perFile = {}
  let totalBytes = 0
  for (const file of files) {
    const text = readFileSync(join(root, file), 'utf8').replace(/\r\n/g, '\n')
    const bytes = Buffer.byteLength(text, 'utf8')
    perFile[file] = bytes
    totalBytes += bytes
  }
  let shippedBytes = 0
  const shippedPerFile = {}
  for (const file of shipped) {
    shippedBytes += perFile[file]
    shippedPerFile[file] = perFile[file]
  }
  return {
    root,
    files,
    perFile,
    totalBytes,
    shipped,
    shippedPerFile,
    shippedBytes,
    paragraphs: duplicates(files, root, 'paragraph'),
    sentences: duplicates(files, root, 'sentence'),
    shippedParagraphs: duplicates(shipped, root, 'paragraph'),
    shippedSentences: duplicates(shipped, root, 'sentence'),
  }
}

/**
 * What the measurement costs against the recorded budget.
 *
 * @param {object} measurement - the measurement.
 * @param {object} budget - the recorded budget.
 * @returns {string[]} the failures; empty when the corpus is inside the budget.
 */
export function budgetFailures(measurement, budget) {
  const failures = []
  const corpus = budget.corpus
  const shipped = budget.shippedPromptFiles

  if (measurement.files.length !== corpus.files) {
    failures.push(`the corpus holds ${measurement.files.length} files, the budget records ${corpus.files}`)
  }
  for (const [file, ceiling] of Object.entries(corpus.perFileBytes)) {
    const bytes = measurement.perFile[file]
    if (bytes === undefined) {
      failures.push(`${file} is not in the corpus any more`)
      continue
    }
    if (bytes > ceiling) failures.push(`${file} grew to ${bytes} bytes, the budget allows ${ceiling}`)
    if (bytes !== ceiling) failures.push(`${file} measures ${bytes} bytes, the budget records ${ceiling}`)
  }
  for (const file of measurement.files) {
    if (!Object.hasOwn(corpus.perFileBytes, file)) failures.push(`${file} is not recorded in the budget`)
  }
  if (measurement.totalBytes > corpus.totalBytes) {
    failures.push(`the corpus grew to ${measurement.totalBytes} bytes, the budget allows ${corpus.totalBytes}`)
  }
  if (measurement.totalBytes !== corpus.totalBytes) {
    failures.push(`the corpus measures ${measurement.totalBytes} bytes, the budget records ${corpus.totalBytes}`)
  }

  if (measurement.shipped.length !== shipped.files) {
    failures.push(`the shipped prompt files hold ${measurement.shipped.length} files, the budget records ${shipped.files}`)
  }
  for (const [file, ceiling] of Object.entries(shipped.perFileBytes)) {
    const bytes = measurement.shippedPerFile[file]
    if (bytes === undefined) {
      failures.push(`${file} is not in the shipped prompt files any more`)
      continue
    }
    if (bytes > ceiling) failures.push(`${file} grew to ${bytes} bytes, the budget allows ${ceiling}`)
    if (bytes !== ceiling) failures.push(`${file} measures ${bytes} bytes, the budget records ${ceiling}`)
  }
  for (const file of measurement.shipped) {
    if (!Object.hasOwn(shipped.perFileBytes, file)) failures.push(`${file} is not recorded in the shipped prompt budget`)
  }
  if (measurement.shippedBytes > shipped.totalBytes) {
    failures.push(`the shipped prompt files grew to ${measurement.shippedBytes} bytes, the budget allows ${shipped.totalBytes}`)
  }
  if (measurement.shippedBytes !== shipped.totalBytes) {
    failures.push(`the shipped prompt files measure ${measurement.shippedBytes} bytes, the budget records ${shipped.totalBytes}`)
  }

  const duplicateBudgets = [
    ['corpus duplicated paragraphs', measurement.paragraphs, corpus.duplicatedParagraphs],
    ['corpus duplicated sentences', measurement.sentences, corpus.duplicatedSentences],
    ['shipped duplicated paragraphs', measurement.shippedParagraphs, shipped.duplicatedParagraphs],
    ['shipped duplicated sentences', measurement.shippedSentences, shipped.duplicatedSentences],
  ]
  for (const [name, measured, recorded] of duplicateBudgets) {
    if (measured.length > recorded.groups) {
      failures.push(`${name} grew to ${measured.length} groups, the budget allows ${recorded.groups}`)
    }
    const all = measured.reduce((sum, group) => sum + group.bytesAllOccurrences, 0)
    if (all > recorded.bytesAllOccurrences) {
      failures.push(`${name} cost ${all} bytes over every occurrence, the budget allows ${recorded.bytesAllOccurrences}`)
    }
    const afterFirst = measured.reduce((sum, group) => sum + group.bytesAfterFirst, 0)
    if (afterFirst > recorded.bytesAfterFirst) {
      failures.push(`${name} cost ${afterFirst} bytes over the occurrences after the first, the budget allows ${recorded.bytesAfterFirst}`)
    }
    // The recorded figures are measurements to keep equal, not only ceilings
    // to stay under: a row that the corpus has outgrown in either direction is
    // a stale record.
    if (measured.length !== recorded.groups) {
      failures.push(`${name} measures ${measured.length} groups, the budget records ${recorded.groups}`)
    }
    if (all !== recorded.bytesAllOccurrences) {
      failures.push(`${name} measures ${all} bytes over every occurrence, the budget records ${recorded.bytesAllOccurrences}`)
    }
    if (afterFirst !== recorded.bytesAfterFirst) {
      failures.push(`${name} measures ${afterFirst} bytes over the occurrences after the first, the budget records ${recorded.bytesAfterFirst}`)
    }
  }

  const recordedGroups = new Set(budget.duplicateGroups.map((group) => `${group.kind}|${group.key}`))
  for (const group of [...measurement.paragraphs, ...measurement.sentences]) {
    if (!recordedGroups.has(`${group.kind}|${group.key}`)) {
      failures.push(`${group.kind} "${group.label}" is duplicated in ${group.files.join(', ')} and the budget does not record it`)
    }
  }
  const measuredByKey = new Map([...measurement.paragraphs, ...measurement.sentences].map((group) => [`${group.kind}|${group.key}`, group]))
  for (const group of budget.duplicateGroups) {
    const measuredGroup = measuredByKey.get(`${group.kind}|${group.key}`)
    if (measuredGroup === undefined) {
      failures.push(`the budget records a ${group.kind} duplicate ("${group.label}") the corpus does not hold any more: update the budget`)
      continue
    }
    // A recorded group is a measurement, not a ceiling: the counts and bytes
    // of the same duplicate must equal what the corpus holds today.
    if (measuredGroup.occurrences !== group.occurrences
      || measuredGroup.bytesAllOccurrences !== group.bytesAllOccurrences
      || measuredGroup.bytesAfterFirst !== group.bytesAfterFirst
      || measuredGroup.files.join(', ') !== group.files.join(', ')) {
      failures.push(`the recorded ${group.kind} duplicate ("${group.label}") is stale: the budget records ${group.occurrences} occurrences / ${group.bytesAllOccurrences} bytes in ${group.files.join(', ')}, the corpus measures ${measuredGroup.occurrences} occurrences / ${measuredGroup.bytesAllOccurrences} bytes in ${measuredGroup.files.join(', ')}`)
    }
  }

  return failures
}
