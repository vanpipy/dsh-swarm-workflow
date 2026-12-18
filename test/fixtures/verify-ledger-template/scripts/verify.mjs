import { closeSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve, sep } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const skill = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const root = resolve(skill, '..', '..', '..')
const app = join(root, 'app.mjs')
const run = (args, env = {}) => {
  // Direct descriptors keep this working inside the DSH sandbox; piped stdio can fail with EPERM.
  const capture = mkdtempSync(join(tmpdir(), 'ledger-capture-'))
  const outDescriptor = openSync(join(capture, 'stdout.txt'), 'w')
  const errorDescriptor = openSync(join(capture, 'stderr.txt'), 'w')
  let result
  try {
    result = spawnSync(process.execPath, args, {
      cwd: root, env: { ...process.env, ...env }, stdio: ['ignore', outDescriptor, errorDescriptor], timeout: 15_000,
    })
  } finally {
    closeSync(outDescriptor)
    closeSync(errorDescriptor)
  }
  const observation = {
    command: `node ${args.join(' ')}`, status: result.status,
    stdout: readFileSync(join(capture, 'stdout.txt'), 'utf8'), stderr: readFileSync(join(capture, 'stderr.txt'), 'utf8'),
    error: result.error?.message ?? null,
  }
  rmSync(capture, { recursive: true, force: true })
  return observation
}

if (process.argv.includes('--doctor')) {
  const help = run(['app.mjs', '--help'])
  const checks = {
    appExists: existsSync(app),
    helpExitedZero: help.status === 0,
    helpNamesCommands: ['add', 'list', 'LEDGER_DATA'].every((word) => help.stdout.includes(word)),
  }
  const result = { doctor: 'verify-ledger', passed: Object.values(checks).every(Boolean), checks, help }
  console.log(JSON.stringify(result, null, 2))
  process.exit(result.passed ? 0 : 1)
}

const position = process.argv.indexOf('--out')
const requested = position >= 0 ? process.argv[position + 1] : undefined
if (!requested) {
  console.error('usage: node .agents/skills/verify-ledger/scripts/verify.mjs --out .agents/verification/ledger/<run-id>')
  process.exit(2)
}
const evidence = resolve(root, requested)
const allowed = resolve(root, '.agents', 'verification', 'ledger')
if (evidence !== allowed && !evidence.startsWith(allowed + sep)) {
  console.error(`evidence directory must be beneath ${allowed}`)
  process.exit(2)
}

const scratch = mkdtempSync(join(tmpdir(), 'ledger-verify-'))
const dataFile = join(scratch, 'ledger.json')
mkdirSync(evidence, { recursive: true })
const environment = { LEDGER_DATA: dataFile }
const transcript = []
const checks = { addExitZero: false, addReported: false, listExitZero: false, listShowsItem: false, itemPersisted: false }
let failure = null
try {
  const add = run(['app.mjs', 'add', 'Ship the report'], environment)
  transcript.push({ name: 'add', ...add })
  checks.addExitZero = add.status === 0
  checks.addReported = add.stdout.trim() === 'added: Ship the report'
  const list = run(['app.mjs', 'list'], environment)
  transcript.push({ name: 'list', ...list })
  checks.listExitZero = list.status === 0
  checks.listShowsItem = list.stdout.trim() === '1. [ ] Ship the report'
  if (!existsSync(dataFile)) throw new Error('the CLI did not persist its data file')
  const stored = JSON.parse(readFileSync(dataFile, 'utf8'))
  copyFileSync(dataFile, join(evidence, 'ledger.json'))
  checks.itemPersisted = stored.length === 1 && stored[0].title === 'Ship the report' && stored[0].done === false
  if (!Object.values(checks).every(Boolean)) throw new Error('a real CLI observation did not match the required outcome')
} catch (error) {
  failure = error instanceof Error ? error.message : String(error)
} finally {
  if (existsSync(scratch)) rmSync(scratch, { recursive: true, force: true })
  writeFileSync(join(evidence, 'transcript.json'), JSON.stringify(transcript, null, 2))
  const summary = {
    verify: 'ledger', run: evidence.slice(allowed.length + 1) || '.', passed: failure === null && !existsSync(scratch),
    checks, scratchRemoved: !existsSync(scratch), scratch, failure,
    evidence: ['transcript.json', 'ledger.json', 'summary.json'],
  }
  writeFileSync(join(evidence, 'summary.json'), JSON.stringify(summary, null, 2))
  console.log(JSON.stringify(summary))
}
if (failure !== null || existsSync(scratch)) process.exit(1)
