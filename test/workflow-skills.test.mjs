// End-to-end lifecycle of the two plugin-owned workflow skills.
//
// The real installed DSH discovers the registered skills, a scripted model
// loads them through the real `skill` tool, writes a project skill through the
// real file tools, and a second cold process discovers that generated skill and
// runs it through the real shell. The model is deterministic on purpose: this
// verifies the host/plugin path and the generated artifact, not model quality.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const executable = process.env.DSH_NODE_EXECUTABLE
const asar = executable && join(dirname(executable), 'resources', 'app.asar')
const cli = asar && join(asar, 'dsh', 'node_modules', '@deepseek-ai', 'dsh-desktop-host', 'lib', 'cli.js')
if (!cli || !existsSync(asar)) {
  console.log('SUITE ARM: workflow skills on installed DSH = SKIPPED (no Desktop runtime configured)')
  console.log('SUITE CHECKS: 1')
} else {
  runWorkflowSkills()
}

function runWorkflowSkills() {
  const root = fileURLToPath(new URL('../', import.meta.url))
  const workspace = mkdtempSync(join(tmpdir(), 'dsh-swarm-workflow-skills-'))
  try {
    cpSync(fileURLToPath(new URL('./fixtures/workflow-target', import.meta.url)), workspace, { recursive: true })
    const git = (...args) => {
      const result = spawnSync('git', args, { cwd: workspace, encoding: 'utf8' })
      assert.equal(result.status, 0, [result.error?.message, result.stdout, result.stderr].filter(Boolean).join('\n'))
      return result.stdout.trim()
    }
    git('init', '-q')
    git('config', 'user.name', 'Workflow Fixture')
    git('config', 'user.email', 'workflow-fixture@example.invalid')
    git('add', 'app.mjs', 'package.json', 'README.md', 'AGENTS.md', 'TASKS.md', 'docs/reviews.md')
    git('commit', '-q', '-m', 'Ledger baseline')

    const bundle = fileURLToPath(new URL('../', import.meta.url))
    const fixture = new URL('./fixtures/workflow-skills-llm.mjs', import.meta.url).href
    const home = join(workspace, '.dsh-home')
    const profile = join(home, 'profiles', 'headless')
    const modules = join(profile, 'node_modules')
    mkdirSync(modules, { recursive: true })
    symlinkSync(bundle, join(modules, 'dsh-swarm-workflow'), 'junction')
    writeFileSync(join(profile, 'package.json'), JSON.stringify({
      name: 'dsh-profile-headless', private: true,
      dependencies: { 'dsh-swarm-workflow': 'file:' + bundle },
      dsh: { profile: { bundles: ['@deepseek-ai/dsh-base', '@deepseek-ai/dsh-headless', 'dsh-swarm-workflow'] } },
    }))
    writeFileSync(join(profile, 'cordis.patch.yml'), [
      '- id: agent-preset-registry',
      '  config: { default: standard }',
      '- id: agent-default-model',
      '  config: { provider: swarm-workflow-fixture, model: workflow-skills }',
      '- insert:',
      '    - id: preset-standard',
      '      name: "@deepseek-ai/dsh-agent-preset"',
      '      config: { id: standard, plugins: [] }',
      '    - id: workflow-skills-test-llm',
      `      name: ${JSON.stringify(fixture)}`,
      '',
    ].join('\n'))
    const logs = join(workspace, '.agents', 'verification', 'ledger-fixture')
    mkdirSync(logs, { recursive: true })
    const logPath = join(logs, 'events.jsonl')

    const run = (stage, prompt) => {
      const result = spawnSync(executable, ['--expose-internals', cli, '--profile', 'headless', '--json', '--approval-policy', 'never', prompt], {
        cwd: workspace,
        env: {
          ...process.env, ELECTRON_RUN_AS_NODE: '1', DSH_HOME: home,
          // The generated skill must come from the project's .agents/skills,
          // not from a user-scoped directory. Keep user agents home separate.
          DSH_AGENTS_HOME: join(home, 'user-agents'), DSH_TELEMETRY_DISABLED: '1', DEEPSEEK_API_KEY: '',
          SWARM_WORKFLOW_STAGE: stage, SWARM_WORKFLOW_EVIDENCE_LOG: logPath,
        },
        encoding: 'utf8', timeout: 120_000, windowsHide: true,
      })
      if (result.status !== 0) {
        const events = existsSync(logPath)
          ? readFileSync(logPath, 'utf8').split(/\r?\n/).filter(Boolean).slice(-8).map((line) => {
            try { const entry = JSON.parse(line); return JSON.stringify({ event: entry.event, message: entry.event === 'fixture-failure' ? entry.message.slice(0, 800) : undefined }) } catch { return line.slice(0, 300) }
          }).join('\n')
          : '(no fixture events)'
        const lines = result.stdout.split(/\r?\n/).filter(Boolean)
        let finalError = ''
        try { finalError = JSON.parse(lines.at(-1))?.reason?.error?.message?.slice(0, 800) ?? '' } catch {}
        assert.fail([`${stage} exited ${result.status}`, result.error?.message, finalError, result.stderr?.slice(0, 1200), events].filter(Boolean).join('\n'))
      }
      const final = result.stdout.split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line)).at(-1)
      assert.equal(final?.type, 'final', result.stdout + result.stderr)
      return { final, stdout: result.stdout, stderr: result.stderr }
    }

    const author = run('author', 'WORKFLOW_AUTHOR_ROOT')
    assert.match(author.final.text, /^WORKFLOW_AUTHORED: verify-ledger in \.agents\/skills; body read back from disk$/m)
    const generatedRoot = join(workspace, '.agents', 'skills', 'verify-ledger')
    for (const relative of ['SKILL.md', 'scripts/verify.mjs', 'features/README.md', 'features/add-and-list.md', 'features/help.md']) {
      assert.equal(existsSync(join(generatedRoot, relative)), true, `generated skill is missing ${relative}`)
      assert.equal(readFileSync(join(generatedRoot, relative), 'utf8'), readFileSync(fileURLToPath(new URL(`./fixtures/verify-ledger-template/${relative}`, import.meta.url)), 'utf8'))
    }
    assert.equal(existsSync(join(home, 'user-agents', 'skills', 'verify-ledger')), false)
    const afterAuthor = readFileSync(logPath, 'utf8')
    assert.match(afterAuthor, /"event":"loaded","name":"swarm-author-skill","ownedBy":"dsh-swarm-workflow"/)
    assert.match(afterAuthor, /"event":"loaded","name":"swarm-create-verification-skill","ownedBy":"dsh-swarm-workflow"/)
    assert.match(afterAuthor, /"verify-ledger=absent"/)

    // A new OS process with the same isolated profile is the cold reader.
    const verify = run('verify', 'WORKFLOW_VERIFY_ROOT')
    assert.match(verify.final.text, /^VERIFICATION_PASSED: verify-ledger; evidence=\.agents\/verification\/ledger\/run-001\/summary\.json$/m)
    const out = join(workspace, '.agents', 'verification', 'ledger', 'run-001')
    const summary = JSON.parse(readFileSync(join(out, 'summary.json'), 'utf8'))
    assert.equal(summary.passed, true)
    assert.equal(summary.run, 'run-001')
    assert.equal(summary.scratchRemoved, true)
    assert.equal(existsSync(summary.scratch), false)
    assert.deepEqual(Object.values(summary.checks), [true, true, true, true, true])
    const ledger = JSON.parse(readFileSync(join(out, 'ledger.json'), 'utf8'))
    assert.deepEqual(ledger, [{ title: 'Ship the report', done: false }])
    const transcript = JSON.parse(readFileSync(join(out, 'transcript.json'), 'utf8'))
    assert.equal(transcript.length, 2)
    assert.deepEqual(transcript.map(({ name, status, stdout }) => ({ name, status, stdout: stdout.trim() })), [
      { name: 'add', status: 0, stdout: 'added: Ship the report' },
      { name: 'list', status: 0, stdout: '1. [ ] Ship the report' },
    ])
    for (const file of ['summary.json', 'ledger.json', 'transcript.json']) assert.equal(existsSync(join(out, file)), true)
    assert.equal(existsSync(join(summary.scratch, 'ledger.json')), false)
    const afterVerify = readFileSync(logPath, 'utf8')
    assert.match(afterVerify, /"event":"catalog","names":\["verify-ledger","swarm-author-skill","swarm-create-verification-skill","swarm-correct"\]/)
    assert.match(afterVerify, /"event":"loaded","name":"verify-ledger","source":"cold session from project \.agents\/skills"/)
    assert.match(afterVerify, /"event":"doctor".*"passed":true/)
    assert.match(afterVerify, /"event":"drive".*"passed":true,"scratchRemoved":true/)
    assert.match(afterVerify, /"event":"evidence-read-after-run","artifacts":\["summary\.json","transcript\.json"\]/)

    // The same cold workspace now receives a repeated operator correction.
    // The model is scripted: the proof shows the instructions can be followed
    // through real tools and leave enforceable repository changes, not model quality.
    const correct = run('correct', 'WORKFLOW_CORRECT_ROOT')
    assert.equal(correct.final.text, 'CORRECTED: bare numeric task IDs -> scripts/check-task-ids.mjs; recorded 68 failed before fix and passed after; rule table updated; no skill created; CI unverified')
    for (const relative of ['AGENTS.md', 'TASKS.md', 'package.json', 'scripts/check-task-ids.mjs']) {
      assert.equal(readFileSync(join(workspace, relative), 'utf8'), readFileSync(fileURLToPath(new URL(`./fixtures/correct-template/${relative}`, import.meta.url)), 'utf8'), `corrected fixture differs at ${relative}`)
    }
    assert.deepEqual(readdirSync(join(workspace, '.agents', 'skills')), ['verify-ledger'])
    assert.equal(existsSync(join(workspace, '.agents', 'skills', 'swarm-correct', 'SKILL.md')), false)
    assert.equal(readFileSync(join(generatedRoot, 'SKILL.md'), 'utf8'), readFileSync(fileURLToPath(new URL('./fixtures/verify-ledger-template/SKILL.md', import.meta.url)), 'utf8'), 'correcting the repository changed the existing project skill')
    const afterCorrect = readFileSync(logPath, 'utf8')
    assert.match(afterCorrect, /"event":"loaded","name":"swarm-correct","ownedBy":"dsh-swarm-workflow"/)
    assert.match(afterCorrect, /"event":"recurrence".*"writtenRuleViolated":true/)
    assert.match(afterCorrect, /"event":"replay-failed-as-required".*"exitCode":1/)
    assert.match(afterCorrect, /"event":"rerun-passed-after-fix".*"exitCode":0/)
    assert.match(afterCorrect, /"event":"rule-table-updated".*"skillCreated":false/)

    if (process.env.DSH_SWARM_KEEP_SKILL_PROOF === '1') {
      const proof = fileURLToPath(new URL('../.agents/verification/workflow-skills/', import.meta.url))
      rmSync(proof, { recursive: true, force: true })
      mkdirSync(join(proof, 'sessions'), { recursive: true })
      cpSync(generatedRoot, join(proof, 'generated', 'verify-ledger'), { recursive: true })
      cpSync(out, join(proof, 'runs', 'ledger', 'run-001'), { recursive: true })
      cpSync(logPath, join(proof, 'events.jsonl'))
      writeFileSync(join(proof, 'sessions', 'author.stdout.jsonl'), author.stdout)
      writeFileSync(join(proof, 'sessions', 'verify.stdout.jsonl'), verify.stdout)
      writeFileSync(join(proof, 'sessions', 'correct.stdout.jsonl'), correct.stdout)
      mkdirSync(join(proof, 'corrected', 'docs'), { recursive: true })
      for (const relative of ['AGENTS.md', 'TASKS.md', 'package.json', 'scripts/check-task-ids.mjs']) {
        cpSync(join(workspace, relative), join(proof, 'corrected', relative))
      }
      writeFileSync(join(proof, 'run.json'), JSON.stringify({
        executedAt: new Date().toISOString(), host: 'installed DSH headless', model: 'deterministic fixture adapter (not a live model)',
        author: author.final.text, verify: verify.final.text, correct: correct.final.text,
        generatedSkill: '.agents/skills/verify-ledger/SKILL.md', run: 'ledger/run-001',
      }, null, 2) + '\n')
    }

    console.log('author catalog: swarm-author-skill, swarm-create-verification-skill, swarm-correct (verify-ledger absent)')
    console.log('author loaded both skills through real skill tool; wrote 5 project files through write tool')
    console.log('verify catalog: verify-ledger discovered from project .agents/skills in a new process')
    console.log('doctor: passed; drive: real add/list exited 0; persisted item checked; scratch removed')
    console.log('evidence survives: summary.json, ledger.json, transcript.json')
    console.log('correct: repeated bare-ID mistake linted; recorded occurrence failed before fix, same check passed after; rule table updated; no skill created')
    console.log(author.final.text)
    console.log(verify.final.text)
    console.log(correct.final.text)
    console.log('SUITE CHECKS: 17')
  } finally {
    rmSync(workspace, { recursive: true, force: true })
  }
}
