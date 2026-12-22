// The prompt budget and duplication checker, held to its recorded budget.
//
// The checker is `test/lib/prompt-budget.mjs`; there is one checker in the
// repository for this question, so no lane writes another script for it. Its
// oracle is the recorded budget in `test/fixtures/prompt-budget.json`: the
// bytes the plugin's prompt corpus may hold, and the duplicates it may carry.
//
// The suite measures the corpus the repository ships and holds it to that
// budget: a file that grows, a corpus that grows, or a duplicate that grows
// fails. The suite also proves the check can fail: each fault is injected into
// a COPY of the corpus, outside the repository, and the checker has to refuse
// the copy. The repository's own corpus is never touched by an injection. The
// recorded duplicate groups are measurements to keep equal, not just ceilings:
// a stale occurrence or byte count is refused, and so is a recorded count
// larger than the measurement.
//
// The existing prompt-dedup suite keeps its own rule: the three prompt
// documents hold no duplicated paragraph. This suite adds to that rule, it
// does not replace it.
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  blockKey,
  budgetFailures,
  corpusRoot,
  measure,
  sentences,
} from './lib/prompt-budget.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')

const checks = []
let failures = 0

/**
 * Record one check.
 *
 * @param {string} name - what the check is about.
 * @param {boolean} ok - whether the check holds.
 * @param {string} [detail] - what the check saw.
 * @returns {void}
 */
function check(name, ok, detail = '') {
  checks.push({ name, ok, detail })
  if (!ok) failures += 1
}

/**
 * Copy the corpus into a directory outside the repository.
 *
 * @param {string} sourceRoot - the corpus root to copy.
 * @param {string} targetRoot - the directory to copy into.
 * @param {string[]} files - the corpus files, relative to the corpus root.
 * @returns {void}
 */
function copyCorpus(sourceRoot, targetRoot, files) {
  for (const file of files) {
    const target = join(targetRoot, file)
    mkdirSync(dirname(target), { recursive: true })
    copyFileSync(join(sourceRoot, file), target)
  }
}

/**
 * A directory outside the repository, for an injection.
 *
 * @returns {string} the directory.
 */
function scratchDirectory() {
  return mkdtempSync(join(tmpdir(), 'prompt-budget-'))
}

const budget = JSON.parse(readFileSync(join(root, 'test', 'fixtures', 'prompt-budget.json'), 'utf8'))
const shippedRoot = corpusRoot()
const shipped = measure(shippedRoot)

const shippedFailures = budgetFailures(shipped, budget)
check('the corpus the repository ships is inside the recorded budget',
  shippedFailures.length === 0,
  shippedFailures.join(' ; '))
check('the corpus the checker measures is the corpus the budget records',
  shipped.files.length === budget.corpus.files && shipped.totalBytes === budget.corpus.totalBytes,
  `${shipped.files.length} files, ${shipped.totalBytes} bytes`)

const scratch = scratchDirectory()
try {
  // The seam: the checker reads its corpus root from the environment, so an
  // injection can point it at another corpus.
  const seamRoot = join(scratch, 'seam')
  mkdirSync(seamRoot, { recursive: true })
  copyCorpus(shippedRoot, seamRoot, shipped.files)
  const previousRoot = process.env.DSH_PROMPT_CORPUS_ROOT
  process.env.DSH_PROMPT_CORPUS_ROOT = seamRoot
  const seamRead = corpusRoot()
  check('the corpus root seam points the checker at another corpus',
    seamRead === seamRoot && measure(corpusRoot()).totalBytes === shipped.totalBytes,
    seamRead)

  // Fault A: one file of the corpus grows.
  const grownRoot = join(scratch, 'grown')
  mkdirSync(grownRoot, { recursive: true })
  copyCorpus(shippedRoot, grownRoot, shipped.files)
  const grownFile = 'worker-prompt.md'
  const grownText = readFileSync(join(grownRoot, grownFile), 'utf8')
  writeFileSync(join(grownRoot, grownFile), `${grownText}\nA line that grows the corpus.\n`, 'utf8')
  const grownFailures = budgetFailures(measure(grownRoot), budget)
  check('a file that grows is refused',
    grownFailures.some((failure) => failure.includes(`${grownFile} grew to`)),
    grownFailures.join(' ; '))

  // Fault B: the corpus grows, because it holds a file more.
  const addedRoot = join(scratch, 'added')
  mkdirSync(addedRoot, { recursive: true })
  copyCorpus(shippedRoot, addedRoot, shipped.files)
  writeFileSync(join(addedRoot, 'skills', 'roles', 'extra.md'), 'A file the corpus did not hold.\n', 'utf8')
  const addedFailures = budgetFailures(measure(addedRoot), budget)
  check('a corpus that grows is refused',
    addedFailures.some((failure) => failure.includes('the corpus holds'))
    && addedFailures.some((failure) => failure.includes('the corpus grew to')),
    addedFailures.join(' ; '))

  // Fault C: a sentence of one file is copied into another file.
  const copiedRoot = join(scratch, 'copied')
  mkdirSync(copiedRoot, { recursive: true })
  copyCorpus(shippedRoot, copiedRoot, shipped.files)
  const duplicated = new Set(shipped.sentences.map((group) => group.key))
  const source = 'worker-prompt.md'
  const target = 'prompt-overlay.md'
  const candidate = sentences(readFileSync(join(copiedRoot, source), 'utf8'))
    .find((sentence) => !duplicated.has(blockKey(sentence)))
  const targetText = readFileSync(join(copiedRoot, target), 'utf8')
  writeFileSync(join(copiedRoot, target), `${targetText}\n${candidate}\n`, 'utf8')
  const copiedFailures = budgetFailures(measure(copiedRoot), budget)
  check('a sentence copied into another file is refused',
    copiedFailures.some((failure) => failure.includes('the budget does not record it')),
    copiedFailures.join(' ; '))

  // Fault D: the duplicated worker-handoff sentence is restored into the role
  // files, including its original position directly under the Reviewer's
  // heading. The heading is a boundary, so all three occurrences are counted
  // and the seven shipped files must hold no duplicated sentence.
  const restoredRoot = join(scratch, 'restored')
  mkdirSync(restoredRoot, { recursive: true })
  copyCorpus(shippedRoot, restoredRoot, shipped.files)
  const restoredSentence = "Before you plan, follow the worker handoff's skill discovery rule."
  for (const roleFile of ['skills/roles/developer.md', 'skills/roles/tester.md']) {
    const roleText = readFileSync(join(restoredRoot, roleFile), 'utf8')
    writeFileSync(join(restoredRoot, roleFile), `${roleText}\n${restoredSentence}\n`, 'utf8')
  }
  const reviewerPath = join(restoredRoot, 'skills', 'roles', 'reviewer.md')
  const reviewerText = readFileSync(reviewerPath, 'utf8')
  writeFileSync(reviewerPath, reviewerText.replace(/## Bound the review\r?\n\r?\n/, `## Bound the review\n\n${restoredSentence} `), 'utf8')
  const restored = measure(restoredRoot)
  const restoredFailures = budgetFailures(restored, budget)
  check('a duplicated sentence restored into the seven shipped files is refused',
    restored.shippedSentences.length === 1
    && restored.shippedSentences[0].occurrences === 3
    && restored.shippedSentences[0].files.length === 3
    && restored.shippedSentences[0].bytesAllOccurrences === 3 * Buffer.byteLength(restoredSentence, 'utf8')
    && restoredFailures.some((failure) => failure.includes('shipped duplicated sentences grew to')),
    `groups ${restored.shippedSentences.length}, occurrences ${restored.shippedSentences[0]?.occurrences ?? 0}; ${restoredFailures.join(' ; ')}`)

  // The oracle itself: a heading line labels the sentence below it and is
  // never glued to that sentence, so a duplicate written under a heading is
  // still the same sentence as one written under prose.
  const underHeading = sentences(`## Bound the review\n\n${restoredSentence} Read the brief.\n`)
  const underProse = sentences(`Read the brief. ${restoredSentence}\n`)
  check('a sentence written directly under a heading is measured without the heading',
    underHeading.includes(restoredSentence)
    && underHeading.every((sentence) => !sentence.includes('##'))
    && underProse.includes(restoredSentence),
    `under heading: ${JSON.stringify(underHeading)}`)

  // Fault E: a recorded duplicate group goes stale in its occurrence count.
  const staleCount = structuredClone(budget)
  const counted = staleCount.duplicateGroups.find((group) => group.kind === 'sentence')
  counted.occurrences += 1
  const staleCountFailures = budgetFailures(shipped, staleCount)
  check('a recorded duplicate group with a stale occurrence count is refused',
    staleCountFailures.some((failure) => failure.includes('is stale')
      && failure.includes('the budget records')
      && failure.includes(counted.label)),
    staleCountFailures.join(' ; '))

  // Fault F: a recorded duplicate group goes stale in its byte count.
  const staleBytes = structuredClone(budget)
  const measuredGroup = staleBytes.duplicateGroups.find((group) => group.kind === 'paragraph')
  measuredGroup.bytesAllOccurrences += 1
  const staleBytesFailures = budgetFailures(shipped, staleBytes)
  check('a recorded duplicate group with a stale byte count is refused',
    staleBytesFailures.some((failure) => failure.includes('is stale')
      && failure.includes('the budget records')
      && failure.includes(measuredGroup.label)),
    staleBytesFailures.join(' ; '))

  // Fault G: a recorded per-file byte count is larger than the tree measures,
  // so a one-sided ceiling would accept it.
  const looseCeiling = structuredClone(budget)
  looseCeiling.corpus.perFileBytes['swarm-prompt.md'] += 1
  const looseFailures = budgetFailures(shipped, looseCeiling)
  // Only the corpus-side record is loosened here: the shipped record still
  // equals the measurement, so only the corpus-side equality can catch this.
  const baseBytes = budget.corpus.perFileBytes['swarm-prompt.md']
  const corpusMessage = `swarm-prompt.md measures ${baseBytes} bytes, the budget records ${baseBytes + 1}`
  check('a recorded byte count that is larger than the measurement is refused',
    looseFailures.some((failure) => failure.includes(corpusMessage)),
    looseFailures.join(' ; '))
} finally {
  rmSync(scratch, { recursive: true, force: true })
}

const measuredGroups = new Set([...shipped.paragraphs, ...shipped.sentences].map((group) => `${group.kind}|${group.key}`))
const recordedGroups = new Set(budget.duplicateGroups.map((group) => `${group.kind}|${group.key}`))
const unrecorded = [...measuredGroups].filter((key) => !recordedGroups.has(key))
check('every duplicate the corpus holds is recorded in the budget',
  unrecorded.length === 0,
  unrecorded.join(' ; '))
check('the seven shipped prompt files hold no duplicated sentence',
  shipped.shippedSentences.length === 0
  && budget.shippedPromptFiles.duplicatedSentences.groups === 0
  && budget.shippedPromptFiles.duplicatedSentences.bytesAllOccurrences === 0,
  `${shipped.shippedSentences.length} measured, ${budget.shippedPromptFiles.duplicatedSentences.groups} recorded`)

console.log(`SUITE CHECKS: ${checks.length}`)
console.log(failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`)
for (const entry of checks.filter((entry) => !entry.ok)) {
  console.log(`FAILED: ${entry.name}${entry.detail === '' ? '' : ` (${entry.detail})`}`)
}
process.exit(failures === 0 ? 0 : 1)
