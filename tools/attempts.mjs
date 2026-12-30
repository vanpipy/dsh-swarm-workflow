import { createHash } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'

// Only the Host event stream supplies observations. Keep digests, not command output.
const hash = text => createHash('sha256').update(text).digest('hex')
const shells = new Set(['pwsh', 'bash', 'shell'])
const readOnly = new Set(['skill', 'swarm_skills', 'read', 'glob', 'grep', 'swarm_review_inspect', 'team_task_list'])

export function observe(attempt, { type, data, seq }) {
  if (type === 'turn/start') {
    attempt.ended = false
    attempt.proofs.clear()
    attempt.invalidated?.clear()
  }
  if (type === 'turn/end') {
    const reason = data.reason
    attempt.ended = reason?.kind === 'error' && reason.error?.code === 'PI_AI_ERROR'
      && /^(?:Upstream HTTP\/2 stream failed|ECONNRESET|ETIMEDOUT)$/i.test(reason.error.message)
  }
  if (type === 'tool/call') {
    if (!readOnly.has(data.name)) attempt.sideEffects = true
    if (shells.has(data.name) && attempt.binding.role === 'tester') {
      attempt.calls.set(data.callId, { seq, command: hash(String(data.arguments)) })
    }
  }
  if (type !== 'tool/result') return
  const message = data.message
  const call = attempt.calls.get(message?.toolCallId)
  if (!call) return
  attempt.calls.delete(message.toolCallId)
  recordProofs(attempt, call, message)
}

function proofObject(line) {
  // One JSON object, optionally introduced by a short ASCII output label.
  const match = /^(?:[A-Za-z][A-Za-z0-9_.-]{0,31}[ \t]+)?(\{.*\})$/.exec(line)
  return match && match[1].length <= 4096 ? match[1] : null
}

function recordProofs(attempt, call, message) {
  const text = message.content?.map(block => block.text ?? '').join('\n') ?? ''
  const failed = message.isError !== false || /\[exit code: (?!0\])|\[stderr\]|output truncated/i.test(text)
  if (failed) {
    // Retain only assigned IDs for diagnostics, never the discarded proofs.
    attempt.invalidated ??= new Set()
    for (const [id, proof] of attempt.proofs) if (proof) attempt.invalidated.add(id)
    attempt.proofs.clear()
    return
  }
  // A null entry marks rejected values; absence means no usable line was observed.
  const invalid = new Set()
  for (const line of text.split(/\r?\n/)) {
    const proof = proofObject(line)
    if (!proof) continue
    let result
    try { result = JSON.parse(proof) } catch { continue }
    const id = result.checkId
    if (!attempt.binding.criteria?.some(c => c.id === id)) continue
    attempt.invalidated?.delete(id)
    if (result.expected == null || !isDeepStrictEqual(result.expected, result.actual)) invalid.add(id)
    attempt.proofs.set(id, invalid.has(id) ? null : { ...call, output: hash(proof) })
  }
}

export function verifiedClaims(attempt, claims) {
  const missing = [], invalidated = [], rejected = [], mismatch = [], available = []
  const verified = claims.map(claim => {
    if (claim.verdict !== 'met' || !claim.evidence?.trim()) return claim
    if (attempt?.calls.size) throw new Error('Wait for pending shell calls to finish before submitting execution evidence.')
    const proof = attempt?.proofs.get(claim.id)
    if (!proof) {
      if (proof === null) rejected.push(claim.id)
      else if (attempt?.invalidated?.has(claim.id)) invalidated.push(claim.id)
      else missing.push(claim.id)
      return claim
    }
    if (proof.output !== hash(claim.evidence)) {
      mismatch.push(claim.id)
      return claim
    }
    available.push(claim.id)
    return { ...claim, evidence: `${claim.evidence}\nHost call seq=${proof.seq} args-sha256=${proof.command}` }
  })
  if (missing.length || invalidated.length || rejected.length || mismatch.length) {
    const details = ['Missing or mismatched execution. No claims saved from this batch.']
    if (missing.length) details.push(`Missing checks: ${missing.join(', ')}.`)
    if (invalidated.length) details.push(`Invalidated by shell failure: ${invalidated.join(', ')}.`)
    if (rejected.length) details.push(`Expected/actual mismatch: ${rejected.join(', ')}. Both values must be non-null and deeply equal. ${proofShape}`)
    if (available.length) details.push(`Available: ${available.join(', ')}.`)
    if (missing.length || invalidated.length || rejected.length) details.push('Rerun affected checks only if permitted.')
    if (mismatch.length) details.push(`Evidence text mismatch: ${mismatch.join(', ')}. Copy the exact latest JSON object from { through }, without any label.`)
    details.push('For each unsupported met, use not-demonstrated and explain the proof gap in evidence. Keep actual failures as not-met and available met lines unchanged. If permitted, resubmit the full corrected batch with swarm_review_attest in this turn; this does not rerun tests.')
    throw new Error(details.join(' '))
  }
  return verified
}

const proofShape = 'Print the same expected and actual values you asserted, with matching structure. Keep arrays intact; never summarize or join one side.'
export const proofGuide = `For each met check, run the required baseline and actual assertions in pwsh/bash, then print one compact JSON object line (max 4096 characters) with checkId, expected and actual (equal, non-null). ${proofShape} A short ASCII label and spaces before the object (for example RESULT_JSON {...}) are accepted, but submit only the JSON object itself, from { through }, as evidence. Never print invented values. A shell failure clears all earlier proofs. Correct bad oracles explicitly. If proof is unavailable and reruns are forbidden, submit not-demonstrated with the reason. Keep demonstrated failures as not-met with the actual failure.`

// Operator policy, frozen per root. An omitted configuration grants no retries.
export function budget(raw) {
  if (!raw) return { total: 0, perTask: 0 }
  const config = JSON.parse(raw)
  for (const key of ['developer', 'reviewer', 'tester', 'perTask', 'total']) {
    if (!Number.isSafeInteger(config?.[key]) || config[key] < 0) throw new Error(`Invalid SWARM_DISPATCH_BUDGET: ${key}`)
  }
  return config
}

export function reserve(book, role, prior) {
  if (!prior) {
    const count = book.used[role] ?? 0
    if (count >= book.limits[role]) throw new Error(`${role} dispatch budget exhausted`)
    book.used[role] = count + 1
    return
  }
  // Repeat the mutable checks synchronously: two callers can pass inspection together.
  checkReplay(book, prior)
  prior.replaced = true
  book.retries++
}

function checkReplay(book, prior) {
  if (!prior.ended || prior.replaced) throw new Error('Recovery requires a terminated infrastructure failure, not a running, unknown or replaced attempt')
  if (prior.sideEffects) throw new Error('Possible side effects: inspect worktree, commits, evidence and receipts; do not replay')
  if (book.retries >= book.limits.total || prior.number > book.limits.perTask) throw new Error('Recovery budget exhausted')
}

export async function reconcile(ctx, parent, prior, binding, signal) {
  const rows = await ctx.subagents.listDescendants(parent.id, signal)
  const child = rows.find(row => row.kind === 'child' && row.parentId === parent.id && row.id === prior.id)
  if (child?.activity !== 'inactive') throw new Error('Original child termination not confirmed')
  if (!isDeepStrictEqual(binding, prior.binding)) throw new Error('Assignment changed; reconcile HEAD, package, evidence and receipt without replay')
  checkReplay(prior.book, prior)
}
