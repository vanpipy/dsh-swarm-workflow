// The performance comparison instrument: the build the host was running (BEFORE)
// against the build now installed in the profile (AFTER), over the same trees,
// alternating so that a slow moment on the machine hits both sides equally.
//
//   DSH_PERF_BEFORE  the BEFORE build's root (a tree extracted with `git archive`)
//   DSH_PERF_AFTER   the AFTER build's root (the installed copy in the profile)
//   DSH_PERF_LAB     the tree to measure (the swarm-lab fixture)
//
// Usage: node .agents/tools/perf-compare.mjs
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

const TEMP = process.env.TEMP || 'C:\\Users\\leroy\\AppData\\Local\\Temp'
const LAB = process.env.DSH_PERF_LAB || 'D:\\project\\swarm-lab'
const JAVAGO = LAB + '\\.agents\\probes\\javago'

const BUILDS = [
  { label: 'BEFORE', root: process.env.DSH_PERF_BEFORE || TEMP + '\\dsh-perf-before' },
  {
    label: 'AFTER',
    root:
      process.env.DSH_PERF_AFTER ||
      'C:\\Users\\leroy\\.dsh\\profiles\\desktop\\node_modules\\dsh-swarm-workflow',
  },
]

const median = (numbers) => {
  const sorted = [...numbers].sort((a, b) => a - b)
  const mid = sorted.length >> 1
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}
const ms = (start) => Number(process.hrtime.bigint() - start) / 1e6

// ---- the CLI: the style tool over a tree, the whole process measured ----
function runStyle(root, target) {
  const started = process.hrtime.bigint()
  const result = spawnSync(
    process.execPath,
    [root + '\\tools\\code-style\\check.mjs', target, '--json'],
    { stdio: ['ignore', 'ignore', 'pipe'], encoding: 'utf8' },
  )
  return { wall: ms(started), status: result.status }
}

async function measureCli(label, target, repetitions) {
  const samples = new Map(BUILDS.map((b) => [b.label, []]))
  for (let round = 0; round < repetitions; round += 1) {
    for (const build of BUILDS) {
      const { wall, status } = runStyle(build.root, target)
      // the tool exits 1 when the measurement found findings; anything else is a crash
      if (status !== 0 && status !== 1) {
        throw new Error(`${build.label} over ${target} exited ${status}`)
      }
      samples.get(build.label).push(wall)
    }
  }
  report(label, samples)
}

// ---- the provider: the seam's own answers, in process ----
function pos(file, line1, needle, occurrence = 1) {
  const lines = readFileSync(file, 'utf8').split(/\r?\n/)
  const line = lines[line1 - 1]
  if (line === undefined) throw new Error(`${file} has no line ${line1}`)
  let from = 0
  for (let seen = 0; seen < occurrence; seen += 1) {
    const column = line.indexOf(needle, from)
    if (column === -1) throw new Error(`'${needle}' is not on line ${line1} of ${file}`)
    from = column + 1
    if (seen === occurrence - 1) return { line: line1 - 1, character: column }
  }
  throw new Error('unreachable')
}

async function measureProvider(label, request, repetitions) {
  const samples = new Map()
  for (const build of BUILDS) {
    const mod = await import(pathToFileURL(build.root + '/tools/lsp/index.mjs').href)
    const provider = mod.createCompilerProvider()
    const times = []
    for (let round = 0; round < repetitions; round += 1) {
      const started = process.hrtime.bigint()
      await provider.query(request())
      times.push(ms(started))
    }
    samples.set(build.label, times)
  }
  report(label, samples)
}

function report(label, samples) {
  const before = samples.get('BEFORE')
  const after = samples.get('AFTER')
  const line = (name, list) => {
    const min = Math.min(...list)
    const mid = median(list)
    const max = Math.max(...list)
    return `  ${name.padEnd(6)} min ${min.toFixed(0).padStart(7)} ms   median ${mid.toFixed(0).padStart(7)} ms   max ${max.toFixed(0).padStart(7)} ms`
  }
  console.log(label)
  console.log(line('BEFORE', before))
  console.log(line('AFTER', after))
  const ratio = median(after) / median(before)
  console.log(
    `  -> the AFTER median is ${ratio.toFixed(2)}x the BEFORE median (${ratio < 1 ? 'faster' : 'slower'})`,
  )
}

// ---- the measurements ----
const pyUse = LAB + '\\tests\\test_public_api.py'
const pyDef = LAB + '\\src\\textmetrics\\core.py'
const JB = TEMP + '\\dsh-java-crosspkg\\src\\pkg\\b\\B.java'
const GA = TEMP + '\\dsh-crosspkg\\pkg\\a\\a.go'

await measureCli(
  'the style tool over the whole swarm-lab tree (the whole process, JSON to /dev/null)',
  LAB,
  3,
)
await measureCli('the style tool over the javago fixture', JAVAGO, 3)
await measureProvider(
  'the provider: goToDefinition on the Python use site (src layout, through the re-export)',
  () => ({
    filePath: pyUse,
    operation: 'goToDefinition',
    position: pos(pyUse, 271, 'count_words'),
    workspaceRoot: LAB,
  }),
  5,
)
await measureProvider(
  'the provider: findReferences on the Python definition (the re-export chain and the test use sites)',
  () => ({
    filePath: pyDef,
    operation: 'findReferences',
    position: pos(pyDef, 47, 'count_words'),
    workspaceRoot: LAB,
  }),
  5,
)
await measureProvider(
  'the provider: goToDefinition across the Java packages (the tree root)',
  () => ({
    filePath: JB,
    operation: 'goToDefinition',
    position: pos(JB, 8, 'compute', 1),
    workspaceRoot: TEMP + '\\dsh-java-crosspkg',
  }),
  3,
)
await measureProvider(
  'the provider: findReferences on the Go declaration (the importing package included)',
  () => ({
    filePath: GA,
    operation: 'findReferences',
    position: pos(GA, 4, 'Counter'),
    workspaceRoot: TEMP + '\\dsh-crosspkg',
  }),
  3,
)
