import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { packageDigest } from '../tools/review/package.mjs'
import { writeItem } from '../tools/review/store.mjs'

const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
assert.equal(manifest.exports['./role-policy'], './role-policy.js')
assert.equal(manifest.exports['./specialist-dispatch'], './specialist-dispatch.js')
assert.ok(manifest.files.includes('specialist-dispatch.js'))

const executable = process.env.DSH_NODE_EXECUTABLE
const asar = executable && join(dirname(executable), 'resources', 'app.asar')
const cli = asar && join(asar, 'dsh', 'node_modules', '@deepseek-ai', 'dsh-desktop-host', 'lib', 'cli.js')
if (!cli || !existsSync(asar)) {
  console.log('SUITE ARM: specialization on installed DSH = SKIPPED (no Desktop runtime configured)')
  console.log('SUITE CHECKS: 3')
} else {
  runSpecialization()
}

function runSpecialization() {
  const sandbox = mkdtempSync(join(tmpdir(), 'dsh-swarm-specialization-'))
  try {
    const workspace = join(sandbox, 'coordinator')
    const bundle = fileURLToPath(new URL('../', import.meta.url))
    const fixture = new URL('./fixtures/specialization-llm.mjs', import.meta.url).href
    const home = join(sandbox, '.dsh')
    const profile = join(home, 'profiles', 'headless')
    const modules = join(profile, 'node_modules')
    mkdirSync(modules, { recursive: true })
    mkdirSync(join(workspace, '.agents', 'requirements'), { recursive: true })
    writeFileSync(join(workspace, 'expected-pass.txt'), 'specialization candidate evidence')
    writeFileSync(join(workspace, 'expected-fail.txt'), 'different expectation')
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
      '  config: { provider: swarm-fixture, model: specialization }',
      '- insert:',
      '    - id: worktree',
      '      name: "@deepseek-ai/dsh-experimental-worktree"',
      '    - id: tool-worktree',
      '      name: "@deepseek-ai/dsh-experimental-tool-worktree"',
      '    - id: preset-standard',
      '      name: "@deepseek-ai/dsh-agent-preset"',
      '      config: { id: standard, plugins: [] }',
      '    - id: specialization-test-llm',
      `      name: ${JSON.stringify(fixture)}`,
      '    - id: missing-preset-probe',
      '      name: "@deepseek-ai/dsh-tool-subagent"',
      '      config: { provider: spawn, toolName: probe_missing_preset, agentPreset: swarm-missing }',
      '    - id: inherited-coordinator-probe',
      '      name: "@deepseek-ai/dsh-tool-subagent"',
      '      config: { provider: spawn, toolName: probe_coordinator_child, agentPreset: swarm-coordinator }',
      '',
    ].join('\n'))

    const git = (...args) => {
      const result = spawnSync('git', args, { cwd: workspace, encoding: 'utf8' })
      assert.equal(result.status, 0, result.error?.message ?? result.stderr)
      return result.stdout.trim()
    }
    git('init', '-q')
    git('add', '--', 'expected-pass.txt', 'expected-fail.txt')
    git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'Baseline')
    const base = git('rev-parse', 'HEAD')
    const developer = join(sandbox, 'developer-tree')
    git('worktree', 'add', '-qb', 'fixture-developer', developer, base)
    writeFileSync(join(developer, 'candidate.txt'), 'specialization candidate evidence')
    git('-C', developer, 'add', '--', 'candidate.txt')
    git('-C', developer, '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'Candidate')
    const candidate = git('-C', developer, 'rev-parse', 'HEAD')
    assert.notEqual(base, candidate)
    // Simulate a persisted item created by the previous workflow without a policy.
    const subject = { revision: 1, components: [{ id: 'app', repo: workspace, base, head: candidate, scope: ['candidate.txt'] }] }
    subject.digest = packageDigest(subject)
    writeItem(workspace, { id: 'missing-policy', schema: 'swarm.review/2', state: 'in-review', subject, evidence: [], findings: [] })
    git('worktree', 'add', '-q', '--detach', join(sandbox, 'base-tree'), base)
    git('worktree', 'add', '-q', '--detach', join(sandbox, 'dirty-tree'), base)
    writeFileSync(join(sandbox, 'dirty-tree', 'untracked.txt'), 'dirty')
    git('clone', '-q', workspace, join(sandbox, 'foreign-tree'))
    const launch = (mode, approval, board = '') => spawnSync(executable, ['--expose-internals', cli, '--profile', 'headless', '--json', '--permission-mode', mode, '--approval-policy', approval, 'SPECIALIZATION_ROOT_ONLY'], {
      cwd: workspace,
      env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', DSH_HOME: home,
        DSH_AGENTS_HOME: join(sandbox, '.agents'), DSH_TELEMETRY_DISABLED: '1', DEEPSEEK_API_KEY: '',
        SWARM_BOARD_PROBE: board, SWARM_SCHEMA_PROBE: mode === 'danger-full-access' ? '' : mode, SWARM_PROBE_APPROVAL: approval,
        SWARM_FIXTURE_DIGEST: subject.digest, SWARM_FIXTURE_ROOT: sandbox, SWARM_FIXTURE_BASE: base, SWARM_FIXTURE_CANDIDATE: candidate },
      encoding: 'utf8', timeout: 90_000, windowsHide: true,
    })
    for (const mode of ['read-only', 'workspace-write']) for (const approval of ['ask', 'never']) {
      const probe = launch(mode, approval)
      assert.equal(probe.status, 0, probe.stdout + probe.stderr)
      assert.ok(probe.stdout.includes('SCHEMA_OK ' + mode), probe.stdout)
    }
    for (const role of ['developer', 'reviewer', 'tester']) {
      const inventory = launch('danger-full-access', 'never', role)
      assert.equal(inventory.status, 0, inventory.stdout + inventory.stderr)
      const receipt = JSON.parse(inventory.stdout.trim().split(/\r?\n/).at(-1))
      assert.equal(receipt.type, 'final')
      assert.equal(receipt.text, `${role}_INVENTORY_OK`, inventory.stdout + inventory.stderr)
    }
    const result = launch('danger-full-access', 'never')
    assert.equal(result.status, 0, [result.error?.message, result.stdout, result.stderr].filter(Boolean).join('\n'))
    const final = result.stdout.split(/\r?\n/).filter(Boolean).map(line => JSON.parse(line)).at(-1)
    assert.equal(final?.type, 'final', result.stdout)
    assert.match(final?.text ?? '', /SPECIALIZATION_OK: [a-f0-9]{40,64}; reviewer=passed; tester=failed; acceptance=blocked/, result.stdout + result.stderr)
    assert.equal(existsSync(join(workspace, 'review-tree', 'forbidden.txt')), false)
    for (const lane of ['fixture-first', 'fixture-next']) {
      assert.equal(git('-C', join(workspace, '.agents', 'worktrees', lane), 'rev-parse', 'HEAD'), base)
    }
    assert.equal(existsSync(join(workspace, 'developer-proof.txt')), false)
    assert.equal(readFileSync(join(developer, 'developer-proof.txt'), 'utf8').trimEnd(), 'specialization developer ran here')
    assert.equal(existsSync(join(workspace, '.agents', 'reviews', 'fixture-review.json')), true)
    console.log(final.text)
    console.log('SUITE CHECKS: 35')
  } finally {
    rmSync(sandbox, { recursive: true, force: true })
  }
}
