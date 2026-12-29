import { createHash } from 'node:crypto'

const SHA = /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i
const ID = /^[A-Za-z0-9][A-Za-z0-9._-]*$/

function fail(message) { throw new Error(`swarm.review/2 ${message}`) }
function canonical(value) { return JSON.stringify(value) }

export const PACKAGE_SCHEMA = 'swarm.review/2'
export const ACCEPTANCE_SCHEMA = 'swarm.acceptance/3'

/** Normalize the one legal review subject: a delivery package with 1..N components. */
export function normalizePackageSubject(raw) {
  const subject = raw !== null && typeof raw === 'object' ? raw : {}
  const forbidden = ['kind', 'path', 'repo', 'branch', 'upstream', 'base', 'head']
  const legacy = forbidden.find(key => Object.prototype.hasOwnProperty.call(subject, key))
  if (legacy) fail(`refuses legacy subject field ${legacy}; use components[]`)
  if (Object.keys(subject).some(key => !['revision','digest','components','targetRef'].includes(key))) fail('unknown subject field')
  if (!Number.isSafeInteger(subject.revision) || subject.revision < 1) fail('requires a positive integer subject.revision')
  if (typeof subject.digest !== 'string' || subject.digest.trim() === '') fail('requires subject.digest')
  if (!Array.isArray(subject.components) || subject.components.length === 0) fail('requires at least one subject component')
  const ids = new Set()
  const components = subject.components.map((rawComponent) => {
    const component = rawComponent !== null && typeof rawComponent === 'object' ? rawComponent : {}
    if (Object.keys(component).some(key => !['id','repo','base','head','scope'].includes(key))) fail('unknown component field')
    const id = typeof component.id === 'string' ? component.id.trim() : ''
    if (!ID.test(id) || ids.has(id)) fail(`requires unique component id, got ${JSON.stringify(component.id)}`)
    ids.add(id)
    if (typeof component.repo !== 'string' || component.repo.trim() === '') fail(`requires repo for component ${id}`)
    for (const field of ['base', 'head']) {
      if (typeof component[field] !== 'string' || !SHA.test(component[field])) fail(`requires full ${field} SHA for component ${id}`)
    }
    if (!Array.isArray(component.scope) || component.scope.length === 0
      || component.scope.some(path => typeof path !== 'string' || path.trim() === '')) {
      fail(`requires nonempty scope for component ${id}`)
    }
    return {
      id,
      repo: component.repo,
      base: component.base.toLowerCase(),
      head: component.head.toLowerCase(),
      scope: [...component.scope],
    }
  })
  const result = { revision: subject.revision, digest: subject.digest, components }
  if (subject.targetRef !== undefined) {
    if (typeof subject.targetRef !== 'string' || !subject.targetRef.startsWith('refs/heads/') || components.length < 3
      || !ids.has('combined') || components.some(c => c.base !== components[0].base || c.repo !== components[0].repo)) fail('invalid combined target')
    result.targetRef = subject.targetRef
  }
  return result
}

/** Stable package identity; callers must assign the resulting digest to subject.digest. */
export function packageDigest({ revision, components, targetRef }) {
  if (!Number.isInteger(revision) || revision < 1) fail('cannot digest an invalid revision')
  const normalized = normalizePackageSubject({ revision, digest: 'placeholder', components, targetRef })
  const ordered = [...normalized.components].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  return createHash('sha256').update(canonical({ revision: normalized.revision, components: ordered, targetRef })).digest('hex')
}

export function componentMap(subject) {
  return new Map(normalizePackageSubject(subject).components.map(component => [component.id, component]))
}

/** Resolve and freeze the exact component versions a check claims to exercise. */
export function resolveCheckBindings(subject, components) {
  const map = componentMap(subject)
  if (!Array.isArray(components) || components.length === 0) fail('checks require at least one component')
  const seen = new Set()
  return components.map(id => {
    if (typeof id !== 'string' || !map.has(id) || seen.has(id)) fail(`check references an invalid or duplicate component ${JSON.stringify(id)}`)
    seen.add(id)
    const component = map.get(id)
    return { componentId: id, head: component.head }
  })
}

export function bindingsMatch(expected, actual) {
  if (!Array.isArray(actual) || actual.length !== expected.length) return false
  return expected.every((binding, index) => binding.componentId === actual[index]?.componentId
    && binding.head === actual[index]?.head)
}
