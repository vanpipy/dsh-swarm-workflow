/**
 * The TypeScript front end: the compiler's own language service.
 *
 * The other three front ends run a program and read the answer it prints.
 * The TypeScript compiler is not a program to run but a library to ask: it
 * ships a language service that binds names the way the compiler binds
 * them — a symbol, an import, an overload, an interface and the
 * implementation behind it — and that service answers in this module's own
 * shapes.
 *
 * So this module loads the compiler, opens the project the file belongs to,
 * and answers the seam's four navigation questions from the compiler's own
 * model:
 *
 *   goToDefinition      the declaration the name at the cursor stands for
 *   findReferences      every site the compiler binds to that name
 *   goToImplementation  the implementation behind an interface member
 *   hover               the kind, the type and the documentation of the name
 *
 * The positions are zero-based on both sides, as the seam speaks them.
 *
 * Nothing here guesses. A file that cannot be read is named. A project whose
 * own configuration cannot be read is named. A compiler that offers no
 * language service is named, with the version it reports.
 */

import { existsSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'

/** The require this module loads the compiler with. */
const requireModule = createRequire(import.meta.url)

/** The questions the front end answers. */
export const FRONT_END_OPERATIONS = Object.freeze([
  'goToDefinition',
  'findReferences',
  'goToImplementation',
  'hover',
])

/** The questions the front end answers, as a lookup. */
const OPERATIONS_ANSWERED = new Set(FRONT_END_OPERATIONS)

/** The extensions the compiler reads as JavaScript. */
const JAVASCRIPT_EXTENSIONS = new Set(['.js', '.jsx', '.mjs', '.cjs'])

/** The configurations a TypeScript project may carry. */
const CONFIG_FILE_NAMES = ['tsconfig.json', 'jsconfig.json']

/** The document registries, one per compiler: a registry parses a file once. */
const documentRegistries = new WeakMap()

/** The language services this module opened, by the project they belong to. */
const languageServices = new Map()

/**
 * Load a compiler from a location.
 *
 * The location may be the path of the compiler's package directory, the path
 * of the compiler's own file, or the name of the package. A location that
 * cannot be loaded is named, with the reason it failed.
 *
 * @param {string} location - where the compiler is.
 * @returns {{compiler: object|null, version: string, reason: string}} the
 *   loaded compiler, or the reason it could not be loaded.
 */
export function tryLoadCompiler(location) {
  const trimmed = typeof location === 'string' ? location.trim() : ''
  if (trimmed.length === 0) {
    return { compiler: null, version: '', reason: 'the setting names nothing' }
  }
  let loaded = null
  try {
    loaded = requireModule(trimmed)
  } catch (error) {
    return { compiler: null, version: '', reason: `it could not be loaded: ${error?.message ?? String(error)}` }
  }
  if (loaded === null || typeof loaded !== 'object') {
    return { compiler: null, version: '', reason: 'it did not load as a compiler' }
  }
  const version = typeof loaded.version === 'string' ? loaded.version : ''
  if (typeof loaded.createLanguageService !== 'function') {
    return {
      compiler: null,
      version,
      reason: version.length > 0
        ? `it is version ${version} and offers no language service`
        : 'it offers no language service',
    }
  }
  if (typeof loaded.sys?.readFile !== 'function' || typeof loaded.ScriptSnapshot?.fromString !== 'function') {
    return { compiler: null, version, reason: 'it cannot read a source file' }
  }
  return { compiler: loaded, version, reason: '' }
}

/**
 * Answer one question from the compiler.
 *
 * @param {object} compiler - the loaded compiler.
 * @param {object} request - the question: the operation, the file, the
 *   position at the cursor and the workspace the file belongs to.
 * @returns {object} the answer: a list of places, or a hover.
 */
export function answer(compiler, request) {
  const operation = String(request?.operation ?? '')
  if (!OPERATIONS_ANSWERED.has(operation)) {
    throw namedFailure(
      `the TypeScript front end answers ${FRONT_END_OPERATIONS.join(', ')}, not ${operation}`,
      'LSP_UNSUPPORTED_OPERATION',
    )
  }
  const filePath = path.resolve(String(request?.filePath ?? ''))
  const workspaceRoot = String(request?.workspaceRoot ?? '')
  const service = serviceFor(compiler, filePath, workspaceRoot)
  const program = service.getProgram()
  if (program === undefined) {
    throw namedFailure('the compiler built no program for the file', 'LSP_COMPILER_FAILED')
  }
  const sourceFile = sourceFileOf(program, filePath)
  if (sourceFile === undefined) {
    throw namedFailure(
      `the compiler does not read "${filePath}"; the project's own settings leave the file out`,
      'LSP_COMPILER_ERROR',
    )
  }
  const offset = offsetOf(sourceFile, request?.position)
  const name = sourceFile.fileName
  if (operation === 'goToDefinition') {
    return { kind: 'locations', locations: definitionLocations(program, service, name, offset) }
  }
  if (operation === 'findReferences') {
    return { kind: 'locations', locations: referenceLocations(program, service, name, offset) }
  }
  if (operation === 'goToImplementation') {
    return { kind: 'locations', locations: implementationLocations(program, service, name, offset) }
  }
  return hoverAnswer(program, service, name, offset)
}

/**
 * Forget the language services this module opened.
 *
 * The services cache the programs they built; the tests ask for a clean
 * slate between cases.
 */
export function resetServiceCache() {
  languageServices.clear()
}

/**
 * The language service that answers about the file.
 *
 * The service of a project is kept, because building the program of a
 * project is the expensive part of the work. A file the project does not
 * include is read by a service of its own.
 *
 * @param {object} compiler - the loaded compiler.
 * @param {string} filePath - the file the question is about.
 * @param {string} workspaceRoot - the workspace the file belongs to.
 * @returns {object} the language service.
 */
function serviceFor(compiler, filePath, workspaceRoot) {
  const project = openProject(compiler, filePath, workspaceRoot)
  const name = normalizedName(filePath)
  const kept = languageServices.get(project.key)
  if (kept !== undefined && kept.roots.includes(name)) {
    return kept.service
  }
  const roots = [...new Set([...project.rootNames, name])]
  const service = createService(compiler, { ...project, rootNames: roots })
  if (kept === undefined) {
    languageServices.set(project.key, { service, roots })
  }
  return service
}

/**
 * The project the file belongs to.
 *
 * The project's own configuration governs when it is there. A file the
 * project does not read is read by a project of its own.
 *
 * @param {object} compiler - the loaded compiler.
 * @param {string} filePath - the file the question is about.
 * @param {string} workspaceRoot - the workspace the file belongs to.
 * @returns {object} the project: its key, its options, its root files.
 */
function openProject(compiler, filePath, workspaceRoot) {
  const configPath = findConfigFile(filePath, workspaceRoot)
  if (configPath === null) {
    return inferredProject(compiler, filePath, workspaceRoot)
  }
  const project = readProject(compiler, configPath)
  const extension = path.extname(filePath).toLowerCase()
  if (JAVASCRIPT_EXTENSIONS.has(extension) && project.options.allowJs !== true) {
    // The project's own settings do not read JavaScript files, so the
    // compiler answers about this one on its own terms.
    return inferredProject(compiler, filePath, workspaceRoot)
  }
  return project
}

/**
 * The project the configuration describes.
 *
 * @param {object} compiler - the loaded compiler.
 * @param {string} configPath - the configuration file.
 * @returns {object} the project: its key, its options, its root files.
 */
function readProject(compiler, configPath) {
  const read = compiler.readConfigFile(configPath, compiler.sys.readFile)
  if (read === undefined || read === null) {
    throw namedFailure(
      `the project's own configuration "${configPath}" could not be read`,
      'LSP_COMPILER_ERROR',
    )
  }
  if (read.error !== undefined && read.error !== null) {
    throw namedFailure(
      `the project's own configuration "${configPath}" could not be read: ${diagnosticText(compiler, read.error)}`,
      'LSP_COMPILER_ERROR',
    )
  }
  let parsed = null
  try {
    parsed = compiler.parseJsonConfigFileContent(
      read.config,
      compiler.sys,
      path.dirname(configPath),
      undefined,
      configPath,
    )
  } catch (error) {
    throw namedFailure(
      `the project's own configuration "${configPath}" could not be read: ${error?.message ?? String(error)}`,
      'LSP_COMPILER_ERROR',
    )
  }
  return {
    key: configPath,
    options: parsed.options ?? {},
    rootNames: (parsed.fileNames ?? []).map((fileName) => normalizedName(fileName)),
    currentDirectory: path.dirname(configPath),
    configPath,
  }
}

/**
 * The project a file without a configuration of its own is read in.
 *
 * @param {object} compiler - the loaded compiler.
 * @param {string} filePath - the file the question is about.
 * @param {string} workspaceRoot - the workspace the file belongs to.
 * @returns {object} the project: its key, its options, its root files.
 */
function inferredProject(compiler, filePath, workspaceRoot) {
  const directory = path.dirname(filePath)
  const target = compiler.ScriptTarget?.ES2020
  const module = compiler.ModuleKind?.ESNext
  const resolution = compiler.ModuleResolutionKind?.Node10 ?? compiler.ModuleResolutionKind?.NodeJs
  return {
    key: `inferred:${directory}`,
    options: {
      allowJs: true,
      allowNonTsExtensions: true,
      noEmit: true,
      strict: false,
      target,
      module,
      moduleResolution: resolution,
    },
    rootNames: [normalizedName(filePath)],
    currentDirectory: workspaceRoot.length > 0 ? path.resolve(workspaceRoot) : directory,
    configPath: null,
  }
}

/**
 * The nearest configuration that governs the file.
 *
 * The search walks up from the file's own directory. It stops at the
 * workspace the file belongs to, so a configuration above the workspace
 * cannot claim a file the workspace owns.
 *
 * @param {string} filePath - the file the question is about.
 * @param {string} workspaceRoot - the workspace the file belongs to.
 * @returns {string|null} the path of the configuration, or null when there
 *   is none.
 */
function findConfigFile(filePath, workspaceRoot) {
  const stop = workspaceRoot.length > 0 ? path.resolve(workspaceRoot) : null
  let directory = path.dirname(filePath)
  for (;;) {
    for (const name of CONFIG_FILE_NAMES) {
      const candidate = path.join(directory, name)
      if (existsSync(candidate)) {
        return candidate
      }
    }
    const parent = path.dirname(directory)
    if (parent === directory) {
      break
    }
    if (stop !== null && directory === stop) {
      break
    }
    directory = parent
  }
  return null
}

/**
 * The language service of a project.
 *
 * @param {object} compiler - the loaded compiler.
 * @param {object} project - the project to read.
 * @returns {object} the language service.
 */
function createService(compiler, project) {
  const host = createHost(compiler, project)
  return compiler.createLanguageService(host, registryFor(compiler))
}

/**
 * The document registry of a compiler.
 *
 * The registry keeps the parsed form of a file, so the library files are
 * parsed once and not once per question.
 *
 * @param {object} compiler - the loaded compiler.
 * @returns {object} the document registry.
 */
function registryFor(compiler) {
  let registry = documentRegistries.get(compiler)
  if (registry === undefined) {
    registry = compiler.createDocumentRegistry()
    documentRegistries.set(compiler, registry)
  }
  return registry
}

/**
 * The host the language service reads through.
 *
 * @param {object} compiler - the loaded compiler.
 * @param {object} project - the project to read.
 * @returns {object} the host.
 */
function createHost(compiler, project) {
  const versions = new Map()
  const host = {
    getScriptFileNames: () => project.rootNames,
    getScriptVersion: (name) => versionOf(name, versions),
    getScriptSnapshot: (name) => snapshotOf(compiler, name),
    getCurrentDirectory: () => project.currentDirectory,
    getCompilationSettings: () => project.options,
    getDefaultLibFileName: (options) => compiler.getDefaultLibFilePath(options),
    fileExists: (name) => compiler.sys.fileExists(name),
    readFile: (name) => compiler.sys.readFile(name),
    readDirectory: (root, extensions, exclude, include, depth) =>
      compiler.sys.readDirectory(root, extensions, exclude, include, depth),
    directoryExists: (directory) => compiler.sys.directoryExists(directory),
    getDirectories: (directory) => compiler.sys.getDirectories(directory),
    useCaseSensitiveFileNames: () => compiler.sys.useCaseSensitiveFileNames,
    getNewLine: () => compiler.sys.newLine,
  }
  if (typeof compiler.sys.realpath === 'function') {
    host.realpath = compiler.sys.realpath
  }
  return host
}

/**
 * The version of a file, as the language service reads it.
 *
 * @param {string} name - the file.
 * @param {Map<string,string>} versions - the versions already seen.
 * @returns {string} the version.
 */
function versionOf(name, versions) {
  let stamp = '0'
  try {
    const stats = statSync(name)
    stamp = `${stats.mtimeMs}:${stats.size}`
  } catch {
    stamp = '0'
  }
  versions.set(name, stamp)
  return stamp
}

/**
 * The snapshot of a file, as the language service reads it.
 *
 * @param {object} compiler - the loaded compiler.
 * @param {string} name - the file.
 * @returns {object|undefined} the snapshot, or nothing when the file is not
 *   there.
 */
function snapshotOf(compiler, name) {
  if (!compiler.sys.fileExists(name)) {
    return undefined
  }
  const content = compiler.sys.readFile(name)
  if (content === undefined) {
    return undefined
  }
  return compiler.ScriptSnapshot.fromString(content)
}

/**
 * The source file the compiler holds for a path.
 *
 * The compiler names its own files with forward slashes; a path given with
 * backslashes is the same file under another name.
 *
 * @param {object} program - the program the compiler built.
 * @param {string} filePath - the file to find.
 * @returns {object|undefined} the source file.
 */
function sourceFileOf(program, filePath) {
  const direct = program.getSourceFile(filePath)
  if (direct !== undefined) {
    return direct
  }
  const normalized = normalizedName(filePath)
  const byNormalizedName = program.getSourceFile(normalized)
  if (byNormalizedName !== undefined) {
    return byNormalizedName
  }
  const wanted = normalized.toLowerCase()
  for (const sourceFile of program.getSourceFiles()) {
    if (normalizedName(sourceFile.fileName).toLowerCase() === wanted) {
      return sourceFile
    }
  }
  return undefined
}

/**
 * The place in the file the cursor stands at.
 *
 * @param {object} sourceFile - the file the compiler holds.
 * @param {object} position - the position at the cursor.
 * @returns {number} the offset into the file.
 */
function offsetOf(sourceFile, position) {
  const lineStarts = sourceFile.getLineStarts()
  const line = clampInteger(position?.line ?? 0, 0, Math.max(lineStarts.length - 1, 0))
  const lineStart = sourceFile.getPositionOfLineAndCharacter(line, 0)
  const lineEnd = line + 1 < lineStarts.length ? lineStarts[line + 1] : sourceFile.getFullWidth()
  const character = clampInteger(position?.character ?? 0, 0, Math.max(lineEnd - lineStart - 1, 0))
  return lineStart + character
}

/**
 * The places the compiler names as the declaration of the name.
 *
 * @param {object} program - the program the compiler built.
 * @param {object} service - the language service.
 * @param {string} fileName - the file the cursor is in.
 * @param {number} offset - the place of the cursor in that file.
 * @returns {Array<object>} the places.
 */
function definitionLocations(program, service, fileName, offset) {
  const definitions = service.getDefinitionAtPosition(fileName, offset) ?? []
  return definitions
    .map((definition) => locationOf(program, definition.fileName, definition.textSpan))
    .filter((location) => location !== null)
}

/**
 * The places the compiler binds to the name.
 *
 * @param {object} program - the program the compiler built.
 * @param {object} service - the language service.
 * @param {string} fileName - the file the cursor is in.
 * @param {number} offset - the place of the cursor in that file.
 * @returns {Array<object>} the places.
 */
function referenceLocations(program, service, fileName, offset) {
  const references = service.getReferencesAtPosition(fileName, offset) ?? []
  return references
    .map((reference) => locationOf(program, reference.fileName, reference.textSpan))
    .filter((location) => location !== null)
}

/**
 * The places the compiler holds the implementation behind the name.
 *
 * @param {object} program - the program the compiler built.
 * @param {object} service - the language service.
 * @param {string} fileName - the file the cursor is in.
 * @param {number} offset - the place of the cursor in that file.
 * @returns {Array<object>} the places.
 */
function implementationLocations(program, service, fileName, offset) {
  const implementation = service.getImplementationAtPosition(fileName, offset)
  const entries = Array.isArray(implementation)
    ? implementation
    : implementation === undefined || implementation === null
      ? []
      : [implementation]
  return entries
    .map((entry) => locationOf(program, entry.fileName, entry.textSpan))
    .filter((location) => location !== null)
}

/**
 * The place a span of a file names.
 *
 * @param {object} program - the program the compiler built.
 * @param {string} fileName - the file the span is in.
 * @param {object} span - the span itself.
 * @returns {object|null} the place, or nothing when the compiler does not
 *   hold that file.
 */
function locationOf(program, fileName, span) {
  const sourceFile = sourceFileOf(program, fileName)
  if (sourceFile === undefined) {
    return null
  }
  return { path: sourceFile.fileName, range: spanOf(sourceFile, span) }
}

/**
 * The span of a file, as the seam speaks it.
 *
 * @param {object} sourceFile - the file the compiler holds.
 * @param {object} span - the span in the compiler's own offsets.
 * @returns {object} the span: a start and an end, each a line and a
 *   character.
 */
function spanOf(sourceFile, span) {
  const start = sourceFile.getLineAndCharacterOfPosition(span.start)
  const end = sourceFile.getLineAndCharacterOfPosition(
    Math.min(span.start + span.length, sourceFile.getFullWidth()),
  )
  return {
    start: { line: start.line, character: start.character },
    end: { line: end.line, character: end.character },
  }
}

/**
 * What the compiler says about the name at the cursor.
 *
 * @param {object} program - the program the compiler built.
 * @param {object} service - the language service.
 * @param {string} fileName - the file the cursor is in.
 * @param {number} offset - the place of the cursor in that file.
 * @returns {object} the answer: a hover, or nothing at all.
 */
function hoverAnswer(program, service, fileName, offset) {
  const information = service.getQuickInfoAtPosition(fileName, offset)
  if (information === undefined || information === null) {
    return { kind: 'hover', hover: null }
  }
  const contents = hoverContents(information)
  const sourceFile = sourceFileOf(program, fileName)
  const range = sourceFile === undefined ? undefined : spanOf(sourceFile, information.textSpan)
  return { kind: 'hover', hover: range === undefined ? { contents } : { contents, range } }
}

/**
 * The text the compiler writes about the name.
 *
 * @param {object} information - what the compiler said.
 * @returns {string} the text.
 */
function hoverContents(information) {
  const parts = []
  const signature = (information.displayParts ?? [])
    .map((part) => part.text ?? '')
    .join('')
    .trim()
  if (signature.length > 0) {
    parts.push(signature)
  }
  const documentation = documentationText(information.documentation)
  if (documentation.length > 0) {
    parts.push(documentation)
  }
  for (const tag of information.tags ?? []) {
    const text = typeof tag.text === 'string' ? tag.text.trim() : ''
    parts.push(`@${tag.name}${text.length > 0 ? ` — ${text}` : ''}`)
  }
  return parts.join('\n\n')
}

/**
 * The documentation the compiler carries with the name.
 *
 * @param {object|string|Array<object>} documentation - the documentation.
 * @returns {string} the text.
 */
function documentationText(documentation) {
  if (typeof documentation === 'string') {
    return documentation.trim()
  }
  if (!Array.isArray(documentation)) {
    return ''
  }
  return documentation
    .map((part) => (typeof part?.text === 'string' ? part.text : ''))
    .join('')
    .trim()
}

/**
 * The text of a diagnostic the compiler reported.
 *
 * @param {object} compiler - the loaded compiler.
 * @param {object} diagnostic - the diagnostic.
 * @returns {string} the text.
 */
function diagnosticText(compiler, diagnostic) {
  if (typeof compiler.flattenDiagnosticMessageText === 'function') {
    return compiler.flattenDiagnosticMessageText(diagnostic.messageText, ' ')
  }
  return String(diagnostic.messageText ?? '')
}

/**
 * The name the compiler knows a file by.
 *
 * @param {string} fileName - the file.
 * @returns {string} the name.
 */
function normalizedName(fileName) {
  return String(fileName).replace(/\\/g, '/')
}

/**
 * A number inside the bounds it is given.
 *
 * @param {number} value - the number.
 * @param {number} lowest - the lowest number allowed.
 * @param {number} highest - the highest number allowed.
 * @returns {number} the number.
 */
function clampInteger(value, lowest, highest) {
  const number = Number.isFinite(value) ? Math.trunc(value) : lowest
  if (number < lowest) {
    return lowest
  }
  if (number > highest) {
    return highest
  }
  return number
}

/**
 * A failure that says what went wrong.
 *
 * @param {string} message - the message.
 * @param {string} code - the code the seam shows.
 * @returns {Error} the failure.
 */
function namedFailure(message, code) {
  const error = new Error(message)
  error.code = code
  return error
}
