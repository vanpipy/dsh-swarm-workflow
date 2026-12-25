import assert from 'node:assert/strict'
import { normalizePackageSubject, packageDigest, resolveCheckBindings, bindingsMatch } from '../tools/review/package.mjs'

const A = 'a'.repeat(40)
const B = 'b'.repeat(40)
const subject = {
  revision: 1,
  digest: 'package-1',
  components: [
    { id: 'inventory', repo: 'shop', base: A, head: A, scope: ['inventory/'] },
    { id: 'pricing', repo: 'shop', base: A, head: B, scope: ['pricing/'] },
  ],
}

const normalized = normalizePackageSubject(subject)
assert.equal(normalized.components.length, 2)
assert.equal(normalized.components[0].head, A)
assert.equal(normalized.components[1].head, B)
assert.equal(normalizePackageSubject({ ...subject, components: [subject.components[0]] }).components.length, 1)

for (const legacy of ['kind', 'path', 'repo', 'branch', 'upstream', 'base', 'head']) {
  assert.throws(() => normalizePackageSubject({ ...subject, [legacy]: 'legacy' }), new RegExp(`legacy subject field ${legacy}`))
}
assert.throws(() => normalizePackageSubject({ ...subject, components: [] }), /at least one/)
assert.throws(() => normalizePackageSubject({ ...subject, components: [{ ...subject.components[0], id: 'inventory' }, { ...subject.components[1], id: 'inventory' }] }), /unique component id/)
assert.throws(() => normalizePackageSubject({ ...subject, components: [{ ...subject.components[0], head: 'short' }] }), /full head SHA/)
assert.throws(() => normalizePackageSubject({ ...subject, components: [{ ...subject.components[0], scope: [] }] }), /nonempty scope/)

const digestA = packageDigest(subject)
const digestB = packageDigest({ revision: 1, components: subject.components.slice().reverse() })
assert.equal(digestA, digestB, 'package digest canonicalizes component order')
const bindings = resolveCheckBindings(subject, ['inventory', 'pricing'])
assert.deepEqual(bindings, [{ componentId: 'inventory', head: A }, { componentId: 'pricing', head: B }])
assert.equal(bindingsMatch(bindings, bindings), true)
assert.equal(bindingsMatch(bindings, [{ componentId: 'inventory', head: A }]), false)
assert.equal(bindingsMatch(bindings, [{ componentId: 'inventory', head: A }, { componentId: 'pricing', head: A }]), false)
assert.throws(() => resolveCheckBindings(subject, ['missing']), /invalid or duplicate component/)

console.log('PACKAGE MODEL TESTS PASSED')
