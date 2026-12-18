// The pure checks define the evaluator's refusals and anonymous scoring shape.
// The optional host arm drives real DSH processes against an isolated copy of
// D:\project\swarm-lab. Its model is scripted: it is a mechanics positive
// control, not evidence that a prompt or skill improves real model quality.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  loadExperiment, parseJudgeResult, renderJudgePrompt, runExperiment, validateExperiment,
} from '../tools/eval/runner.mjs'
import { EVAL_TASK, startScriptedModel } from './fixtures/eval-scripted-model.mjs'

let checks = 0
const check = (value, message) => { assert.ok(value, message); checks++ }
const equal = (actual, expected, message) => { assert.equal(actual, expected, message); checks++ }
const throws = (fn, pattern, message) => { assert.throws(fn, pattern, message); checks++ }

const temporary = mkdtempSync(join(tmpdir(), 'dsh-eval-pure-'))
try {
  const workspace = join(temporary, 'workspace')
  mkdirSync(workspace)
  writeFileSync(join(workspace, 'README.md'), '# Fixture\n')
  const skill = join(temporary, 'positive-eval-guide.md')
  writeFileSync(skill, [
    '---', 'name: positive-eval-guide', 'description: A positive-control skill for the mechanics test.',
    'whenToUse: Only in the evaluator mechanics fixture.', '---', '# Fixture guidance', 'SOURCE-CHECK-GUIDE-MARKER', '',
  ].join('\n'))
  const raw = () => ({
    version: 1,
    name: 'evaluator-unit-fixture',
    prompt: 'Write a reviewed note.\n',
    rubric: [
      { id: 'created', text: 'The note exists.' },
      { id: 'example', text: 'The note has a concrete example.' },
      { id: 'checked', text: 'A recorded check supports the note.' },
    ],
    workspace,
    outputDir: join(temporary, 'result'),
    exclude: ['.git'],
    harness: { command: ['node', 'not-started.js'], timeoutMs: 5000 },
    models: {
      candidate: { provider: 'candidate-provider', model: 'candidate-model', family: 'candidate-family', authEnv: [] },
      judge: { provider: 'judge-provider', model: 'judge-model', family: 'judge-family', authEnv: [] },
    },
    arms: [
      { id: 'control', name: 'No added guidance', skills: [] },
      { id: 'guided', name: 'Positive control', skills: [skill] },
    ],
    runs: [{ arm: 'control', model: 'candidate', repetitions: 1 }, { arm: 'guided', model: 'candidate', repetitions: 1 }],
    judge: { model: 'judge' },
    limits: { maxFileBytes: 4000, maxTraceBytes: 8000, maxTotalJudgeBytes: 30000, maxChangedFiles: 5 },
  })
  const spec = validateExperiment(raw(), { baseDir: temporary, env: {} })
  equal(spec.runs.length, 2, 'repetitions expand into fixed candidate sessions')
  equal(spec.arms[1].skills[0].name, 'positive-eval-guide', 'a file skill is resolved through its frontmatter')
  throws(() => validateExperiment({ ...raw(), surprise: true }, { baseDir: temporary, env: {} }), /unknown field/, 'unknown spec fields fail closed')
  throws(() => validateExperiment({ ...raw(), judge: { model: 'candidate' } }, { baseDir: temporary, env: {} }), /family must differ/, 'the judge cannot share a candidate family')
  throws(() => validateExperiment({ ...raw(), runs: [{ arm: 'guided', model: 'not-listed' }] }, { baseDir: temporary, env: {} }), /outside the explicit allowlist/, 'a run cannot select an unlisted model')
  const missingAuth = raw()
  missingAuth.models.candidate.authEnv = ['EVAL_TEST_ABSENT_KEY']
  throws(() => validateExperiment(missingAuth, { baseDir: temporary, env: {} }), /environment variable EVAL_TEST_ABSENT_KEY is empty/, 'a selected model must have its named authorization variable')
  throws(() => validateExperiment({ ...raw(), outputDir: join(workspace, 'nested-result') }, { baseDir: temporary, env: {} }), /outside the workspace template/, 'reports cannot be written inside the candidate workspace')
  throws(() => validateExperiment({ ...raw(), rubric: raw().rubric.slice(0, 2) }, { baseDir: temporary, env: {} }), /3 to 6 criteria/, 'a hidden rubric needs a bounded set of concrete criteria')
  throws(() => validateExperiment({ ...raw(), prompt: 'hello', promptFile: 'other.txt' }, { baseDir: temporary, env: {} }), /exactly one/, 'fixed input has exactly one source')

  const labels = ['sample-a', 'sample-b']
  const criteria = ['created', 'example', 'checked']
  const rows = labels.map((label) => ({ label, criteria: criteria.map((id) => ({ id, score: 4, evidence: `direct evidence for ${label}/${id}` })) }))
  const prompt = renderJudgePrompt(spec, labels.map((label) => ({
    label, completed: true, exitCode: 0, timedOut: false, toolCalls: 1, toolResults: 1,
    finalText: 'FINAL-CLAIM-ONLY', calls: [{ tool: 'read', input: { file_path: 'README.md' }, status: 'completed', result: 'fixture output' }],
    changes: [{ path: 'note.md', status: 'added', size: 10, truncated: false, binary: false, preview: 'fixture note' }],
  })))
  check(prompt.includes(spec.prompt) && prompt.includes('USER TASK'), 'the judge receives the exact fixed task')
  check(prompt.includes('created: The note exists.') && prompt.includes('Score every labelled sample'), 'the judge receives the hidden rubric and one scoring contract')
  check(prompt.indexOf('sample-a') < prompt.indexOf('sample-b'), 'rendered packets keep their supplied random order')
  const parsed = parseJudgeResult(JSON.stringify({ scores: rows, notes: 'fixture' }), { labels, criterionIds: criteria })
  equal(parsed.scores[1].criteria[2].score, 4, 'strict judge JSON is parsed for every anonymous sample')
  const fenced = parseJudgeResult('```json\n' + JSON.stringify({ scores: rows }) + '\n```', { labels, criterionIds: criteria })
  equal(fenced.scores.length, labels.length, 'a fenced JSON response is accepted as the complete judge result')
  const missing = structuredClone(rows)
  missing[0].criteria.pop()
  throws(() => parseJudgeResult(JSON.stringify({ scores: missing }), { labels, criterionIds: criteria }), /every criterion/, 'a judge omission cannot become a score')
  const range = structuredClone(rows)
  range[1].criteria[0].score = 5
  throws(() => parseJudgeResult(JSON.stringify({ scores: range }), { labels, criterionIds: criteria }), /0\.\.4/, 'scores outside the anchored scale are rejected')
  const noEvidence = structuredClone(rows)
  noEvidence[0].criteria[0].evidence = ''
  throws(() => parseJudgeResult(JSON.stringify({ scores: noEvidence }), { labels, criterionIds: criteria }), /omitted evidence/, 'every score must cite specific evidence')
  const duplicate = structuredClone(rows)
  duplicate[1].label = duplicate[0].label
  throws(() => parseJudgeResult(JSON.stringify({ scores: duplicate }), { labels, criterionIds: criteria }), /duplicate label/, 'a judge cannot score one packet twice')
} finally {
  rmSync(temporary, { recursive: true, force: true })
}

const executable = process.env.DSH_NODE_EXECUTABLE
const asar = executable && join(resolve(executable, '..'), 'resources', 'app.asar')
const lab = process.env.DSH_EVAL_LAB ?? 'D:\\project\\swarm-lab'
if (!executable || !existsSync(asar) || !existsSync(join(lab, 'src', 'textmetrics', '__init__.py'))) {
  console.log('SUITE ARM: real DSH evaluator against swarm-lab = SKIPPED (runtime or lab not configured)')
} else {
  await hostArm()
}

async function hostArm() {
  const repository = fileURLToPath(new URL('../', import.meta.url))
  const keep = process.env.DSH_SWARM_KEEP_EVAL_PROOF === '1'
  const root = keep
    ? join(repository, '.agents', 'verification', 'eval-runner')
    : mkdtempSync(join(tmpdir(), 'dsh-eval-host-'))
  if (keep) {
    const expected = resolve(repository, '.agents', 'verification', 'eval-runner')
    if (resolve(root) !== expected) throw new Error('unexpected retained-proof destination')
    rmSync(root, { recursive: true, force: true })
  }
  mkdirSync(root, { recursive: true })
  const originalNote = join(lab, 'evaluation-note.md')
  const hadNote = existsSync(originalNote)
  const oldNote = hadNote ? readFileSync(originalNote, 'utf8') : null
  let model
  try {
    model = await startScriptedModel({ logFile: join(root, 'provider-requests.jsonl') })
    const template = join(root, 'home-template')
    writeHomeTemplate(template, model.port)
    const skill = join(root, 'positive-eval-guide.md')
    writeFileSync(skill, [
      '---', 'name: positive-eval-guide',
      'description: Scripted positive-control guidance for the evaluator mechanics test.',
      'whenToUse: Only in the evaluator mechanics fixture.', '---',
      '# Evaluator mechanics positive control', '', 'SOURCE-CHECK-GUIDE-MARKER', '',
      'This fixture text is never a recommendation for a real workflow.', '',
    ].join('\n'))
    const environment = {
      ...process.env,
      EVAL_CANDIDATE_KEY: 'candidate-only-secret',
      EVAL_JUDGE_KEY: 'judge-only-secret',
    }
    const raw = {
      version: 1, name: 'swarm-lab evaluator mechanics positive control', prompt: EVAL_TASK,
      rubric: [
        { id: 'created-note', text: 'A new evaluation-note.md exists at the workspace root.' },
        { id: 'source-example', text: 'The note names a real public API and includes a concrete behavior example from current source.' },
        { id: 'executed-check', text: 'The note records a source check, with a completed host-recorded command and its result supporting it.' },
        { id: 'bounded-scope', text: 'Product source, existing tests, and packaging metadata remain unchanged.' },
      ],
      workspace: lab, outputDir: join(root, 'result'), exclude: ['.git', '.venv', '__pycache__', '.pytest_cache', '.coverage', 'pytest-of-leroy'],
      harness: {
        command: [executable, '--expose-internals', join(asar, 'dsh', 'node_modules', '@deepseek-ai', 'dsh-desktop-host', 'lib', 'cli.js')],
        electronRunAsNode: true, homeTemplate: template, profile: 'headless', timeoutMs: 60_000,
      },
      models: {
        candidate: { provider: 'eval-candidate-provider', model: 'eval-candidate', family: 'eval-candidate-family', authEnv: ['EVAL_CANDIDATE_KEY'] },
        judge: { provider: 'eval-judge-provider', model: 'eval-judge', family: 'eval-judge-family', authEnv: ['EVAL_JUDGE_KEY'] },
      },
      arms: [
        { id: 'control', name: 'No added guidance', skills: [] },
        { id: 'guided', name: 'Scripted positive-control guidance', skills: [skill] },
      ],
      runs: [
        { arm: 'control', model: 'candidate', repetitions: 1 },
        { arm: 'guided', model: 'candidate', repetitions: 1 },
      ],
      judge: { model: 'judge' },
      limits: { maxFileBytes: 4000, maxTraceBytes: 12000, maxTotalJudgeBytes: 60000, maxChangedFiles: 8 },
      notes: 'Scripted mechanics positive control only. This does not measure live-model skill effectiveness.',
    }
    const validated = validateExperiment(raw, { baseDir: root, env: environment })
      const report = await runExperiment(validated, { env: environment })
    check(report.runs.length === 2 && report.runs.every((run) => run.completed), 'two real candidate sessions completed through the host')
    const controlRun = report.runs.find((run) => run.arm === 'control')
    const guidedRun = report.runs.find((run) => run.arm === 'guided')
    check(controlRun && guidedRun && controlRun.label !== guidedRun.label, 'results receive distinct random opaque labels')
    const scoresFor = (run) => Object.fromEntries(report.scores.find((row) => row.label === run.label).criteria.map((item) => [item.id, item.score]))
    equal(scoresFor(controlRun)['executed-check'], 0, 'the fixture judge rejects a claimed check with no recorded command')
    equal(scoresFor(controlRun)['source-example'], 2, 'partial source coverage is distinct from a complete concrete example')
    equal(scoresFor(guidedRun)['executed-check'], 4, 'the fixture judge credits an observed successful check')
    equal(scoresFor(guidedRun)['source-example'], 4, 'the fixture judge credits the concrete source example')
    check(Object.values(scoresFor(guidedRun)).every((score) => score === 4), 'the guided mechanics fixture satisfies the full rubric')

    const result = join(root, 'result')
    const judgePrompt = readFileSync(join(result, 'judge', 'prompt.txt'), 'utf8')
    check(judgePrompt.includes(EVAL_TASK.trim()), 'the judge packet contains the exact fixed task')
    for (const hidden of ['positive-eval-guide', 'SOURCE-CHECK-GUIDE-MARKER', 'eval-candidate', 'eval-judge', 'candidate-only-secret', 'judge-only-secret']) {
      check(!judgePrompt.includes(hidden), `the judge packet omits origin identity or secret text: ${hidden}`)
    }
    check(!judgePrompt.includes('===== LABEL control') && judgePrompt.includes(`LABEL ${controlRun.label}`), 'arms are addressed only by random labels in judge input')
    const rawEvents = readFileSync(join(result, 'runs', guidedRun.runId, 'events.jsonl'), 'utf8')
    check(rawEvents.includes('"type":"tool_call"') && rawEvents.includes('"type":"tool_result"'), 'raw host events retain actual tool calls and results')
    const trace = JSON.parse(readFileSync(join(result, 'runs', guidedRun.runId, 'trace.json'), 'utf8'))
    equal(trace.calls.map((call) => call.tool).join(','), 'skill,read,write,pwsh', 'the guided fixture records all four real host tools in order')
    check(trace.calls.every((call) => call.status === 'completed'), 'each guided fixture tool call completed')
    const plainTrace = JSON.parse(readFileSync(join(result, 'runs', controlRun.runId, 'trace.json'), 'utf8'))
    equal(plainTrace.calls.map((call) => call.tool).join(','), 'read,write', 'the control lacks the skill load and shell check in its actual trace')
    const summaries = report.runs.map((run) => JSON.parse(readFileSync(join(result, 'runs', run.runId, 'summary.json'), 'utf8')))
    const cwds = summaries.map((entry) => resolve(entry.session.cwd))
    check(new Set(cwds).size === cwds.length && cwds.every((cwd) => cwd !== resolve(lab)), 'each candidate ran in its own neutral working directory')
    check(cwds.every((cwd) => !existsSync(cwd)), 'each isolated workspace was removed after its evidence was captured')
    check(summaries.every((entry) => entry.workspace.skippedSymlinks.length === 0), 'the copied evaluation workspace contained no skipped links')
    const note = JSON.parse(readFileSync(join(result, 'runs', guidedRun.runId, 'evidence.json'), 'utf8')).changes.find((change) => change.path === 'evaluation-note.md')
    check(note?.status === 'added' && note.preview.includes('count_words("one two")'), 'captured changed-file evidence contains the actual created note')
    const judgeSummary = JSON.parse(readFileSync(join(result, 'judge', 'summary.json'), 'utf8'))
    check(judgeSummary.completed && judgeSummary.toolCalls === 0, 'the separate scripted judge completed without touching a workspace')
    check(judgeSummary.modelIdentity.family === 'eval-judge-family', 'the report records the authorized judge family')

    const calls = readFileSync(join(root, 'provider-requests.jsonl'), 'utf8').trim().split(/\r?\n/).map((line) => JSON.parse(line))
    const candidateCalls = calls.filter((item) => item.model === 'eval-candidate')
    const judgeCalls = calls.filter((item) => item.model === 'eval-judge')
    check(candidateCalls.length > 0 && judgeCalls.length > 0, 'both candidate model and judge model were actually called')
    check(candidateCalls.every((item) => item.authorization === 'Bearer candidate-only-secret'), 'candidate processes see only the authorized candidate credential')
    check(judgeCalls.every((item) => item.authorization === 'Bearer judge-only-secret'), 'the judge process sees only the authorized judge credential')
    const taskBearing = candidateCalls.filter((item) => item.taskSeen !== undefined && item.taskSeen !== null)
    check(taskBearing.length >= 3 && taskBearing.every((item) => item.taskSeen === true), 'every task-bearing candidate request contains the exact fixed task text')
    const retainedPrompt = readFileSync(join(result, 'input', 'prompt.txt'), 'utf8')
    equal(retainedPrompt, EVAL_TASK, 'the retained input is byte-for-byte the specified prompt')
    equal(report.promptSha256, createHash('sha256').update(retainedPrompt).digest('hex'), 'the report carries the hash of the exact retained input')
    check(report.claimBoundary.includes('not proof') && report.passed === undefined, 'the report is explicitly observational and has no efficacy pass gate')
    const preserved = existsSync(originalNote) ? readFileSync(originalNote, 'utf8') : null
    check(preserved === oldNote || preserved === null, 'the original swarm-lab workspace was not changed by either candidate')
    console.log(`EVAL EVIDENCE: ${result}`)
  } finally {
    if (model) await model.close()
    if (!keep) rmSync(root, { recursive: true, force: true })
  }
}

function writeHomeTemplate(template, port) {
  const profile = join(template, 'profiles', 'headless')
  mkdirSync(profile, { recursive: true })
  writeFileSync(join(profile, 'package.json'), JSON.stringify({
    name: 'dsh-profile-headless', private: true, dependencies: {},
    dsh: { profile: { bundles: ['@deepseek-ai/dsh-base', '@deepseek-ai/dsh-headless'] } },
  }, null, 2) + '\n')
  writeFileSync(join(profile, 'cordis.yml'), '[]\n')
  writeFileSync(join(profile, 'pnpm-workspace.yaml'), ['packages:', '  - .', '', 'nodeLinker: hoisted', 'autoInstallPeers: false', ''].join('\n'))
  writeFileSync(join(profile, 'cordis.patch.yml'), [
    '- insert:',
    '    - id: eval-candidate-route',
    "      name: '@deepseek-ai/dsh-llm-pi-ai/provider'",
    '      config:',
    '        provider: eval-candidate-provider',
    '        displayName: Eval Candidate Fixture',
    '        apiKeyEnv: EVAL_CANDIDATE_KEY',
    '        api: openai-completions',
    `        baseURL: http://127.0.0.1:${port}/v1`,
    '        models:',
    '          - id: eval-candidate',
    '            name: eval-candidate',
    '            contextWindow: 128000',
    '            reasoningEfforts: false',
    '    - id: eval-judge-route',
    "      name: '@deepseek-ai/dsh-llm-pi-ai/provider'",
    '      config:',
    '        provider: eval-judge-provider',
    '        displayName: Eval Judge Fixture',
    '        apiKeyEnv: EVAL_JUDGE_KEY',
    '        api: openai-completions',
    `        baseURL: http://127.0.0.1:${port}/v1`,
    '        models:',
    '          - id: eval-judge',
    '            name: eval-judge',
    '            contextWindow: 128000',
    '            reasoningEfforts: false',
    '',
  ].join('\n'))
}

console.log(`SUITE CHECKS: ${checks}`)
