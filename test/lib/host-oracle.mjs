/**
 * The host's own oracle: does the installed host accept what this plugin ships?
 *
 * The oracle never re-implements the host's rules. It extracts a SCOPED import
 * closure of the installed host's `@deepseek-ai/dsh-tools` package out of the
 * host's `app.asar` container into a temporary
 * `node_modules/@deepseek-ai/<name>` layout, imports the host's OWN modules
 * from that tree, and then asks the host:
 *
 *   - `assertSupportedJsonSchema(schema)` from `@deepseek-ai/dsh-tools/lib/index.js`
 *   - `NativeToolRegistry` from `@deepseek-ai/dsh-tools/lib/pipeline.js`
 *   - `validateJsonSchemaValue(schema, value, path)` from
 *     `@deepseek-ai/dsh-tools/lib/index.js`
 *
 * The layout matters: the host's packages import each other by SCOPED name, so
 * extracting only `dsh-tools` fails with
 * `Error [ERR_MODULE_NOT_FOUND]: Cannot find package '@deepseek-ai/dsh-scope'`.
 *
 * The closure is MEASURED, and the measurement has limits:
 *
 *   - the walk follows only `@deepseek-ai/<name>` specifiers, and only the
 *     ones that are visible in a package's ENTRY FILES (the `.js` values of
 *     its `exports` map and its `main`);
 *   - it SKIPS every relative and absolute specifier, and `node:`, `data:` and
 *     `file:`, without recording any of them; every OTHER specifier that is
 *     not scoped to the host scope is recorded as `foreign` and is not
 *     followed;
 *   - the dependency metadata it consults is `dependencies`,
 *     `peerDependencies` and `optionalDependencies` of every visited package
 *     EXCEPT the host package itself, whose own metadata is never consulted
 *     at all;
 *   - a package that is reached only through that metadata has its entry
 *     files scanned, but its own metadata is not expanded: the metadata is
 *     followed one level deep. A package that was FIRST reached through the
 *     metadata is never re-expanded when an import reaches it later: its
 *     own metadata stays unexpanded.
 *
 * On the installed host this measures 14 packages: cordis,
 * cordis-plugin-include, cordis-plugin-loader, cosmokit, dsh-brand, dsh-error,
 * dsh-llm, dsh-scope, dsh-timeout, dsh-tools, dsh-typert-protocol,
 * dsh-util-crypto, dsh-util-values, schemastery.
 *
 * The oracle answers four questions:
 *
 *   - which schema of the shipped tool definitions the host refuses, and at
 *     which node (the host's own message, with the offending node's path);
 *   - which shipped tool definition the host's own registry refuses, and why;
 *   - whether the host accepts the VALUE a tool returns: the host validates
 *     every answer against the output schema the tool was registered with, and
 *     refuses an answer that carries a property the schema does not declare;
 *   - what the host could not be asked at all. `openHostOracle` REPORTS that
 *     case instead of throwing. It answers `absent` when NO host container was
 *     found on this machine - the ONE case the caller may report as a SKIPPED
 *     arm, because nothing was measured and the run says so. A host that WAS
 *     found and could NOT be measured is a FAILURE, never a skip:
 *     `unimportable` (the host was found, but there was nothing to import from
 *     it - it carries no `@deepseek-ai/dsh-tools`, or its tree could not be
 *     imported) and `broken` (the ORACLE ITSELF could not measure - a
 *     container that could not be read, a tree that could not be extracted, or
 *     a bug in the closure walk) both mean the suite could not measure, and a
 *     suite that could not measure must never read as a suite that measured.
 */

import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

import { extractAsarTree, readAsarFile, readAsarHeader } from './asar.mjs'
import { asarCandidates } from './host-cordis.mjs'

export const HOST_SCOPE = '@deepseek-ai'
export const HOST_PACKAGE = 'dsh-tools'
export const HOST_SCOPE_PREFIX = `${HOST_SCOPE}/`

/** The oracle measured the installed host. */
export const ORACLE_OK = 'ok'
/** There is no installed host to measure. */
export const ORACLE_ABSENT = 'absent'
/** The host was found, but its tree could not be imported. */
export const ORACLE_UNIMPORTABLE = 'unimportable'
/** The oracle itself could not measure the installed host. */
export const ORACLE_BROKEN = 'broken'

/** The host's own schema check, and the host's own registry. */
const HOST_ENTRY = [
  "export { assertSupportedJsonSchema, validateJsonSchemaValue } from './node_modules/@deepseek-ai/dsh-tools/lib/index.js'",
  "export { NativeToolRegistry } from './node_modules/@deepseek-ai/dsh-tools/lib/pipeline.js'",
].join('\n')

/** Every way a package names another package, in source order. */
const IMPORT_PATTERNS = [
  /\bfrom\s*['"]([^'"\n]+)['"]/g,
  /\bimport\s*\(\s*['"]([^'"\n]+)['"]\s*\)/g,
  /\bimport\s+['"]([^'"\n]+)['"]/g,
  /\brequire\s*\(\s*['"]([^'"\n]+)['"]\s*\)/g,
]

/** The host's violation text always names the constraint after the node path. */
const CONSTRAINT_MARKER = / (?:must be|is not|is circular|cannot|requires)\b/

/**
 * The installed host container, or null when this machine has none.
 *
 * @returns {string | null} the path of the host's `app.asar`
 */
export function findHostContainer() {
  for (const candidate of asarCandidates()) {
    if (existsSync(candidate)) return candidate
  }
  return null
}

/**
 * The host's own answer about the schemas this plugin ships.
 *
 * @typedef {object} SchemaViolation
 * @property {string} tool the tool definition the schema belongs to
 * @property {'parameters' | 'output.schema'} kind the schema that was refused
 * @property {string} path the offending node's path inside the schema
 * @property {string} message the host's own message, without the prefix
 *
 * @typedef {object} RefusedRegistration
 * @property {string} tool the tool definition the host refused
 * @property {string} reason the host's own reason
 */

/**
 * Ask the host about every schema and every definition the plugin ships.
 *
 * The oracle REPORTS the host's complaints. It does not decide whether they
 * matter - the suite holds the complaints to a recorded baseline.
 *
 * @param {object} oracle the open host oracle
 * @param {Array<object>} definitions the built tool definitions
 * @returns {{ schemaViolations: SchemaViolation[], refusedRegistrations: RefusedRegistration[] }}
 */
export function inspectDefinitions(oracle, definitions) {
  const schemaViolations = []
  const refusedRegistrations = []

  for (const definition of definitions) {
    const name = String(definition?.name ?? '(unnamed)')
    const schemas = [
      ['parameters', definition?.parameters],
      ['output.schema', definition?.output?.schema],
    ]
    for (const [kind, schema] of schemas) {
      if (schema === undefined || schema === null) continue
      for (const message of violationMessages(schema, oracle)) {
        schemaViolations.push({ tool: name, kind, path: violationPath(message), message })
      }
    }
  }

  const registry = new oracle.NativeToolRegistry('dsh-swarm-workflow oracle')
  for (const definition of definitions) {
    try {
      registry.register(definition)
    } catch (error) {
      refusedRegistrations.push({
        tool: String(definition?.name ?? '(unnamed)'),
        reason: String(error?.message ?? error),
      })
    }
  }

  return { schemaViolations, refusedRegistrations }
}

/**
 * The path of the offending node inside the host's own message.
 *
 * The host's messages read `schema.properties.counts.additionalProperties must
 * be a boolean`: everything before the constraint names the node. The path is
 * PARSED out of the message text - the host returns no path of its own - so
 * the path is a heuristic that follows the host's wording, not a fact the
 * host hands over.
 *
 * @param {string} message the host's violation text
 * @returns {string} the node path
 */
export function violationPath(message) {
  const at = message.search(CONSTRAINT_MARKER)
  return at === -1 ? message : message.slice(0, at)
}

/**
 * The host's own answer about one value against one schema.
 *
 * The host validates every answer a tool returns against the output schema the
 * tool was registered with: an answer that carries a property the schema does
 * not declare is refused, and so is an answer whose shape the schema forbids.
 * The oracle asks the host's OWN validator, so the answer is the host's and
 * not this repository's re-statement of the host's rule.
 *
 * @param {object} oracle the open host oracle
 * @param {object} schema the schema the value must satisfy
 * @param {unknown} value the value
 * @param {string} [path] the root label the host's diagnostics carry
 * @returns {string[]} the host's own violations; empty means the host accepts
 *   the value
 */
export function valueViolations(oracle, schema, value, path = 'value') {
  try {
    return oracle.validateJsonSchemaValue(schema, value, path)
  } catch (error) {
    return [`the host's own value check threw: ${String(error?.message ?? error)}`]
  }
}

/**
 * Open the installed host and import its own modules.
 *
 * A host that cannot be measured is REPORTED, not thrown: the caller gets a
 * status it can turn into a FAILURE. The statuses are kept apart on purpose:
 * `absent` means NO host container was found on this machine - the one case
 * the caller may report as a SKIPPED arm - while `unimportable` is the HOST's
 * problem (the host was found, but there was nothing to import from it) and
 * `broken` is the ORACLE's problem (the container could not be read, the tree
 * could not be extracted, or the closure walk failed). A host that was found
 * and could not be measured must never read as a green skip.
 *
 * @returns {Promise<object>} one of
 *   - `{ status: ORACLE_OK, container, closure, foreign,
 *      assertSupportedJsonSchema, validateJsonSchemaValue, NativeToolRegistry,
 *      close() }`
 *   - `{ status: ORACLE_ABSENT, reason }` - no host container was found on
 *     this machine
 *   - `{ status: ORACLE_UNIMPORTABLE, container, reason }` - the host was
 *     found, but there was nothing to import from it
 *   - `{ status: ORACLE_BROKEN, container, reason }` - the oracle could not
 *     measure the host at all
 */
export async function openHostOracle() {
  const container = findHostContainer()
  if (container === null) {
    return { status: ORACLE_ABSENT, reason: 'no installed host found on this machine' }
  }

  const root = mkdtempSync(join(tmpdir(), 'dsh-host-oracle-'))
  const entry = join(root, 'host-entry.mjs')
  let closure = null
  try {
    const { header, base } = await readAsarHeader(container)
    const packages = scopePackages(header)
    if (!packages.has(HOST_PACKAGE)) {
      rmSync(root, { recursive: true, force: true })
      return {
        status: ORACLE_UNIMPORTABLE,
        container,
        reason: `the installed host at ${container} carries no ${HOST_SCOPE}/${HOST_PACKAGE}`,
      }
    }
    closure = computeClosure({ container, header, packages })
    for (const name of closure.names) {
      const destination = join(root, 'node_modules', HOST_SCOPE, name)
      extractAsarTree(container, header, base, packages.get(name), destination)
    }
    writeFileSync(entry, HOST_ENTRY, 'utf8')
  } catch (error) {
    rmSync(root, { recursive: true, force: true })
    return {
      status: ORACLE_BROKEN,
      container,
      reason: `the host oracle could not measure the installed host at ${container}: ${String(error?.message ?? error)}`,
    }
  }

  try {
    const module = await import(pathToFileURL(entry).href)
    if (typeof module.assertSupportedJsonSchema !== 'function') {
      throw new Error('the host does not export assertSupportedJsonSchema')
    }
    if (typeof module.NativeToolRegistry !== 'function') {
      throw new Error('the host does not export NativeToolRegistry')
    }
    if (typeof module.validateJsonSchemaValue !== 'function') {
      throw new Error('the host does not export validateJsonSchemaValue')
    }
    return {
      status: ORACLE_OK,
      container,
      closure,
      foreign: closure.foreign,
      assertSupportedJsonSchema: module.assertSupportedJsonSchema,
      validateJsonSchemaValue: module.validateJsonSchemaValue,
      NativeToolRegistry: module.NativeToolRegistry,
      close() {
        rmSync(root, { recursive: true, force: true })
      },
    }
  } catch (error) {
    rmSync(root, { recursive: true, force: true })
    return {
      status: ORACLE_UNIMPORTABLE,
      container,
      reason: `the installed host at ${container} could not be imported: ${String(error?.message ?? error)}`,
    }
  }
}

/**
 * The host's own violation texts for one schema.
 *
 * @param {object} schema the schema to check
 * @param {object} oracle the open host oracle
 * @returns {string[]} the violation texts, without the host's prefix
 */
function violationMessages(schema, oracle) {
  try {
    oracle.assertSupportedJsonSchema(schema)
    return []
  } catch (error) {
    const text = String(error?.message ?? error)
    const prefix = 'unsupported JSON schema: '
    const body = text.startsWith(prefix) ? text.slice(prefix.length) : text
    return body.split('; ').map((part) => part.trim()).filter((part) => part.length > 0)
  }
}

/**
 * Every `@deepseek-ai` package the container carries, keyed by package name.
 *
 * @param {object} header the asar header
 * @returns {Map<string, string>} package name to its path inside the container
 */
function scopePackages(header) {
  const packages = new Map()
  const walk = (node, path) => {
    for (const [name, entry] of Object.entries(node.files ?? {})) {
      if (entry.files === undefined) continue
      const child = path === '' ? name : `${path}/${name}`
      if (child.endsWith(`/${HOST_SCOPE}`)) {
        for (const [scoped, scopedEntry] of Object.entries(entry.files ?? {})) {
          if (scopedEntry.files === undefined) continue
          if (!packages.has(scoped)) packages.set(scoped, `${child}/${scoped}`)
        }
      }
      walk(entry, child)
    }
  }
  walk(header, '')
  return packages
}

/**
 * The scoped import closure of the host package, measured from the container.
 *
 * The measurement follows only `@deepseek-ai/<name>` specifiers that are
 * visible in a package's entry files; it skips every relative and absolute
 * specifier, records every other bare specifier as `foreign` without
 * following it (`node:`, `data:` and `file:` are skipped without being
 * recorded), and consults the dependency metadata of every visited package
 * except the host package itself.
 *
 * @param {object} input the container, its header and its scoped packages
 * @returns {{ names: string[], foreign: string[] }} the closure and the
 *   unscoped bare specifiers the closure's entry files name
 */
function computeClosure({ container, header, packages }) {
  const core = new Set()
  const scanned = new Set()
  const importQueue = [HOST_PACKAGE]
  const metadataQueue = []
  const foreign = new Set()

  const scanFile = (packageName, relativeFile) => {
    const packagePath = packages.get(packageName)
    if (packagePath === undefined) return
    const text = readAsarFile(container, `${packagePath}/${relativeFile}`)
    if (text === null) return
    for (const specifier of importSpecifiers(text)) {
      if (specifier.startsWith(HOST_SCOPE_PREFIX)) {
        const dependency = specifier.slice(HOST_SCOPE_PREFIX.length)
        if (packages.has(dependency)) importQueue.push(dependency)
        continue
      }
      if (specifier.startsWith('.') || specifier.startsWith('/')) continue
      if (/^(node:|data:|file:)/.test(specifier)) continue
      foreign.add(specifier)
    }
  }

  const scanPackage = (packageName) => {
    if (scanned.has(packageName)) return
    scanned.add(packageName)
    const packagePath = packages.get(packageName)
    const files = packageFiles(header, packagePath)
    const manifest = readManifest(container, packagePath)
    for (const relative of entryFiles(manifest, files)) scanFile(packageName, relative)
    if (packageName !== HOST_PACKAGE) {
      for (const dependency of metadataNames(manifest)) {
        if (packages.has(dependency)) metadataQueue.push(dependency)
      }
    }
  }

  while (importQueue.length > 0 || metadataQueue.length > 0) {
    while (importQueue.length > 0) {
      const name = importQueue.shift()
      if (core.has(name)) continue
      core.add(name)
      scanPackage(name)
    }
    while (metadataQueue.length > 0) {
      const name = metadataQueue.shift()
      if (scanned.has(name)) continue
      scanned.add(name)
      const packagePath = packages.get(name)
      const files = packageFiles(header, packagePath)
      const manifest = readManifest(container, packagePath)
      for (const relative of entryFiles(manifest, files)) scanFile(name, relative)
    }
  }

  return { names: [...scanned].sort(), foreign: [...foreign].sort() }
}

/**
 * The package specifiers a source file names.
 *
 * @param {string} text the file's text
 * @returns {string[]} the specifiers, in source order
 */
function importSpecifiers(text) {
  const specifiers = []
  for (const pattern of IMPORT_PATTERNS) {
    pattern.lastIndex = 0
    let match = pattern.exec(text)
    while (match !== null) {
      specifiers.push(match[1])
      match = pattern.exec(text)
    }
  }
  return specifiers
}

/**
 * A package's entry files: its `exports` map and its `main`.
 *
 * @param {object | null} manifest the package's `package.json`
 * @param {string[]} files the files the package carries
 * @returns {string[]} the entry files, relative to the package root
 */
function entryFiles(manifest, files) {
  const candidates = new Set()
  const collect = (value) => {
    if (typeof value === 'string') {
      if (value.endsWith('.js')) candidates.add(value.replace(/^\.\//, ''))
      return
    }
    if (value !== null && typeof value === 'object') {
      for (const item of Object.values(value)) collect(item)
    }
  }
  if (manifest !== null) {
    collect(manifest.exports)
    if (typeof manifest.main === 'string' && manifest.main.endsWith('.js')) {
      candidates.add(manifest.main.replace(/^\.\//, ''))
    }
  }
  return [...candidates].filter((relative) => files.includes(relative))
}

/**
 * The `@deepseek-ai` names a package names in its dependency metadata.
 *
 * @param {object | null} manifest the package's `package.json`
 * @returns {string[]} the scoped dependency names
 */
function metadataNames(manifest) {
  if (manifest === null) return []
  const names = new Set()
  for (const field of ['dependencies', 'peerDependencies', 'optionalDependencies']) {
    for (const name of Object.keys(manifest[field] ?? {})) {
      if (name.startsWith(HOST_SCOPE_PREFIX)) names.add(name.slice(HOST_SCOPE_PREFIX.length))
    }
  }
  return [...names]
}

/**
 * A package's `package.json`, read out of the container.
 *
 * @param {string} container the host container
 * @param {string} packagePath the package's path inside the container
 * @returns {object | null} the manifest
 */
function readManifest(container, packagePath) {
  const text = readAsarFile(container, `${packagePath}/package.json`)
  if (text === null) return null
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

/**
 * The files a package carries, relative to the package root.
 *
 * @param {object} header the asar header
 * @param {string} packagePath the package's path inside the container
 * @returns {string[]} the relative file names
 */
function packageFiles(header, packagePath) {
  const files = []
  const walk = (node, path) => {
    for (const [name, entry] of Object.entries(node.files ?? {})) {
      const child = path === '' ? name : `${path}/${name}`
      if (entry.files === undefined) {
        files.push(child)
        continue
      }
      walk(entry, child)
    }
  }
  const root = entryAt(header, packagePath)
  if (root === null) return files
  walk(root, '')
  return files
}

/**
 * One entry of the asar header.
 *
 * @param {object} header the asar header
 * @param {string} path the path inside the container
 * @returns {object | null} the entry
 */
function entryAt(header, path) {
  let node = header
  for (const part of path.split('/')) {
    const next = node.files?.[part]
    if (next === undefined) return null
    node = next
  }
  return node
}
