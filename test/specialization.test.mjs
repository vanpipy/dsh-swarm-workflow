import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
assert.equal(manifest.exports['./role-policy'], './role-policy.js')

const executable = process.env.DSH_NODE_EXECUTABLE
const asar = executable && join(dirname(executable), 'resources', 'app.asar')
const cli = asar && join(asar, 'dsh', 'node_modules', '@deepseek-ai', 'dsh-desktop-host', 'lib', 'cli.js')
if (!cli || !existsSync(asar)) {
  console.log('SUITE ARM: specialization on installed DSH = SKIPPED (no Desktop runtime configured)')
  console.log('SUITE CHECKS: 1')
} else {
  runSpecialization()
}

function runSpecialization() {
  const workspace = mkdtempSync(join(tmpdir(), 'dsh-swarm-specialization-'))
  try {
    const bundle = fileURLToPath(new URL('../', import.meta.url))
    const fixture = new URL('./fixtures/specialization-llm.mjs', import.meta.url).href
    const home = join(workspace, '.dsh')
    const profile = join(home, 'profiles', 'headless')
    const modules = join(profile, 'node_modules')
    mkdirSync(modules, { recursive: true })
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

    const git = spawnSync('git', ['init', '-q'], { cwd: workspace, encoding: 'utf8' })
    assert.equal(git.status, 0, git.error?.message ?? git.stderr)
    const result = spawnSync(executable, ['--expose-internals', cli, '--profile', 'headless', '--json', '--approval-policy', 'never', 'SPECIALIZATION_ROOT_ONLY'], {
      cwd: workspace,
      env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', DSH_HOME: home,
        DSH_AGENTS_HOME: join(workspace, '.agents'), DSH_TELEMETRY_DISABLED: '1', DEEPSEEK_API_KEY: '' },
      encoding: 'utf8', timeout: 90_000, windowsHide: true,
    })
    assert.equal(result.status, 0, [result.error?.message, result.stdout, result.stderr].filter(Boolean).join('\n'))
    const final = result.stdout.split(/\r?\n/).filter(Boolean).map(line => JSON.parse(line)).at(-1)
    assert.equal(final?.type, 'final', result.stdout)
    assert.match(final?.text ?? '', /SPECIALIZATION_OK: [a-f0-9]{40,64}; reviewer=passed; tester=failed; acceptance=blocked/, result.stdout + result.stderr)
    assert.equal(existsSync(join(workspace, 'forbidden.txt')), false)
    console.log(final.text)
    console.log('SUITE CHECKS: 5')
  } finally {
    rmSync(workspace, { recursive: true, force: true })
  }
}
