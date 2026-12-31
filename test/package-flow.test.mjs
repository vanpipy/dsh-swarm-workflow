import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { apply, getSpecialistAssignment, observeSpecialist as emit } from '../specialist-dispatch.js'
import { buildReviewCommands } from '../index.js'
import { inspectionTool } from '../tools/review/inspect.mjs'
import { verifyBinding } from '../tools/review/delivery.mjs'
import { compose } from '../tools/review/compose.mjs'
import { readItem } from '../tools/review/store.mjs'
import { observe, verifiedClaims } from '../tools/attempts.mjs'

// 057: failures withdraw only named proofs; diagnostics on stderr are not failures.
{
  const criteria = ['R1', 'R2', 'R3'].map(id => ({ id }))
  const attempt = { binding: { role: 'tester', criteria }, proofs: new Map(), calls: new Map() }
  const claims = criteria.map(({ id }) => ({ id, verdict: 'met', evidence: JSON.stringify({ checkId: id, expected: [1], actual: [1] }) }))
  function shell(seq, text) {
    observe(attempt, { seq, type: 'tool/call', data: { name: 'pwsh', callId: seq, arguments: '{}' } })
    observe(attempt, { type: 'tool/result', data: { message: { toolCallId: seq, content: [{ text }], isError: false } } })
  }
  const submit = () => verifiedClaims(attempt, claims)
  shell(40, claims.slice(0, 2).map(c => c.evidence).join('\n'))
  shell(50, '[stderr]\nprivate diagnostic')
  assert.deepEqual(verifiedClaims(attempt, claims.slice(0, 2)).map(c => c.evidence.match(/seq=(\d+)/)[1]), ['40', '40'])
  shell(55, claims[2].evidence)
  shell(60, '[stderr]\nprivate diagnostic\n[exit code: 1]')
  assert.deepEqual(submit().map(c => c.evidence.match(/seq=(\d+)/)[1]), ['40', '40', '55'])
  shell(65, claims[1].evidence)
  shell(70, `${claims[1].evidence}\n[exit code: 1]`)
  assert.throws(submit, /Invalidated by shell failure: R2\. Available: R1, R3/)
  shell(75, claims[1].evidence)
  assert.deepEqual(submit().map(c => c.evidence.match(/seq=(\d+)/)[1]), ['40', '75', '55'])
  assert.equal(verifiedClaims(attempt, [{ ...claims[0], evidence: claims[0].evidence + ' ' }])[0].evidence.match(/seq=(\d+)/)[1], '40')
  observe(attempt, { type: 'tool/call', data: { name: 'bash', callId: 80 } })
  assert.throws(submit, /Wait for pending shell/)
  observe(attempt, { type: 'tool/result', data: { message: { toolCallId: 80, isError: true } } })
  observe(attempt, { type: 'turn/start' })
  assert.throws(submit, /Missing checks: R1, R2, R3/)

  // 048: assertions passed, but only one side of each output was summarized.
  const bad = [8, 9].map((count, i) => JSON.stringify({ checkId: claims[i].id,
    expected: [['invalid', `RangeError x${count}`]], actual: [['invalid', Array(count).fill('RangeError').join(',')]] }))
  shell(92, claims[2].evidence)
  shell(97, bad[0])
  shell(102, bad[1] + '\n' + claims[1].evidence)
  assert.throws(submit, error => /Expected\/actual mismatch: R1, R2.*Available: R3/.test(error.message)
    && !/Missing checks|shell failure|RangeError/.test(error.message))
  for (const [i, count] of [8, 9].entries()) {
    const expected = Array(count).fill('RangeError')
    const actual = Array.from({ length: count }, () => new RangeError().name)
    claims[i].evidence = JSON.stringify({ checkId: claims[i].id, expected, actual })
    shell(110 + i, claims[i].evidence)
  }
  assert.deepEqual(submit().map(c => c.evidence.match(/seq=(\d+)/)[1]), ['110', '111', '92'])
  shell(112, bad[0])
  shell(113, claims[0].evidence + '\n[exit code: 1]')
  assert.throws(submit, /Missing checks: R1\. Available: R2, R3/)
  shell(114, '{bad json}\n{"checkId":"R1","expected":null,"actual":null}')
  assert.throws(submit, /Expected\/actual mismatch: R1\. .*Available: R2, R3/)
  observe(attempt, { type: 'turn/start' })
  assert.throws(submit, /Missing checks: R1, R2, R3/)
}

// 057: claims hash parsed JSON with sorted keys, not formatting or key order.
{
  const criteria = [{ id: 'R1' }]
  const attempt = { binding: { role: 'tester', criteria }, proofs: new Map(), calls: new Map() }
  const printed = JSON.stringify({ checkId: 'R1', expected: { z: 1, a: [{ y: 2, x: 1 }] }, actual: { a: [{ x: 1, y: 2 }], z: 1 } })
  const equivalent = `{
    "actual": { "z": 1, "a": [{ "y": 2, "x": 1 }] },
    "expected": { "a": [{ "x": 1, "y": 2 }], "z": 1 },
    "checkId": "R1"
  }`
  observe(attempt, { seq: 1, type: 'tool/call', data: { name: 'pwsh', callId: 'ok', arguments: '{}' } })
  observe(attempt, { type: 'tool/result', data: { message: { toolCallId: 'ok', content: [{ text: printed }], isError: false } } })
  const claim = evidence => [{ id: 'R1', verdict: 'met', evidence }]
  const [verified] = verifiedClaims(attempt, claim(equivalent))
  assert.ok(verified.evidence.startsWith(`${equivalent}\nHost call seq=1 args-sha256=`))
  assert.throws(() => verifiedClaims(attempt, claim(equivalent.replace('"expected": { "a": [{ "x": 1, "y": 2 }], "z": 1 }', '"expected": { "a": [{ "x": 1, "y": 2 }], "z": 9 }'))), /Evidence JSON mismatch: R1/)
  assert.throws(() => verifiedClaims(attempt, claim(`RESULT_JSON ${printed}`)), /Evidence JSON mismatch: R1/)
  assert.throws(() => verifiedClaims(attempt, claim('[]')), /Evidence JSON mismatch: R1/)
}

// 056: Tester labelled each proof line RESULT_JSON {...}; the Host ignored it.
{
  const criteria = ['R1', 'R2', 'R3'].map(id => ({ id }))
  const attempt = { binding: { role: 'tester', criteria }, proofs: new Map(), calls: new Map() }
  let seq = 0
  function shell(text, failed = false) {
    seq += 1
    observe(attempt, { seq, type: 'tool/call', data: { name: 'pwsh', callId: seq, arguments: '{}' } })
    observe(attempt, { type: 'tool/result', data: { message: { toolCallId: seq, content: [{ text }], isError: failed } } })
  }
  const proof = (id, expected, actual, pad = '') => JSON.stringify({ checkId: id, expected, actual, pad })
  const first = { id: 'R1', verdict: 'met', evidence: proof('R1', [1], [1]) }
  const rejected = { id: 'R2', verdict: 'met', evidence: proof('R2', [1], [2]) }
  const base = proof('R3', [1], [1])
  const exact = proof('R3', [1], [1], 'x'.repeat(4096 - base.length))
  const overlong = proof('R3', [1], [1], 'x'.repeat(4097 - base.length))
  assert.equal(exact.length, 4096)
  assert.equal(overlong.length, 4097)
  shell(`detail\nRESULT_JSON ${first.evidence}\nmore detail`)
  shell(`RESULT_JSON ${rejected.evidence}`)
  shell(`RESULT_JSON ${overlong}\n${'A'.repeat(33)} ${exact}\nRESULT_JSON: ${exact}\nRESULT_JSON ${exact} trailing`)
  assert.throws(() => verifiedClaims(attempt, [first, rejected]), /Expected\/actual mismatch: R2.*Available: R1/)
  assert.throws(() => verifiedClaims(attempt, [{ ...first, evidence: `RESULT_JSON ${first.evidence}` }]), /Evidence JSON mismatch: R1/)
  assert.throws(() => verifiedClaims(attempt, [first, { id: 'R3', verdict: 'met', evidence: exact }]), /Missing checks: R3/)
  shell(`RESULT_JSON ${exact}`)
  const verified = verifiedClaims(attempt, [first, { id: 'R3', verdict: 'met', evidence: exact }])
  assert.deepEqual(verified.map(c => [c.id, c.evidence.match(/seq=(\d+)/)[1]]), [['R1', '1'], ['R3', '4']])
  assert.ok(verified[0].evidence.startsWith(`${first.evidence}\nHost call seq=1 args-sha256=`))
}

// Real Git; only the Host activation boundary is simulated.
const dir = realpathSync.native(mkdtempSync(join(tmpdir(), 'package-flow-')))
const repo = join(dir, 'main')
const a = join(dir, 'a'), b = join(dir, 'b')
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
function commit(cwd, file, content) {
  writeFileSync(join(cwd, file), content)
  git(cwd, 'add', file)
  git(cwd, '-c', 'user.name=Pilot', '-c', 'user.email=pilot@example.invalid', 'commit', '-qm', content)
  return git(cwd, 'rev-parse', 'HEAD')
}
const tools = new Map(), cleanups = []
let parent = { id: 'lead', session: { header: {}, cwd: repo }, ctx: { preset: 'swarm-coordinator', effect: fn => cleanups.push(fn()) } }
let child
const ctx = {
  effect: fn => fn(), tools: { register: tool => tools.set(tool.name, tool) },
  agentPresets: { composedPreset: c => c.preset },
  workingDirectory: { host: () => undefined, ensure: agent => agent.session.cwd, get: session => session.cwd },
  subagents: { rootOf: () => parent, startActivation({ childId, cwd, agentPreset }) {
    child = { id: childId, session: { header: { origin: 'subagent' }, cwd }, ctx: { preset: agentPreset } }
    return { name: agentPreset }
  } },
}
apply(ctx)
const signal = new AbortController().signal
const run = (name, args) => tools.get(`swarm_review_${name}`).execute(args, { agent: parent, signal })
let id = 'dual'
const dispatch = async (role, workspace, sha) => {
  await tools.get(`swarm_delegate_${role}`).execute({ workspace, sha, review_id: id, prompt: 'check', description: 'check' }, { agent: parent, signal })
  const agent = child
  const binding = getSpecialistAssignment(agent)
  const [command] = buildReviewCommands(ctx, role, binding)
  return {
    agent, binding,
    diff: componentId => inspectionTool(binding).execute({ action: 'diff', componentId }, { agent, signal }),
    submit: (claims, findings = []) => command.execute(role === 'reviewer' ? { claims, findings } : { claims }, { agent, signal }),
  }
}
const claim = (id, verdict = 'met') => ({ id, verdict, evidence: `fixture check: ${id}` })
try {
  git(dir, 'init', '-q', repo)
  const base = commit(repo, 'common', 'base')
  for (const cwd of [a, b]) git(repo, 'worktree', 'add', '--quiet', '--detach', cwd, base)
  const first = commit(a, 'a.txt', 'Alpha')
  const second = commit(b, 'b.txt', 'Beta')
  const components = [{ id: 'a', repo, base, head: first, scope: ['a.txt'] }, { id: 'b', repo, base, head: second, scope: ['b.txt'] }]
  const criteria = [{ id: 'R', description: 'Both work', roles: ['reviewer', 'tester'], checks: [
    { id: 'A', role: 'reviewer', description: 'Inspect A', components: ['a'] },
    { id: 'B', role: 'reviewer', description: 'Inspect B', components: ['b'] },
    { id: 'joint', role: 'tester', description: 'Exercise both', components: ['a', 'b'] },
  ] }]
  const open = (revision, previousDigest) => run('open', { id, subject: { revision, components }, previousDigest, criteria })
  const read = () => readItem(repo, id)
  components[1].scope = ['wrong']
  await assert.rejects(open(1), /outside/)
  components[1].scope = ['b.txt']
  const initial = { id, subject: { revision: 1, components, digest: '' }, previousDigest: '', criteria, title: '  ' }
  const { item } = await run('open', initial)
  const previous = item.subject.digest
  assert.ok(previous)
  assert.equal(item.title, id)
  assert.equal(initial.subject.digest, '')
  assert.equal(tools.get('swarm_review_open').parameters.properties.subject.properties.digest, undefined)
  const invalid = { ...initial, subject: { ...initial.subject, digest: 'auto' } }
  await assert.rejects(run('open', invalid), /digest mismatch/i)
  await assert.rejects(run('open', invalid), /repeated/i)
  await assert.rejects(run('open', invalid), /stop/i)
  const other = { ...parent, session: { ...parent.session } }
  await assert.rejects(tools.get('swarm_review_open').execute(invalid, { agent: other, signal }), /^Error: Package digest mismatch: omit/)
  await assert.rejects(run('open', invalid), /stop/i)
  await assert.rejects(run('open', { ...initial, previousDigest: previous }), /previousDigest/)
  assert.equal(read().subject.digest, previous)
  assert.equal(item.schema, 'swarm.review/2')
  const reviewer = await dispatch('reviewer', a, first)
  const tester = await dispatch('tester', b, second)
  await assert.rejects(reviewer.diff('unknown'), /componentId/)
  await assert.rejects(reviewer.diff(undefined), /componentId/)
  assert.match((await reviewer.diff('a')).text, /\+Alpha/)
  assert.match((await reviewer.diff('b')).text, /\+Beta/)
  await assert.rejects(tester.submit([claim('A')]), /unassigned/)
  await assert.rejects(tester.submit([{ ...claim('joint'), evidence: ' ' }]), /Invalid/)
  await assert.rejects(tester.submit([claim('joint', 'not-met'), claim('joint', 'not-met')]), /duplicate/)
  await reviewer.submit([claim('A'), claim('B')], [{ id: 'defect', severity: 'material', summary: 'Beta', open: true }])
  await tester.submit([claim('joint', 'not-met')])
  await assert.rejects(run('accept', { id, digest: previous }), /changes-requested.*findings.*joint/)
  assert.deepEqual(read().evidence.find(e => e.checkId === 'joint').bindings.map(e => e.head), [first, second])
  components[1].head = commit(b, 'b.txt', 'Fixed')
  await assert.rejects(reviewer.submit([claim('B')]), /candidate SHA changed/)
  await assert.rejects(open(2, 'stale'), /previousDigest/)
  await assert.rejects(open(2, '  '), /previousDigest/)
  const { item: revised } = await open(2, previous)
  const digest = revised.subject.digest
  assert.notEqual(digest, previous)
  assert.deepEqual(revised.evidence.map(e => e.checkId), ['A'])
  assert.equal(revised.evidence[0].session, reviewer.agent.id)
  assert.throws(() => verifyBinding(reviewer.binding), /binding changed/)
  await assert.rejects(reviewer.diff('a'), /binding changed/)
  await assert.rejects(run('accept', { id, digest: previous }), /stale/)
  const fresh = await dispatch('reviewer', a, first)
  assert.deepEqual(fresh.binding.criteria.map(c => c.id), ['B'])
  await assert.rejects(fresh.submit([claim('A')]), /unassigned/)
  await fresh.submit([claim('B')])
  await assert.rejects(run('accept', { id, digest }), /open Reviewer findings/)
  await fresh.submit([claim('B')], [{ id: 'defect', severity: 'material', summary: 'Verified fix', open: false }])
  await assert.rejects(run('accept', { id, digest }), /joint/)
  const retry = await dispatch('tester', b, components[1].head)
  const probe = (actual, expected, suffix = '', agent = retry.agent, checkId = 'joint') => {
    const text = JSON.stringify({ checkId, actual, expected })
    emit(agent, { seq: 87, type: 'tool/call', data: { name: 'pwsh', callId: 'test', arguments: '{}' } })
    emit(agent, { type: 'tool/result', data: { message: { toolCallId: 'test', content: [{ text: text + suffix }], isError: false } } })
    return { ...claim(checkId), evidence: text }
  }
  await assert.rejects(retry.submit([claim('joint')]), /Missing or mismatched/)
  const wrong = probe(1000000021, 1000021)
  await assert.rejects(retry.submit([wrong]), /Missing or mismatched/)
  await assert.rejects(retry.submit([{ ...wrong, evidence: wrong.evidence.replace('1000021', '1000000021') }]), /Missing or mismatched/)
  await assert.rejects(retry.submit([probe(1, 1, '\n[exit code: 1]')]), /Missing or mismatched/)
  await retry.submit([probe(1000000021, 1000000021)])
  assert.match(read().evidence.find(e => e.checkId === 'joint').evidence, /Host call seq=87/)
  assert.equal(read().acceptanceReason, 'ready-for-acceptance')
  await assert.rejects(run('integrate', { id, digest }), /currently accepted/)
  await assert.rejects(run('accept', { id, digest: '' }), /stale/)
  await run('accept', { id, digest })
  await assert.rejects(run('integrate', { id, digest: '' }), /currently accepted/)
  await assert.rejects(fresh.submit([claim('B')]), /binding changed/)
  const result = await run('integrate', { id, digest })
  assert.equal(result.status, 'manifest-only')
  assert.equal(git(repo, 'rev-parse', 'HEAD'), base)
  assert.deepEqual(await run('integrate', { id, digest }), result)
  assert.equal(readdirSync(join(repo, '.agents', 'integrations')).length, 1)
  const file = join(repo, '.agents', 'reviews', `${id}.json`)
  const changed = JSON.parse(readFileSync(file, 'utf8'))
  changed.evidence[0].bindings[0].head = second
  writeFileSync(file, JSON.stringify(changed))
  assert.equal(read().state, 'stale')
  await assert.rejects(run('integrate', { id, digest }), /currently accepted/)
  parent = { ...parent, id: 'composition-lead' }
  id = 'auto'
  const auto = { id, compose: true, subject: { revision: 1, components }, criteria }
  await assert.rejects(compose(repo, { components: [components[0], components[0]] }, signal), /distinct changed heads/)
  await assert.rejects(run('open', auto), /referencing combined/)
  criteria[0].checks[1].components.push('combined')
  criteria[0].checks[2].components.push('combined')
  for (const component of ['a', 'b']) criteria[0].checks.push({
    id: `${component}-run`, role: 'tester', description: `Exercise ${component}`, components: [component],
  })
  const conflict = commit(b, 'a.txt', 'Other')
  await assert.rejects(run('open', { ...auto, subject: { revision: 1, components: [components[0],
    { ...components[1], head: conflict, scope: ['a.txt', 'b.txt'] }] } }), /Composition conflict/)
  assert.equal(read(), null)
  git(b, 'switch', '-q', '--detach', components[1].head)
  const nested = join(a, '.agents', 'worktrees', 'packs-component')
  git(repo, 'worktree', 'add', '--quiet', '--detach', nested, base)
  const before = git(repo, 'worktree', 'list', '--porcelain')
  await assert.rejects(run('open', auto), error => error.message.includes(`Component a at ${first}`)
    && error.message.includes(a) && /Nested registered worktree: .*packs-component/.test(error.message))
  assert.equal(read(), null)
  assert.equal(git(repo, 'worktree', 'list', '--porcelain'), before)
  git(repo, 'worktree', 'remove', nested)
  const opened = await run('open', auto)
  const candidate = git(opened.workspace, 'rev-parse', 'HEAD')
  assert.equal(read().subject.components.at(-1).head, candidate)
  assert.equal(git(repo, 'rev-parse', 'HEAD'), base)
  await assert.rejects(dispatch('tester', a, first), /combined candidate/)
  writeFileSync(join(a, 'a.txt'), 'drift')
  await assert.rejects(dispatch('reviewer', opened.workspace, candidate), /Component a at .*Git status: .*a.txt/)
  writeFileSync(join(a, 'a.txt'), 'Alpha')
  const staticLane = await dispatch('reviewer', opened.workspace, candidate)
  assert.match((await staticLane.diff('combined')).text, /Alpha[\s\S]*Fixed/)
  await staticLane.submit([claim('A'), claim('B')])
  const dynamic = await dispatch('tester', opened.workspace, candidate)
  // 042: no shell rerun allowed. Correct the rejected batch in the same session.
  const passed = probe('Alpha', 'Alpha', '', dynamic.agent, 'a-run')
  probe('Fixed', 'Compatible', '\n[exit code: 1]', dynamic.agent, 'a-run')
  const failed = { ...claim('b-run', 'not-met'), evidence: 'Expected Compatible, got Fixed' }
  const joint = probe(2, 2, '', dynamic.agent)
  await assert.rejects(dynamic.submit([passed, failed, joint]), /No claims saved.*Invalidated by shell failure: a-run.*Available: joint.*not-demonstrated.*not-met.*resubmit/i)
  assert.deepEqual(read().evidence.map(e => e.checkId), ['A', 'B'])
  await dynamic.submit([{ ...claim('a-run', 'not-demonstrated'), evidence: 'Proof invalidated by later shell failure' }, failed, joint])
  assert.deepEqual(read().evidence.slice(2).map(e => [e.checkId, e.verdict]), [
    ['a-run', 'not-demonstrated'], ['b-run', 'not-met'], ['joint', 'met'],
  ])
  assert.match(read().evidence.at(-1).evidence, /Host call seq=87/)
  const old = opened.item.subject.digest
  await assert.rejects(run('accept', { id, digest: old }), /changes-requested/)
  components[1].head = commit(b, 'b.txt', 'Compatible')
  const updated = await run('open', { ...auto, previousDigest: old, subject: { revision: 2, components } })
  assert.deepEqual(read().evidence.map(e => e.checkId), ['A'])
  const head = git(updated.workspace, 'rev-parse', 'HEAD')
  assert.notEqual(head, candidate)
  const approval = { id, digest: updated.item.subject.digest }
  await assert.rejects(run('accept', approval), /joint/)
  await (await dispatch('reviewer', updated.workspace, head)).submit([claim('B')])
  const final = await dispatch('tester', updated.workspace, head)
  const actual = ['a.txt', 'b.txt'].map(name => readFileSync(join(updated.workspace, name), 'utf8'))
  await final.submit([probe(actual, ['Alpha', 'Compatible'], '', final.agent),
    probe(actual[0], 'Alpha', '', final.agent, 'a-run'), probe(actual[1], 'Compatible', '', final.agent, 'b-run')])
  await run('accept', approval)
  git(repo, 'switch', '-qc', 'other')
  await assert.rejects(run('integrate', approval), /target drift/)
  git(repo, 'switch', '-q', '-')
  const receipt = await run('integrate', approval)
  assert.equal(receipt.status, 'integrated')
  assert.equal(git(repo, 'rev-parse', 'HEAD'), head)
  assert.deepEqual(await run('integrate', approval), receipt)
  console.log('SUITE CHECKS: 79')
} finally {
  for (const cleanup of cleanups) cleanup()
  rmSync(dir, { recursive: true, force: true })
}
