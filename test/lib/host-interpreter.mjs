/**
 * The interpreter the installed host ships.
 *
 * The host lays its runtime payload out as `resources/runtime/primary-runtime`,
 * with the interpreter under `dependencies/python` inside it. The plugin's own
 * provider asks the host where that payload is through `DSH_PRIMARY_RUNTIME`;
 * the suite runs outside the host, so it looks in the install roots the suite
 * already knows — the host's container is found the same way.
 *
 * The payload is adopted, not required: a machine that carries an interpreter
 * of its own keeps it, and a machine with neither keeps the refusal, which is
 * an answer too.
 */
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { installRoots } from './host-cordis.mjs'

/**
 * The runtime payloads this machine may have.
 *
 * The host's own setting comes first, because a person who set it meant it.
 * The install roots come next, the installed one first.
 * @returns {string[]} the roots.
 */
export function primaryRuntimeRoots() {
  const roots = []
  const named = process.env.DSH_PRIMARY_RUNTIME
  if (named !== undefined && named !== '') roots.push(named)
  for (const root of installRoots()) {
    roots.push(join(root, 'resources', 'runtime', 'primary-runtime'))
  }
  return roots
}

/**
 * The interpreter inside a runtime payload.
 * @param {string} root - the payload's root.
 * @returns {string|null} the interpreter, or null when the payload carries none.
 */
function interpreterIn(root) {
  const python = join(root, 'dependencies', 'python')
  for (const name of ['python.exe', 'python3.exe']) {
    const candidate = join(python, name)
    if (existsSync(candidate)) return candidate
  }
  for (const name of ['python3', 'python']) {
    const candidate = join(python, 'bin', name)
    if (existsSync(candidate)) return candidate
  }
  return null
}

/**
 * The interpreter the installed host ships, when this machine has one.
 * @returns {string|null} the interpreter, or null.
 */
export function hostPythonInterpreter() {
  for (const root of primaryRuntimeRoots()) {
    const interpreter = interpreterIn(root)
    if (interpreter !== null) return interpreter
  }
  return null
}

/**
 * Adopt the host's runtime payload, so the measurement finds its interpreter.
 *
 * The payload is adopted only when the environment names none: a person who
 * set `DSH_PYTHON` or `DSH_PRIMARY_RUNTIME` meant it, and the suite does not
 * take that away. The adopted root is reported by the caller, because a run
 * that measured something different from the last one has to say so.
 * @returns {string|null} the payload that was adopted, or null when none was.
 */
export function adoptHostRuntime() {
  const named = process.env.DSH_PRIMARY_RUNTIME
  if (named !== undefined && named !== '') return named
  for (const root of primaryRuntimeRoots()) {
    if (interpreterIn(root) === null) continue
    process.env.DSH_PRIMARY_RUNTIME = root
    return root
  }
  return null
}
