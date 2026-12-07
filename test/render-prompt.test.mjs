// The composed prompts: what the plugin assembles for the Coordinator and for
// a worker.
//
// The bundle ships the user's own text: the global execution policy
// (prompt-overlay.md), the delegation briefing (swarm-prompt.md) and the
// role-methods skill (skills/swarm-engineering/swarm-engineering.md).  The
// plugin composes a VIEW of those files at prompt assembly time:
//
//   - the Coordinator gets the whole policy, then the whole briefing;
//   - a worker gets the policy up to (excluding) the section the bundle cuts
//     at, then the numbering note that says which document each number belongs
//     to, then the skill's sections 8, 12 and 13.
//
// Both views are rendered by renderPrompt(), so the live capability block is
// appended to the view.  No shipped file carries a gating marker any more, so
// nothing is dropped from a view: that is checked here against a minimal host,
// and the gate engine itself is proved on synthetic text in the gating suite.
//
// The inputs are the real files on disk: a shipped file that changes under
// this suite is a change the composition has to survive.
import { copyFileSync, cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import * as bundle from '../index.js'
import { ModelContext } from './lib/cordis-model.mjs'

/**
 * Read one file of the bundle.
 * @param {string} relative - path relative to the bundle root.
 * @returns {string} the file content.
 */
const read = (relative) => readFileSync(fileURLToPath(new URL(`../${relative}`, import.meta.url)), 'utf8')

const overlay = read('prompt-overlay.md')
const brief = read('swarm-prompt.md')
const skill = read('skills/swarm-engineering/swarm-engineering.md')
const notice = read('craft/craft-notice.md')

/**
 * Every surface this host offers, so the capability block lists them all.
 * The list also carries every surface the live capability block probes, so a
 * full host prints no absent line.
 */
const ALL = [
  'subagent', 'subagent_fork', 'workflow', 'spawn_teammate', 'send_message', 'interrupt_agent',
  'list_agents', 'list_subagent_models', 'wait_agent', 'team_task_create', 'team_task_get', 'team_task_list',
  'team_task_update', 'create_goal', 'get_goal', 'update_goal', 'todo_write',
  'ask_user_question', 'schedule_create', 'schedule_list', 'schedule_update', 'schedule_delete',
  'job_output', 'job_kill', 'job_list', 'skill',
  // The plugin registers these four itself, so a live host has them in the
  // registry the moment the bundle is applied.
  'swarm_worktree', 'swarm_task', 'swarm_graph', 'swarm_child',
]
/** A host that offers almost nothing: one delegation surface and the ledger. */
const MINIMAL = ['subagent', 'todo_write']

let failures = 0
let checks = 0
/**
 * Record one check. A missing export is a failure of this suite, not a crash.
 * @param {string} label - what the check proves.
 * @param {Function} fn - returns true when the check holds.
 */
const check = (label, fn) => {
  checks += 1
  let ok
  try {
    ok = fn() === true
  } catch (error) {
    failures += 1
    console.log(`FAIL  ${label} -> ${error.message}`)
    return
  }
  if (!ok) { failures += 1; console.log(`FAIL  ${label}`) } else { console.log(`ok    ${label}`) }
}

/**
 * Call one of the bundle's exported helpers.
 * @param {string} name - the exported name.
 * @param {...any} args - the arguments to pass.
 * @returns {any} what the helper returns.
 */
const call = (name, ...args) => {
  const fn = bundle[name]
  if (typeof fn !== 'function') throw new Error(`the bundle does not export ${name}`)
  return fn(...args)
}

/**
 * Compose the Coordinator view.
 * @param {string[]} names - the probed tool names, or undefined for no probe.
 * @param {object} options - the render options.
 * @returns {string} the composed prompt.
 */
const coordinator = (names, options = {}) =>
  call('composeCoordinatorPrompt', { overlay, brief, notice, names, options })

/**
 * Compose the worker view.
 * @param {string[]} names - the probed tool names, or undefined for no probe.
 * @param {object} options - the render options.
 * @returns {string} the composed prompt.
 */
const worker = (names, options = {}) =>
  call('composeWorkerPrompt', { overlay, skill, notice, names, options })

const coord = coordinator(ALL)
const work = worker(ALL)

// The craft guidance arrives with the request, and the prompt says so: the
// passage tells a lane that the guidance is coming and how to ask for a
// section by its address. It carries no heading, so the view keeps the
// sections it has.
const noticeText = notice.trim()
check('the coordinator view carries the craft notice', () => coord.includes(noticeText))
check('the worker view carries the craft notice', () => work.includes(noticeText))
check('the craft notice carries no heading', () => !/^#{1,6}\s+/m.test(notice))
check('the craft notice comes before the capability block', () =>
  coord.indexOf(noticeText) < coord.indexOf('Host capabilities'))

// --- the host the bundle is applied to ---------------------------------------
// The registered skill and the `/swarm` output are not composed by a helper
// the bundle exports: they are what the plugin registers when it is applied.
// So the bundle is applied here, to a small model of the host's services, and
// the registrations it makes are captured. A change to the bundle that drops
// the method from either registration is what these captures notice.
const skillRegistrations = []
const commandRegistrations = []
const host = new ModelContext()
host.provide('systemPrompt', { section: () => () => {} })
host.provide('agents', { list: () => [], get: () => undefined, roots: () => [], isOwnedBy: () => false })
host.provide('skills', { register: (definition) => { skillRegistrations.push(definition); return () => {} } })
host.provide('tools', { register: () => () => {}, schemas: () => ALL.map((name) => ({ name })) })
host.provide('commands', { register: (definition) => { commandRegistrations.push(definition); return () => {} } })
host.plugin({ inject: bundle.inject, apply: bundle.apply })

/** The skill the plugin registered: the file's own body. */
const registeredSkill = skillRegistrations[0]
/** The `/swarm` command the plugin registered. */
const swarmCommand = commandRegistrations.find((definition) => definition.name === 'swarm')
/** What `/swarm` prints on this host. */
const swarmOutput = swarmCommand === undefined ? '' : String(swarmCommand.handler({ agent: { id: 'a1' } }).text)

// --- the craft files ---------------------------------------------------------
// The craft guidance is files the bundle ships, not text it composes.  The
// role-methods skill names them, the host registers each one as a skill of its
// own, and the `/swarm` output names the path a lane reads them at.  A lane
// that is told to read a file at a path that is not there has nothing to read,
// so the paths are checked against the files that ship.
const CRAFT = [
  { key: 'shared', path: 'swarm-engineering/shared.md', name: 'shared.md' },
  { key: 'developer', path: 'swarm-engineering/developer.md', name: 'developer.md' },
  { key: 'tester', path: 'swarm-engineering/tester.md', name: 'tester.md' },
  { key: 'reviewer', path: 'swarm-engineering/reviewer.md', name: 'reviewer.md' },
  { key: 'python', path: 'swarm-engineering/languages/python.md', name: 'python.md' },
  { key: 'java', path: 'swarm-engineering/languages/java.md', name: 'java.md' },
  { key: 'go', path: 'swarm-engineering/languages/go.md', name: 'go.md' },
  { key: 'typescript', path: 'swarm-engineering/languages/typescript.md', name: 'typescript.md' },
  { key: 'rust', path: 'swarm-engineering/languages/rust.md', name: 'rust.md' },
]
/**
 * The path of a craft file, the way the plugin resolves it.
 * @param {object} craft - one entry of CRAFT.
 * @returns {string} the absolute path.
 */
const craftPath = (craft) => fileURLToPath(new URL(`../skills/${craft.path}`, import.meta.url))
/**
 * The lines of a text that name a craft file by an absolute path.
 * @param {string} text - the text to scan.
 * @param {string} name - the file name to look for.
 * @returns {string[]} the matching lines.
 */
const craftPathLines = (text, name) => text.split(/\r?\n/).filter((line) => {
  // A path in prose is often wrapped in backticks and closed with a full
  // stop; the line still names the file. The path has to be absolute: a
  // drive letter, or a leading slash, at the start of the path and not in
  // the middle of a relative one.
  const trimmed = line.trim().replace(/[.`'"]+$/u, '')
  return trimmed.endsWith(name) && /(?<![^\s`'"])(?:[A-Za-z]:[\\/]|\/)[^\s`'"]*$/.test(trimmed)
})

// --- The sections a composed view is made of --------------------------------
// A view is a composition of files, and the only way to know whether it still
// carries them is to compare it with the files it is composed from. The
// expectation is derived from those files — the policy, the briefing, the
// skill sections the bundle names — so a view that loses a section of any of
// them fails here.
//
// Pinning endpoints does not: a policy truncated to its last two sections
// still has both of the old endpoints, so the old checks passed. The shape of
// the policy is therefore read from the bundle's own cut, which says which
// section stays with the Coordinator.

/**
 * The headings of a text, in the order they appear.
 * @param {string} text - the text to read.
 * @returns {string[]} the heading titles.
 */
const headings = (text) => text
  .split(/\r?\n/)
  .map((line) => /^#{1,6}\s+(.+?)\s*$/u.exec(line))
  .filter((match) => match !== null)
  .map((match) => match[1])

/**
 * The number a section title starts with.
 * @param {string} title - a heading title.
 * @returns {number|null} the leading number, or null when the title has none.
 */
const sectionNumber = (title) => {
  const match = /^(\d+(?:\.\d+)*)/u.exec(title)
  return match === null ? null : Number(match[1].split('.')[0])
}

/**
 * The number the bundle cuts the policy at.
 * @returns {number} the section number of the cut.
 */
const cutNumber = () => sectionNumber(bundle.WORKER_OVERLAY_CUT)

/**
 * The title of the section the bundle cuts the policy at.
 * @returns {string} the title, with its number.
 */
const cutTitle = () => bundle.WORKER_OVERLAY_CUT

/**
 * The headings of the policy a worker gets: the policy up to the bundle's cut.
 * @returns {string[]} the heading titles.
 */
const workerPolicyHeadings = () => {
  const cut = cutNumber()
  const kept = []
  for (const title of headings(overlay)) {
    const number = sectionNumber(title)
    if (number !== null && number >= cut) break
    kept.push(title)
  }
  return kept
}

/**
 * Where a heading sits in a text.
 * @param {string} text - the text to read.
 * @param {string} title - the heading title.
 * @returns {number} the offset of the heading, or -1 when it is not there.
 */
const headingAt = (text, title) => {
  const lines = text.split(/\r?\n/)
  const index = lines.findIndex((line) => {
    const match = /^#{1,6}\s+(.+?)\s*$/u.exec(line)
    return match !== null && match[1] === title
  })
  if (index === -1) return -1
  return lines.slice(0, index).join('\n').length
}

/**
 * The first line of the brief that carries its text.
 * @returns {string} the line.
 */
const briefAnchor = () => {
  const lines = brief.split(/\r?\n/)
  let inComment = false
  for (const line of lines) {
    if (line.startsWith('<!--')) { inComment = true; continue }
    if (inComment) { if (line.includes('-->')) inComment = false; continue }
    if (line.trim() === '') continue
    return line
  }
  throw new Error('the brief carries no text')
}

/**
 * The text of the brief without its comments: what the Coordinator reads.
 * @returns {string} the brief's own text.
 */
const briefBody = () => brief.replace(/<!--[\s\S]*?-->/g, '').trim()

/**
 * Compare the sections of a composed view with the sections it is composed from.
 * @param {string} view - the composed prompt.
 * @param {Set<string>} expected - the sections the source files carry.
 * @returns {string} the difference, empty when the view carries exactly them.
 */
const sectionDiff = (view, expected) => {
  const actual = new Set(headings(view))
  const missing = [...expected].filter((title) => !actual.has(title))
  const extra = [...actual].filter((title) => !expected.has(title))
  return [
    ...missing.map((title) => `missing: ${title}`),
    ...extra.map((title) => `unexpected: ${title}`),
  ].join(' | ')
}

const CAPABILITY_HEADING = 'Host capabilities — probed live'

const expectedCoordinatorSections = new Set([
  ...headings(overlay),
  ...headings(brief),
  CAPABILITY_HEADING,
])

// The skill's sections are numbered on their own, so a worker's prompt carries
// a policy section 8 and a skill section 8. The bundle labels the skill's
// heading with the document it belongs to, so the expectation is derived the
// same way the view is built rather than written out a second time.
const labelledSkillHeadings = (title) => {
  const section = call('extractSection', skill, title)
  if (section === null) throw new Error(`the skill has no section "${title}"`)
  return headings(call('labelSkillSection', section))
}

/**
 * The title a section of the shipped policy carries.
 * @param {string} number - the section number.
 * @returns {string} the title, without its number.
 */
const policySectionTitle = (number) => {
  const found = headings(overlay).find((title) => title.startsWith(`${number}. `))
  if (found === undefined) throw new Error(`the policy has no section ${number}`)
  return found.replace(`${number}. `, '')
}

/**
 * The number a section title carries.
 * @param {string} title - the section title.
 * @returns {string} the number.
 */
const sectionNumberOf = (title) => title.split('.')[0]

const expectedWorkerSections = new Set([
  ...workerPolicyHeadings(),
  ...bundle.WORKER_SKILL_SECTIONS.flatMap((title) => labelledSkillHeadings(title)),
  CAPABILITY_HEADING,
])

// The numbering note is the line that tells a worker which document each
// number belongs to. It is generated by the bundle, so its wording is the
// bundle's own; what the check names is the statement it makes.
const NUMBERING_NOTE = 'the swarm-engineering skill\'s own sections'

// --- 1. The Coordinator view ------------------------------------------------
check('coordinator: the view carries exactly the sections of the files it is composed from', () => {
  const diff = sectionDiff(coord, expectedCoordinatorSections)
  if (diff !== '') throw new Error(diff)
  return true
})
check('coordinator: the view carries the whole policy', () => {
  const missing = headings(overlay).filter((title) => !headings(coord).includes(title))
  if (missing.length > 0) throw new Error(`the policy is missing ${missing.join(', ')}`)
  return true
})
check('coordinator: the view carries the whole briefing', () => {
  if (!coord.includes(briefBody())) throw new Error('the briefing is not in the view')
  return true
})
check('coordinator: the policy comes first, then the briefing', () => {
  const policyAt = headingAt(coord, headings(overlay)[0])
  const briefAt = coord.indexOf(briefAnchor())
  return policyAt >= 0 && briefAt > policyAt
})
check('coordinator: the numbering note of a worker is not in the coordinator view', () =>
  !coord.includes(NUMBERING_NOTE))
check('coordinator: a note handed to the composition is not composed', () => {
  const handed = coordinator(ALL, { note: '# A note that was handed in\n' })
  if (handed.includes('A note that was handed in')) {
    throw new Error('the composition takes a note and puts it in the view')
  }
  return true
})

// --- 2. The worker view -----------------------------------------------------
check('worker: the view carries exactly the sections of the files it is composed from', () => {
  const diff = sectionDiff(work, expectedWorkerSections)
  if (diff !== '') throw new Error(diff)
  return true
})
check('worker: no section of the policy at or beyond the cut is in the view', () => {
  const cut = cutNumber()
  const leaked = headings(overlay)
    .filter((title) => {
      const number = sectionNumber(title)
      return number !== null && number >= cut
    })
    .filter((title) => headings(work).includes(title))
  if (leaked.length > 0) throw new Error(`the view carries ${leaked.join(', ')}`)
  return true
})
check('worker: the section that stays with the Coordinator is not in the view', () => {
  if (headings(work).includes(cutTitle())) {
    throw new Error(`section "${cutTitle()}" belongs to the Coordinator`)
  }
  return true
})
// The cut is the bundle's own definition, so a check derived from it cannot
// catch a cut that moved: the view and the expectation would move with it.
// The policy's own structure is the independent anchor — the Coordinator's
// manual is the policy's last top-level section, and a worker never gets it.
check('worker: the cut is the policy\'s last top-level section', () => {
  const topLevel = headings(overlay).filter((title) => {
    const match = /^(\d+(?:\.\d+)*)\.\s/u.exec(title)
    return match !== null && !match[1].includes('.')
  })
  if (topLevel.length === 0) throw new Error('the policy has no top-level section')
  const last = topLevel.at(-1)
  if (last !== cutTitle()) {
    throw new Error(`the bundle cuts at "${cutTitle()}", but the policy's last top-level section is "${last}"`)
  }
  return true
})
check('worker: the assignment contract body is in it', () => work.includes('Each worker must understand the assignment before execution'))
check('worker: the matching section body is in it', () => work.includes('Two checks: does the check discriminate'))
check('worker: the handover section body is in it', () => work.includes('.swarm/requirements/<work-item>.md'))
check('worker: the skill sections come in the order the bundle names them', () => {
  const positions = bundle.WORKER_SKILL_SECTIONS.map((title) => work.indexOf(`## ${labelledSkillHeadings(title)[0]}`))
  return positions.every((position) => position >= 0) &&
    positions.every((position, index) => index === 0 || position > positions[index - 1])
})
check('worker: the policy comes first, then the numbering note, then the skill sections', () => {
  const policyAt = headingAt(work, headings(overlay)[0])
  const noteAt = work.indexOf(NUMBERING_NOTE)
  const skillAt = headingAt(work, labelledSkillHeadings(bundle.WORKER_SKILL_SECTIONS[0])[0])
  return policyAt >= 0 && noteAt > policyAt && skillAt > noteAt
})

// The policy and the skill number their sections independently, so a worker's
// prompt carries a policy section 8 and a skill section 8, and the skill's
// section 12 follows a policy whose own section 12 never reached the worker.
// A number that names two sections is only usable when the view says which
// document each number belongs to: the skill's headings carry the document,
// and the numbering note names both numbers in words.
check('worker: every skill section heading names the document it belongs to', () =>
  bundle.WORKER_SKILL_SECTIONS.every((title) => {
    const heading = labelledSkillHeadings(title)[0]
    return heading.startsWith('Skill §') && work.includes(`## ${heading}`)
  }))
check('worker: the policy headings keep their own numbers', () =>
  work.includes(`## 8. ${policySectionTitle(8)}`) &&
  !work.includes(`## Skill §8. ${policySectionTitle(8)}`))
check('worker: a number that names two sections names the document of each', () => {
  const shared = bundle.WORKER_SKILL_SECTIONS
    .map((title) => sectionNumberOf(title))
    .filter((number) => headings(overlay).some((title) => title.startsWith(`${number}. `)))
  return shared.length > 0 && shared.every((number) => work.includes(policySectionTitle(number)))
})
check('worker: the numbering note names the skill sections it labels', () =>
  bundle.WORKER_SKILL_SECTIONS.every((title) => {
    const number = sectionNumberOf(title)
    const name = title.replace(`${number}. `, '')
    return work.includes(`skill §${number} (${name})`)
  }))
check('worker: the numbering note says where the policy stops', () => {
  const cut = bundle.WORKER_OVERLAY_CUT
  const number = sectionNumberOf(cut)
  return work.includes(`it stops before section ${number} (${cut.replace(`${number}. `, '')})`)
})
check('worker: a note handed to the composition is not composed', () => {
  const handed = worker(ALL, { note: '# A note that was handed in\n' })
  if (handed.includes('A note that was handed in')) {
    throw new Error('the composition takes a note and puts it in the view')
  }
  return true
})

// The Coordinator-only prose of the policy does not reach a worker. The bundle
// cuts the policy at the section that stays with the Coordinator, so every
// line from that heading onward is the Coordinator's. A line of it that the
// worker's own skill sections do not carry is Coordinator-only prose, and the
// worker view must not contain it: the heading can stay out of the view while
// its body leaks in, and only the body tells the difference. The passages are
// derived from the shipped policy file rather than written here, so the rule
// keeps holding when the wording changes.

/**
 * A text folded into one line: every run of whitespace becomes one space, so a
 * passage is compared with a view as it is rendered.
 * @param {string} text - the text to fold.
 * @returns {string} the folded text.
 */
const foldSpaces = (text) => text.replace(/\s+/gu, ' ').trim()

/**
 * The Coordinator-only region of the policy: the text from the heading the
 * bundle cuts at to the end of the file.
 * @returns {string} the region.
 */
const coordinatorPolicyRegion = () => {
  const cut = cutNumber()
  const lines = overlay.split(/\r?\n/)
  const index = lines.findIndex((line) => {
    const match = /^#{1,6}\s+(.+?)\s*$/u.exec(line)
    return match !== null && sectionNumber(match[1]) === cut
  })
  if (index === -1) throw new Error(`the policy has no section ${cut}`)
  return lines.slice(index).join('\n')
}

/**
 * The prose lines of a region.
 *
 * A heading, a comment and a table rule are structure rather than prose, and a
 * line that carries less than a clause is too short to be distinctive.
 * @param {string} region - the region to read.
 * @returns {string[]} the prose lines, trimmed.
 */
const proseLines = (region) => region.split(/\r?\n/)
  .map((line) => line.trim())
  .filter((line) => {
    if (line === '' || line.startsWith('#') || line.startsWith('<!--')) return false
    if (!/[A-Za-z]/u.test(line)) return false
    if (line.split(/\s+/u).length < 3) return false
    return foldSpaces(line).length >= 24
  })

/**
 * The text a worker legitimately reads besides the policy: the skill sections
 * the bundle hands a worker.
 * @returns {string} the text.
 */
const workerOwnedText = () => [
  ...bundle.WORKER_SKILL_SECTIONS.map((title) => call('extractSection', skill, title) ?? ''),
].join('\n')

/**
 * The Coordinator-only passages of the policy: the prose of the region the
 * bundle cuts at, minus the passages the worker's own skill sections carry.
 * @returns {string[]} the passages, folded to one line each.
 */
const coordinatorOnlyPassages = (() => {
  const owned = foldSpaces(workerOwnedText())
  const seen = new Set()
  const passages = []
  for (const line of proseLines(coordinatorPolicyRegion())) {
    const passage = foldSpaces(line)
    if (owned.includes(passage)) continue
    if (seen.has(passage)) continue
    seen.add(passage)
    passages.push(passage)
  }
  return passages
})()

/**
 * The Coordinator-only passages a view carries.
 * @param {string} view - the composed prompt.
 * @returns {string[]} the passages, in the order the policy lists them.
 */
const passagesIn = (view) => {
  const text = foldSpaces(view)
  return coordinatorOnlyPassages.filter((passage) => text.includes(passage))
}

for (const [label, view] of [['the full-host view', work], ['the minimal-host view', worker(MINIMAL)]]) {
  check(`worker: no Coordinator-only prose reaches ${label} (${coordinatorOnlyPassages.length} passages inspected)`, () => {
    // The check has to be able to fail: a view that carries one of the
    // Coordinator-only passages has to be reported, so the probe below puts one
    // into a copy of the view and the check has to notice it.
    if (coordinatorOnlyPassages.length === 0) {
      throw new Error('the policy carries no Coordinator-only prose to look for')
    }
    if (passagesIn(`${view}\n${coordinatorOnlyPassages[0]}`).length === 0) {
      throw new Error('the check does not notice Coordinator-only prose in a view')
    }
    const leaked = passagesIn(view)
    if (leaked.length > 0) {
      throw new Error(`the view carries ${leaked.length} Coordinator-only passage(s): ${leaked.map((passage) => `"${passage.slice(0, 110)}"`).join(' | ')}`)
    }
    return true
  })
}

// --- 3. The capability block ------------------------------------------------
// No shipped file carries the capability marker any more, so the block is
// appended to the view. It is still the block of this host's registry, so it
// still lists the surfaces this session can call and the ones it cannot.
const coordMin = coordinator(MINIMAL)
const workMin = worker(MINIMAL)

/**
 * The part of a view that is not the capability block.
 * @param {string} view - the composed prompt.
 * @returns {string} the view without the block.
 */
const withoutCapabilities = (view) => view.split('## Host capabilities')[0]

check('capabilities: the block appears exactly once in the coordinator view', () =>
  coord.split('## Host capabilities').length - 1 === 1)
check('capabilities: the block appears exactly once in the worker view', () =>
  work.split('## Host capabilities').length - 1 === 1)
check('capabilities: the block closes the coordinator view', () =>
  headings(coord).at(-1) === CAPABILITY_HEADING)
check('capabilities: the block closes the worker view', () =>
  headings(work).at(-1) === CAPABILITY_HEADING)
check('a minimal host gets the whole policy: no shipped file gates a bullet any more', () => {
  if (withoutCapabilities(coordMin) !== withoutCapabilities(coord)) {
    throw new Error('the bundle still drops something from the policy on a minimal host')
  }
  return true
})
check('a minimal host gets the whole worker view: no shipped file gates a bullet any more', () => {
  if (withoutCapabilities(workMin) !== withoutCapabilities(work)) {
    throw new Error('the bundle still drops something from the worker view on a minimal host')
  }
  return true
})

// --- 4. The absent-tool line follows the probe ------------------------------
/**
 * The line the capability block prints about the surfaces this host lacks.
 * @param {string} text - a composed prompt.
 * @returns {string} the absent line, or an empty string.
 */
const absentLine = (text) =>
  text.split('\n').find((line) => line.startsWith('- **Absent in this session:**')) ?? ''

check('gating: a minimal host prints the absent-tool line', () => absentLine(coordMin) !== '')
check('gating: the absent-tool line names a withheld surface', () =>
  absentLine(coordMin).includes('`subagent_fork`'))
check('gating: the absent-tool line does not name a present surface', () =>
  !absentLine(coordMin).includes('`todo_write`'))
check('gating: a full host prints no absent-tool line', () => absentLine(coord) === '')

// --- 5. No plugin mechanics survive in either view --------------------------
check('gating: no plugin marker survives in the coordinator view', () =>
  !coord.includes('<!-- swarm:') && !coordMin.includes('<!-- swarm:'))
check('gating: no plugin marker survives in the worker view', () =>
  !work.includes('<!-- swarm:') && !workMin.includes('<!-- swarm:'))
check('gating: no gating fragment survives in the coordinator view', () =>
  !coord.includes('swarm:requires') && !coordMin.includes('swarm:requires'))
check('gating: no gating fragment survives in the worker view', () =>
  !work.includes('swarm:requires') && !workMin.includes('swarm:requires'))

// --- 6. The /swarm line follows the command registry ------------------------
const coordCmd = coordinator(ALL, { command: true })
const workCmd = worker(ALL, { command: true })
check('command: the coordinator view carries the /swarm line', () => coordCmd.includes('`/swarm`**'))
check('command: the worker view carries the /swarm line', () => workCmd.includes('`/swarm`**'))
check('command: the coordinator view hides the /swarm line by default', () => !coord.includes('`/swarm`**'))
check('command: the worker view hides the /swarm line by default', () => !work.includes('`/swarm`**'))

// --- 7. Idempotence and the not-probed variant ------------------------------
check('idempotent: the coordinator view composes to the same bytes twice', () =>
  coordinator(ALL) === coord)
check('idempotent: the worker view composes to the same bytes twice', () => worker(ALL) === work)
const coordRaw = coordinator(undefined)
check('not probed: the coordinator view says the registry was not probed', () =>
  coordRaw.includes('## Host capabilities — not probed'))
check('not probed: the coordinator view keeps the whole policy', () =>
  withoutCapabilities(coordRaw) === withoutCapabilities(coord))
check('not probed: the worker view says the registry was not probed', () =>
  worker(undefined).includes('## Host capabilities — not probed'))

// --- 8. A missing skill section is reported, not silently dropped ------------
const thinSkill = [
  '## 8. Assignment and Reporting Contract',
  '',
  'Contract body.',
  '',
  '## 12. Requirement Matching',
  '',
  'Matching body.',
  '',
].join('\n')
const thin = call('composeWorkerPrompt', { overlay, skill: thinSkill, names: ALL, options: {} })
check('missing section: the composition still returns text', () => typeof thin === 'string' && thin.length > 0)
check('missing section: the sections that are present are kept', () =>
  thin.includes(call('labelSkillSection', '## 8. Assignment and Reporting Contract')) &&
  thin.includes(call('labelSkillSection', '## 12. Requirement Matching')))
check('missing section: the missing section is named in the result', () => thin.includes('Requirement Handover'))

// --- 9. The craft skills are registered and reachable ------------------------
// Each craft file is registered with the host as a skill of its own, so a lane
// asks for the craft by name instead of by path. The role-methods skill names
// them, so a lane that is told to load a craft can find its name, and the
// `/swarm` output names the path the file ships at.
const CRAFT_SKILLS = [
  'swarm-craft-shared', 'swarm-craft-developer', 'swarm-craft-tester',
  'swarm-craft-reviewer', 'swarm-craft-python', 'swarm-craft-java',
  'swarm-craft-go', 'swarm-craft-typescript', 'swarm-craft-rust',
]
check('craft: the registered skill names the craft skills', () =>
  registeredSkill !== undefined && CRAFT_SKILLS.every((name) => registeredSkill.content.includes(name)))
check('craft: the host registers every craft skill under the name the skill file names', () =>
  CRAFT_SKILLS.every((name) => skillRegistrations.some((registration) => registration.name === name)))
for (const craft of CRAFT) {
  check(`craft: the /swarm output names ${craft.name} by its resolved path`, () =>
    swarmOutput.includes(craftPath(craft)))
  check(`craft: the resolved path of ${craft.name} is a file that exists`, () =>
    existsSync(craftPath(craft)))
}

// A craft file that is not in the bundle yields a notice that names it, not a
// path that opens nothing. The bundle is copied to a temporary directory
// without the craft files, so the copy resolves its own skills directory, and
// the `/swarm` output of that copy is what names them.
const sandbox = mkdtempSync(join(tmpdir(), 'swarm-craft-missing-'))
copyFileSync(fileURLToPath(new URL('../index.js', import.meta.url)), join(sandbox, 'swarm-bundle.mjs'))
// The injection module travels with the bundle; the craft SKILLS do not, which
// is what this sandbox is about.
cpSync(fileURLToPath(new URL('../craft', import.meta.url)), join(sandbox, 'craft'), { recursive: true })
const missingBundle = await import(pathToFileURL(join(sandbox, 'swarm-bundle.mjs')).href)
const missingCommands = []
const missingHost = new ModelContext()
missingHost.provide('systemPrompt', { section: () => () => {} })
missingHost.provide('agents', { list: () => [], get: () => undefined, roots: () => [], isOwnedBy: () => false })
missingHost.provide('skills', { register: () => () => {} })
missingHost.provide('tools', { register: () => () => {}, schemas: () => ALL.map((name) => ({ name })) })
missingHost.provide('commands', { register: (definition) => { missingCommands.push(definition); return () => {} } })
missingHost.plugin({ inject: missingBundle.inject, apply: missingBundle.apply })
const missingCommand = missingCommands.find((definition) => definition.name === 'swarm')
const missingOutput = missingCommand === undefined ? '' : String(missingCommand.handler({ agent: { id: 'a1' } }).text)
rmSync(sandbox, { recursive: true, force: true })
/**
 * The notice a missing craft file yields.
 *
 * The notice names the file by its path inside the bundle, so a reader can
 * see both which file is missing and where it belongs.
 * @param {object} craft - one entry of CRAFT.
 * @returns {string} the notice, exactly as the bundle writes it.
 */
const missingNotice = (craft) => `**the file \`skills/${craft.path}\` is missing from this bundle**`
check('craft: a missing craft file yields a notice that names it', () =>
  CRAFT.every((craft) => missingOutput.includes(missingNotice(craft))))
check('craft: a missing craft file yields no path', () =>
  CRAFT.every((craft) => !missingOutput.includes(craftPath(craft)) &&
    craftPathLines(missingOutput, craft.name).length === 0))

// --- 10. A CRLF checkout composes the same way -------------------------------
// The shipped files are text, and a checkout can hold them with CRLF endings.
// A heading line that ends in CR is still a heading: the worker's sections are
// cut by heading, and a heading the bundle cannot see is a section the bundle
// no longer has — the worker is then told to read a section that is not there.
const crlf = (text) => text.replace(/\r?\n/g, '\r\n')
// The expected heading comes from the bundle's own labelling of the same CRLF
// text, so the check states what the view must carry without a second copy of
// the label format.
const crlfHeading = (title) => call('labelSkillSection', crlf(`## ${title}`))
const crlfSkill = crlf(skill)
const crlfOverlay = crlf(overlay)
const crlfWorker = call('composeWorkerPrompt', { overlay: crlfOverlay, skill: crlfSkill, notice: crlf(notice), names: ALL, options: {} })

check('crlf: the worker view keeps the requirement handover section', () =>
  crlfWorker.includes(crlfHeading('13. Requirement Handover')))
check('crlf: the worker view keeps the assignment contract section', () =>
  crlfWorker.includes(crlfHeading('8. Assignment and Reporting Contract')))
check('crlf: the worker view keeps the requirement matching section', () =>
  crlfWorker.includes(crlfHeading('12. Requirement Matching')))
check('crlf: the worker view still cuts the orchestration section', () =>
  !crlfWorker.includes('## 12. Swarm Orchestration'))
check('crlf: the worker view leaves no plugin marker', () => !crlfWorker.includes('<!-- swarm:'))
check('crlf: no section is reported missing', () =>
  !crlfWorker.includes('no longer contains the section'))
check('crlf: the worker view carries the same sections as the LF checkout', () => {
  const diff = sectionDiff(crlfWorker, expectedWorkerSections)
  if (diff !== '') throw new Error(diff)
  return true
})

// The gate itself, on a CRLF line: a bullet whose marker names a tool this
// host has stays, a bullet that names a tool it does not have goes, and the
// plain line next to it stays either way. The marker is synthetic, because no
// shipped file carries one any more — but the engine that reads it still has
// to work.
const gatedText = [
  '# A synthetic document',
  '',
  '- the plain neighbour survives',
  '- needs the tool <!-- swarm:requires spawn_teammate -->',
  '',
].join('\r\n')
const gateWith = call('renderPrompt', gatedText, ALL, {})
const gateWithout = call('renderPrompt', gatedText, ALL.filter((name) => name !== 'spawn_teammate'), {})
check('gate: the bullet whose tool this host has is kept', () => gateWith.includes('needs the tool'))
check('gate: the bullet whose tool this host lacks is dropped', () => !gateWithout.includes('needs the tool'))
check('gate: the plain neighbour survives either way', () =>
  gateWith.includes('the plain neighbour survives') && gateWithout.includes('the plain neighbour survives'))
check('gate: the marker itself never reaches the view', () =>
  !gateWith.includes('<!-- swarm:') && !gateWithout.includes('<!-- swarm:'))

// --- 11. The views name no Jcode surface ------------------------------------
// The shipped text names Jcode commands, settings, flags and config paths.
// This host has none of them, so a view that names one sends a lane after a
// surface that does not exist here.
const SURFACE_PATTERNS = [
  /`(?:swarm|jcode)(?: [a-z][a-z_-]*)+`/gu,
  /`\[agents\] [a-z_]+`/gu,
  /`agents\.[a-z_]+`/gu,
  /`\[(?:auto)?(?:review|judge)\] enabled`/gu,
  /(?:~|\.)\/\.jcode\/[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*/gu,
]
/**
 * Every Jcode surface a text names.
 * @param {string} text - the text to scan.
 * @returns {string[]} the distinct surface names.
 */
const jcodeSurfaces = (text) => [...new Set(SURFACE_PATTERNS.flatMap((pattern) =>
  [...text.matchAll(pattern)].map((match) => match[0].replace(/`/g, ''))))]

check('R2 the coordinator view names no Jcode surface', () => jcodeSurfaces(coord).length === 0)
check('R2 the worker view names no Jcode surface', () => jcodeSurfaces(work).length === 0)
check('R2 the registered skill names no Jcode surface', () =>
  registeredSkill !== undefined && jcodeSurfaces(registeredSkill.content).length === 0)

// --- 12. The shipped policy names no Jcode surface ---------------------------
// The canonical text names the `swarm` tool, the settings around it and the
// Jcode CLI. The adapted text names this host's surfaces instead, so a Jcode
// token left in the shipped policy is a passage that was never adapted.
const JCODE_TOKENS = [
  /\bJcode\b/,
  /\bjcode\b/,
  /`swarm (?:await_members|list_models|list|message|stop|summary|spawn|launch)`/,
  /\/(?:auto)?(?:review|judge)\b/,
  /`\[agents\]/,
  /~?\/\.jcode\//,
  /scratch\//,
  /\btodo lane\b/,
  /`details`/,
  /\broot session\b/,
  /\bforce\b/,
]
for (const [name, text] of [['prompt-overlay.md', overlay], ['swarm-prompt.md', brief], ['swarm-engineering.md', skill]]) {
  const hit = JCODE_TOKENS.find((pattern) => pattern.test(text))
  check(`R6 ${name} names no Jcode surface`, () => hit === undefined)
}

console.log(`SUITE CHECKS: ${checks}`)
console.log(failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`)
process.exit(failures === 0 ? 0 : 1)
