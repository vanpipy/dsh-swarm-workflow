/**
 * derive.mjs — the derivation rules of the swarm task graph.
 *
 * ONE copy of the rules lives here. The prototype under `.agents/graph/` is a
 * thin wrapper around this module (see `.agents/designs/swarm-graph-tool-contract.md`
 * §1 and §2.1): a shipped tool cannot depend on a directory the user can
 * delete with one `git clean -fd`, so the rules moved into the package and the
 * workspace root became an argument.
 *
 * Contract
 *   deriveGraph({ root, board }) -> { nodes, edges, meta, schema, counts, board, findings }
 *
 *   root   absolute path of the workspace root that holds `.agents/`.
 *   board  { capturedAt, tasks: [{ id, subject, text, status, blockedBy, writeScopes }] },
 *          or null — "no board": the derivation runs on the artefacts alone and
 *          says so in `meta`.
 *
 * The function is PURE: it reads files, it never writes a file and it never
 * prints. Every node and edge carries `derived.{rule, source, line}`, so any
 * element can be walked back to the artefact it came from.
 *
 * No dependencies: plain `node`, ESM, node >= 18.
 */

import fs from 'node:fs';
import path from 'node:path';

/* ------------------------------------------------------------------ *
 * Rules — every node and edge carries the id of the rule that made it.
 * ------------------------------------------------------------------ */
const RULES = {
  'R-REQ-BLOCK': 'Requirement block: heading (or plain id line, or indented paragraph) that opens a requirement; id taken from the heading token, body split into requirement/check/source fields.',
  'R-REQ-FIELD': 'Field split inside a requirement block: a "requirement:" / "check:" / "source:" line starts a field; following non-field lines continue it.',
  'R-WORKITEM': 'Work-item node: the file stem of a .agents/requirements/<stem>.md file.',
  'R-BOARD-TASK': 'Task node: one entry of the live team board snapshot.',
  'R-SATISFIES-FILE': 'requirement --satisfies--> task: the board task text names a requirement set file (.agents/requirements/<stem>.md) AND names the requirement id.',
  'R-SATISFIES-ID': 'requirement --satisfies--> task: the board task text names the requirement id while a requirement set file is also named (the id is disambiguated by that file).',
  'R-AMBIG-ID': 'An id token in board text that matches no requirement, or matches requirements in more than one requirement set — recorded as ambiguity, not as an edge.',
  'R-DEP-BLOCKED': 'task --depends_on--> task: the board task lists the other task id in blocked_by.',
  'R-WRITE-SCOPE': 'task --writes--> file: a board write scope that is a path.',
  'R-PRODUCES': 'task --produces--> report: a board write scope that names a .agents/reports/*.md artefact.',
  'R-PROMOTED-TO': 'discovered work --promoted_to--> task: a board task description carries a `discovers:` token that names the discovered-work node (the design §R3.2 promotion path).',
  'R-SOURCE-POINTER': 'requirement --evidenced_by--> report: the requirement block\'s source: field names a .agents/reports/*.md artefact (existence is checked; a missing target is flagged dangling). Widened (utility fix U2): EVERY repo-relative path the source: field names is resolved against the repo root, and a path that does not exist is flagged in findings.danglingPointers.namedPaths — no edge is made for a non-report path, because a named path that is not a report is not evidence.',
  'R-REPORT-REQ-ID': 'report --covers--> requirement: the report body names a requirement id that is unique across the whole corpus.',
  'R-REPORT-TASK-REF': 'report --produced_by--> task: the report body names a board task id (task-NN).',
  'R-HIST-TASK-REF': 'report --produced_by--> historical task: the report body names a task-NN id that the live board does not contain (the board was reset between campaigns).',
  'R-REPORT-FILE-MENTION': 'report --writes--> file: the report names a repository path that exists on disk; the edge is a write only when the same line carries an edit verb, otherwise a reference.',
  'R-REPORT-OWNS': 'report --owns--> file: the report states an explicit ownership claim ("files I own", "files owned") over a repository path that exists on disk — stronger than the edit-verb heuristic.',
  'R-DECISION-INFORMS': 'decision --informs--> work item / report / task: the decision record names the artefact (report file name, requirement set stem, or task id).',
  'R-REPORT-FOLLOWUP': 'report --discovers--> discovered work: a report line carries a follow-up marker (follow-up / 未覆盖 / 建议 / recommend / open item …).',
  'R-DANGLING': 'A pointer to an artefact that does not exist on disk.',
  'R-WORKITEM-DEP': 'work item --depends_on--> work item: a requirement set of work item B cites, in its source: field, a report or a requirement set that belongs to work item A.',
  'R-WORKITEM-PREFIX': 'Work-item ownership of a report, decided by the report file name: the name is the work-item stem or starts with "<stem>-" / "<stem>_".',
  'R-REPORT-OWNERSHIP': 'Work-item ownership of a report, decided by the report itself: its header names the work item ("Work item: <stem>") or the first work-item stem in the header belongs to it.',
  'R-REPORT-NODE': 'Report node: one file in .agents/reports/.',
  'R-DECISION-NODE': 'Decision node: one file in .agents/decisions/.',
  'R-DECISION-OPEN': 'Decision open line: a decision-record line carrying an open-decision marker (unpushed / user\'s call / needs a restart / blocked on / proof bed went|left with) — recorded on the decision node as openDecisionLines, never as a discovered_work node (the discovery bucket stays report-only).',
};

/* ------------------------------------------------------------------ *
 * Small helpers
 * ------------------------------------------------------------------ */
const readText = (abs) => fs.readFileSync(abs, 'utf8');
const listMd = (dir) =>
  fs.existsSync(dir)
    ? fs.readdirSync(dir).filter((f) => f.endsWith('.md')).sort()
    : [];

const ID_TOKEN_RE = /\b[A-Z]{1,3}-?[A-Z]?\d{1,2}\b/g;
const HEADING_ID_RE = /^([A-Z][A-Z0-9]{0,2}(?:-[A-Z])?)-?([A-Z]?\d{1,2})$/;
const PLAIN_ID_RE = /^([A-Z][A-Z0-9]{0,2}(?:-[A-Z])?)-?([A-Z]?\d{1,2})(?![A-Za-z0-9])/;
const FIELD_RE = /^\s*(?:[-*]\s*)?\*{0,2}(requirement|check|source)\*{0,2}\s*[:：]\s*(.*)$/i;
/** a block's own written id: `id: R1` — the carrier the derivation reads instead of the position */
const ID_FIELD_RE = /^\s*(?:[-*]\s*)?\*{0,2}id\*{0,2}\s*[:：]\s*(\S.*?)\s*$/i;
/** an id value is a single token: no spaces, no colon (it must not break the `req:<work-item>:<id>` namespace) */
const ID_VALUE_RE = /^[A-Za-z0-9][A-Za-z0-9._\-\/]{0,63}$/;
const TASK_REF_RE = /\btask-(\d{1,3})\b/g;
const REPORT_PATH_RE = /\.agents\/reports\/[A-Za-z0-9._-]+\.md/g;
/* a requirement-set path as the host writes it: POSIX (`/`) or Windows (`\`) */
const REQ_SET_PATH_RE = /\.agents[\\/]requirements[\\/][A-Za-z0-9._-]+\.md/g;
/* a report path as the board writes it in a write scope: POSIX (`/`) or Windows
 * (`\`), relative or absolute — the separator must not decide whether the rule
 * fires, so the pattern reads both and only the file name is taken from it */
const REPORT_SCOPE_RE = /\.agents[\\/]reports[\\/]([A-Za-z0-9._-]+\.md)$/i;
/* the `discovers:` token a promoting task carries: `discovers: disc:<report>#<n>` (design §R2.3).
 * Only a well-formed reference counts — the reference must name a report FILE and a
 * number — so a prose mention of the token's shape (`disc:<report>#<n>`) is not a token. */
const DISCOVERS_TOKEN_RE =
  /\bdiscover(?:s|ed)\s*[:：]\s*`?((?:discovered|disc)?[:：]?(?:[A-Za-z0-9._-]+[\\/])*[A-Za-z0-9._-]+\.md[#:：]\d{1,4})`?/gi;
const FOLLOWUP_RE =
  /(follow-?up|followup|未覆盖|未解决|建议\s*(新建|Lead|补|后续)|遗留|待办|open item|not covered|recommend|下一步|next step|后续工作)/i;
/* the open-decision markers of a decision record (utility fix U3): the phrasing
 * the standing decisions actually use — "stays unpushed", "the user's call on
 * timing", "needs a restart", "blocked on" — plus the proof-bed deletion line
 * ("proof bed went/left with"). Kept apart from FOLLOWUP_RE so the report-only
 * discovered_work bucket is unchanged: a decision marker is an open-decision
 * line on its decision node, never a discovery node. */
const DECISION_OPEN_RE = /(unpushed|user's call|needs a restart|blocked on|proof bed (?:went|left) with)/i;
export const WRITE_VERB_RE =
  /(修改|新增|删除|重写|修复|编辑|替换|添加|新建|补上|改写|改为|修正|updated|rewrote|replaced|edited|changed|fixed|added|created|removed|wrote|written|patched)/i;
/** a label line that merely enumerates files is not a write by itself */
const SCOPE_LABEL_RE = /^\s*[*_#`>-]*\s*(scope|subject|bundle|repo|reference|tree|trees|subject under test)\b/i;
/** an explicit ownership claim by a lane ("Files I own: …", "Owned files: …") */
const OWN_RE = /(files?\s+(?:i|we)\s+own|files?\s+owned|(?<![-\w])owned\s+files?|files?\s+(?:i|we)\s+(?:wrote|changed|touched|edited)|files?\s+(?:changed|written|edited|modified|owned)\s*(?:by|:|\)|and)|我(?:拥有|负责|改|写)的?文件)/i;
const REPO_FILE_RE =
  /(?:^|[\s`("'\[])([A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)*\.(?:md|mjs|js|json|yml|yaml|ps1|svg|txt|html|ts|cjs|mts))\b/g;

const clean = (s) => s.replace(/\s+/g, ' ').trim();
const excerpt = (s, n = 160) => (s.length > n ? `${s.slice(0, n)}…` : s);

/**
 * Parse one `discovers:` token into the discovery it names.
 *
 * Three spellings are read; the design writes the first one (design §R2.3):
 *   disc:<report>#<n>       — <n> is the discovery's ordinal inside that report
 *   discovered:<report>:<n> — the node id the derivation writes (<n> is the line)
 *   <report>#<n> / <report>:<n> — the bare reference
 * A token that names no discovery parses to null: the promotion is then
 * recorded as unresolved, never guessed.
 */
function parseDiscoveryToken(raw) {
  const value = String(raw ?? '')
    .replace(/^`+|`+$/g, '')
    .replace(/[.,;:!?)\]]+$/, '')
    .replace(/^\.agents[\\/]reports[\\/]/i, '');
  const prefixed = /^(disc|discovered)[:：]/i.exec(value);
  const body = prefixed ? value.slice(prefixed[0].length) : value;
  const m = /^(.+?)[#:：](\d{1,4})$/.exec(body);
  if (!m) return null;
  return {
    file: m[1].replace(/\\/g, '/'),
    number: Number(m[2]),
    nodeForm: prefixed && prefixed[1].toLowerCase() === 'discovered' ? 'node-id' : 'ordinal',
  };
}

/**
 * Resolve a parsed discovery token to the node it names.
 *
 * The node id the derivation writes is `discovered:<report>:<line>`; the
 * design's token `disc:<report>#<n>` names the n-th discovery inside that
 * report. Both readings are tried — the node id form first — and the first
 * candidate that is a discovered_work node wins.
 */
function resolveDiscoveryNode(parsed, discoveriesByReport, nodes) {
  if (!parsed) return null;
  const fileNames = parsed.file.toLowerCase().endsWith('.md')
    ? [parsed.file]
    : [parsed.file, `${parsed.file}.md`];
  const candidates = [];
  for (const fileName of fileNames) {
    const list = discoveriesByReport.get(fileName) ?? [];
    const byOrdinal = list[parsed.number - 1];
    const byLine = `discovered:${fileName}:${parsed.number}`;
    const push = (nodeId, via) => {
      if (nodeId && !candidates.some((c) => c.nodeId === nodeId)) candidates.push({ nodeId, via });
    };
    if (parsed.nodeForm === 'node-id') {
      push(byLine, 'the node id the derivation writes');
      if (byOrdinal) push(byOrdinal.nodeId, 'the ordinal of the discovery inside the report');
    } else {
      if (byOrdinal) push(byOrdinal.nodeId, 'the ordinal of the discovery inside the report');
      push(byLine, 'the report line');
    }
  }
  for (const c of candidates) {
    const node = nodes.get(c.nodeId);
    if (node && node.type === 'discovered_work') return c;
  }
  return null;
}

/* ------------------------------------------------------------------ *
 * The board, as the derivation rules read it
 * ------------------------------------------------------------------ */

/** normalise the board into the shape the rules read; `null` means "no board" */
function normalizeBoard(board) {
  const present = board !== null && board !== undefined;
  return {
    present,
    capturedAt: present ? (board.capturedAt ?? null) : null,
    capturedBy: present ? (board.capturedBy ?? 'a board supplied by the caller (its provenance is not recorded)') : null,
    shape: present ? (board.shape ?? '{ tasks: [{ id, subject, text, status, blockedBy, writeScopes }] }') : '{ tasks: [] }',
    tasks: present && Array.isArray(board.tasks) ? board.tasks : [],
  };
}

/** the board as the prototype emitted it: the snapshot fields, plus the presence
 *  flag — the answer has to tell "no board" apart from "a board with no tasks" */
const publicBoard = (b) => ({
  present: b.present ?? null,
  capturedAt: b.capturedAt,
  capturedBy: b.capturedBy,
  shape: b.shape,
  tasks: b.tasks,
});

/** the answer when the workspace holds no `.agents/` at all: loud, never a crash */
function degradedGraph(root, board) {
  return {
    schema: {
      version: '1.0.0',
      name: 'swarm-corpus-task-graph',
      generatedBy: 'tools/task-graph/derive.mjs',
      generatedAt: new Date().toISOString(),
      repo: String(root).split(path.sep).join('/'),
      degraded: true,
      note: 'no workspace artefacts were found, so no node type and no edge type was derived',
    },
    counts: { nodes: 0, edges: 0, nodesByType: {}, edgesByType: {} },
    board: publicBoard(board),
    nodes: [],
    edges: [],
    findings: {},
    meta: {
      degraded: 'no workspace artefacts',
      degradedReason: 'no workspace artefacts',
      degradationChecks: [],
      detail: `no workspace artefacts: no .agents/ directory under ${root}`,
      root,
      board: {
        available: board.present,
        capturedAt: board.capturedAt,
        capturedBy: board.capturedBy,
        tasks: board.tasks.length,
      },
      artefacts: { present: false, requirements: 0, reports: 0, decisions: 0, workItems: 0 },
      derivedAt: new Date().toISOString(),
    },
  };
}

/* ------------------------------------------------------------------ *
 * The schema of the graph — the same for the derived and the degraded answer
 * ------------------------------------------------------------------ */
function buildSchema(root, board) {
  return {
    version: '1.0.0',
    name: 'swarm-corpus-task-graph',
    generatedBy: 'tools/task-graph/derive.mjs',
    generatedAt: new Date().toISOString(),
    repo: String(root).split(path.sep).join('/'),
    boardSnapshot: {
      capturedAt: board.capturedAt,
      capturedBy: board.capturedBy,
      shape: board.shape,
      note: 'a live run replaces this snapshot with a fresh team_task_list read; the derivation rules do not change',
    },
    nodeTypes: [
      { id: 'requirement', meaning: 'one requirement block', derivedFrom: '.agents/requirements/<set>.md (requirement/check/source fields)' },
      { id: 'work_item', meaning: 'one requirement set / campaign', derivedFrom: 'the file stem of a .agents/requirements/*.md' },
      { id: 'task', meaning: 'one board task', derivedFrom: 'the live team board (team_task_list)' },
      { id: 'historical_task', meaning: 'a task id the reports cite that the live board no longer contains', derivedFrom: 'task-NN tokens inside .agents/reports/*.md' },
      { id: 'report', meaning: 'one lane report', derivedFrom: '.agents/reports/*.md' },
      { id: 'decision', meaning: 'one decision record', derivedFrom: '.agents/decisions/*.md' },
      { id: 'file', meaning: 'a repository path', derivedFrom: 'board write_scopes and paths named in reports' },
      { id: 'discovered_work', meaning: 'work a report flagged that never became a node of its own', derivedFrom: 'follow-up markers inside .agents/reports/*.md' },
    ],
    edgeTypes: [
      { id: 'contains', from: 'work_item', to: 'requirement|report', meaning: 'the set/block or the set/report belongs to this work item', storedIn: 'file membership (requirement file stem, report file prefix)' },
      { id: 'satisfies', from: 'requirement', to: 'task', meaning: 'the requirement is served by this board task (direction follows the board view: the requirement points at the task that satisfies it)', storedIn: 'board task text (requirement set path + requirement id)' },
      { id: 'depends_on', from: 'task|work_item', to: 'task|work_item', meaning: 'blocked_by on the board; between work items, a requirement set cites another item\'s report', storedIn: 'board blocked_by (task level); requirement source: field (work-item level)' },
      { id: 'writes', from: 'task|report', to: 'file', meaning: 'the actor writes this repository path', storedIn: 'board write_scopes (task level); path + edit verb in the report body (report level)' },
      { id: 'produces', from: 'task', to: 'report', meaning: 'the task is expected to write this report artefact', storedIn: 'board write_scopes naming .agents/reports/*.md' },
      { id: 'produced_by', from: 'report', to: 'task|historical_task', meaning: 'the report is the output of that task', storedIn: 'task-NN tokens inside the report body' },
      { id: 'evidenced_by', from: 'requirement', to: 'report', meaning: 'the requirement names this report as its evidence', storedIn: 'the requirement block\'s source: field' },
      { id: 'covers', from: 'report', to: 'requirement', meaning: 'the report delivers or assesses this requirement', storedIn: 'requirement id tokens inside the report body' },
      { id: 'informs', from: 'decision', to: 'work_item|report|task', meaning: 'the decision record bears on that artefact', storedIn: 'artefact names inside the decision record' },
      { id: 'references', from: 'report', to: 'file', meaning: 'the report names the path without an edit verb', storedIn: 'path tokens inside the report body' },
      { id: 'discovers', from: 'report', to: 'discovered_work', meaning: 'the report flagged work that has no node of its own', storedIn: 'follow-up markers inside the report body' },
      { id: 'promoted_to', from: 'discovered_work', to: 'task', meaning: 'the coordinator promoted this discovered work into this board task', storedIn: 'the `discovers:` token in the promoting task description (design §R2.2)' },
      { id: 'owns', from: 'report', to: 'file', meaning: 'the lane states it owns this file ("files I own", "files owned and written") — an explicit ownership claim, stronger than the edit-verb heuristic', storedIn: 'ownership statement inside the report body' },
    ],
    rules: Object.entries(RULES).map(([id, description]) => ({ id, description })),
    liveRunExtension: {
      principle: 'the schema is artefact-shaped, not corpus-shaped: every node type names the artefact it comes from and every edge type names where it is stored and read',
      additions: [
        'board task created mid-flight -> a new task node + its write_scopes as writes edges + blocked_by as depends_on edges; the same R-BOARD-TASK / R-WRITE-SCOPE / R-DEP-BLOCKED rules apply with no change',
        'lane discovers work -> a discovered_work node (R-REPORT-FOLLOWUP) that the coordinator can promote to a task; promoting it adds a task node and a produces/discovers edge, which is the expansion operation the design has to specify',
        'coordinator writes a requirement block -> a requirement node in the set file + a satisfies edge when the task text names the id; if the task text does not name the id, the edge is missing and the requirement shows up as uncovered (this is exactly the gap the corpus shows today)',
        'new edge type a live session needs and the corpus lacks (e.g. "blocks" between two requirements, "supersedes" between two work items) is added to schema.edgeTypes with its storage location, not as an ad-hoc field',
      ],
    },
  };
}

/**
 * The longest dependency chain of a directed graph.
 *
 * The chain names EVERY node on it, the leaf included, so the edge into the
 * leaf is one of the chain's edges. A back edge — a neighbour that is already
 * on the current stack — is a cycle: it is recorded and not walked through, so
 * the DAG is rejected rather than silently sorted, and the chain that is
 * reported is the longest SIMPLE path through it. The memo is stack-aware: a
 * node whose subtree holds a cycle is not memoised, because its best chain
 * depends on the stack it was reached through.
 *
 * `length` counts the EDGES of the chain (the unit it has always had);
 * `path.length` counts its nodes.
 */
export function longestChain(adj, keys) {
  const memo = new Map();
  const cycles = [];
  const cycleKeys = new Set();
  const recordCycle = (stack, back) => {
    const at = stack.lastIndexOf(back);
    const members = at >= 0 ? stack.slice(at) : [...stack, back];
    const key = [...members].sort().join('|');
    if (cycleKeys.has(key)) return;
    cycleKeys.add(key);
    cycles.push({ members, back });
  };
  const walk = (k, stack) => {
    if (memo.has(k)) return memo.get(k);
    let best = { length: 0, path: [k] };
    let cyclic = false;
    for (const nxt of adj.get(k) ?? []) {
      if (stack.includes(nxt)) {
        recordCycle(stack, nxt);
        cyclic = true;
        continue;
      }
      const sub = walk(nxt, [...stack, nxt]);
      if (sub.cyclic) cyclic = true;
      if (sub.length + 1 > best.length) best = { length: sub.length + 1, path: [k, ...sub.path] };
    }
    if (!cyclic) memo.set(k, best);
    return { length: best.length, path: best.path, cyclic };
  };
  let overall = { length: 0, path: [] };
  for (const k of keys) {
    const r = walk(k, [k]);
    if (r.length > overall.length) overall = r;
  }
  return { length: overall.length, path: overall.path, cycles };
}

export function deriveGraph({ root, board: boardArg = null } = {}) {
  const REPO = path.resolve(root ? String(root) : process.cwd());
  const SWARM = path.join(REPO, '.agents');
  const board = normalizeBoard(boardArg);

  /* a missing .agents/ is a degraded answer, never a crash */
  if (!fs.existsSync(SWARM)) return degradedGraph(REPO, board);

  /* ------------------------------------------------------------------ *
   * Node / edge store
   * ------------------------------------------------------------------ */
  const nodes = new Map();
  const edges = [];
  /* dedup by edge id in O(1): the array scan made addEdge O(E) per insert (audit N5) */
  const edgesById = new Map();

  function addNode(id, type, label, props, derived) {
    if (!id) return null;
    if (nodes.has(id)) {
      const prev = nodes.get(id);
      prev.mentions = (prev.mentions ?? 0) + 1;
      if (props) Object.assign(prev.props ?? (prev.props = {}), props);
      return prev;
    }
    const node = { id, type, label: label ?? id, props: props ?? {}, derived };
    nodes.set(id, node);
    return node;
  }

  function addEdge(type, from, to, props, derived) {
    if (!from || !to || from === to) return null;
    const id = `e:${type}:${from}->${to}`;
    if (edgesById.has(id)) return null;
    const edge = { id, type, from, to, props: props ?? {}, derived };
    edgesById.set(id, edge);
    edges.push(edge);
    return edge;
  }

  /* ------------------------------------------------------------------ *
   * 1. Requirement sets
   * ------------------------------------------------------------------ */
  const reqDir = path.join(SWARM, 'requirements');
  const requirementFiles = listMd(reqDir);

  /** Split one requirement file into blocks: { id, title, fields:{requirement,check,source}, line, endLine } */
  function parseRequirementFile(text) {
    const lines = text.split(/\r?\n/);
    const blocks = [];
    let cur = null;
    let mode = 'unknown';

    const close = () => {
      if (cur) {
        cur.endLine = cur.lastLine ?? cur.line;
        cur = null;
      }
    };
    const open = (id, lineIdx, title) => {
      close();
      cur = {
        id,
        title: title ?? '',
        line: lineIdx + 1,
        lastLine: lineIdx + 1,
        fields: { requirement: [], check: [], source: [] },
        seenField: null,
        preamble: [],
      };
      blocks.push(cur);
    };

    // pass 1 — decide mode: does the file use id-bearing headings / plain id lines?
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const h = /^#{2,4}\s+(.+)$/.exec(line);
      if (h && HEADING_ID_RE.test(h[1].trim().split(/[\s—–:(]/)[0])) { mode = 'headed'; break; }
      if (PLAIN_ID_RE.test(line) && /[—–\-:]/.test(line.slice(line.match(PLAIN_ID_RE)[0].length, line.match(PLAIN_ID_RE)[0].length + 2))) {
        mode = 'headed'; break;
      }
    }

    if (mode === 'headed') {
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const h = /^#{2,4}\s+(.+)$/.exec(line);
        if (h) {
          const raw = h[1].trim();
          const m = HEADING_ID_RE.exec(raw.split(/[\s—–:(]/)[0]);
          if (m) open(m[0], i, raw.replace(/^[A-Za-z0-9-]+\s*[—–:)\-]?\s*/, ''));
          else close(); // a non-requirement heading closes the open block
          continue;
        }
        const plain = PLAIN_ID_RE.exec(line);
        if (plain && !/^\s/.test(line)) {
          const after = line.slice(plain[0].length);
          if (/[—–\-:]/.test(after.slice(0, 2))) open(plain[0], i, after.replace(/^[—–\-:\s]+/, ''));
          continue;
        }
        const w = ID_FIELD_RE.exec(line);
        if (w && ID_VALUE_RE.test(w[1])) {
          if (cur) {
            // a written id outranks the heading token: a disagreement then surfaces as a dangling `covers:` pointer
            cur.id = w[1];
            cur.lastLine = i + 1;
          } else {
            open(w[1], i, ''); // the id line heads a block of its own
          }
          continue; // the id line is metadata — it never becomes prose
        }
        if (!cur) continue;
        const f = FIELD_RE.exec(line);
        if (f) {
          const key = f[1].toLowerCase();
          cur.seenField = key;
          cur.fields[key].push(f[2]);
          cur.lastLine = i + 1;
          continue;
        }
        if (cur.seenField) cur.fields[cur.seenField].push(line);
        else cur.preamble.push(line);
        cur.lastLine = i + 1;
      }
      close();
    } else {
      // chunked fallback: blank-line separated chunks, each holding one requirement
      const chunkList = [];
      let offset = 1;
      for (const chunk of text.split(/\n\s*\n/)) {
        const clines = chunk.split(/\r?\n/);
        chunkList.push({ clines, start: offset, end: offset + clines.length - 1 });
        offset += clines.length + 1;
      }
      // an `id:` line that stands alone (a blank line between it and its block) heads the chunk that follows it
      for (let i = 0; i < chunkList.length - 1; i++) {
        const c = chunkList[i];
        const hasField = c.clines.some((l) => FIELD_RE.test(l));
        const hasId = c.clines.some((l) => {
          const w = ID_FIELD_RE.exec(l);
          return w && ID_VALUE_RE.test(w[1]);
        });
        if (!hasField && hasId) {
          const next = chunkList[i + 1];
          next.clines = [...c.clines, ...next.clines];
          next.start = c.start;
          chunkList.splice(i, 1);
          i--;
        }
      }
      for (const { clines, start, end } of chunkList) {
        const hasField = clines.some((l) => FIELD_RE.test(l));
        if (hasField) {
          const block = {
            id: null,
            title: '',
            line: start,
            lastLine: end,
            fields: { requirement: [], check: [], source: [] },
            seenField: null,
            preamble: [],
          };
          for (const l of clines) {
            const w = ID_FIELD_RE.exec(l);
            if (w && ID_VALUE_RE.test(w[1])) {
              if (!block.id) block.id = w[1];
              continue; // the id line is metadata — it never becomes prose
            }
            const f = FIELD_RE.exec(l);
            if (f) {
              const key = f[1].toLowerCase();
              block.seenField = key;
              block.fields[key].push(f[2]);
              continue;
            }
            if (block.seenField) block.fields[block.seenField].push(l);
            else block.preamble.push(l);
          }
          blocks.push(block);
        }
      }
    }

    return blocks.map((b, idx) => {
      const requirementText = clean(
        b.fields.requirement.length ? b.fields.requirement.join(' ') : [...b.preamble, b.title].join(' ')
      );
      return {
        id: b.id ?? `#${idx + 1}`,
        title: clean(b.title),
        text: requirementText,
        check: clean(b.fields.check.join(' ')),
        source: clean(b.fields.source.join(' ')),
        line: b.line,
        endLine: b.endLine ?? b.line,
        fieldsPresent: {
          requirement: b.fields.requirement.length > 0,
          check: b.fields.check.length > 0,
          source: b.fields.source.length > 0,
        },
      };
    });
  }

  const requirementNodes = [];
  const requirementIndex = new Map(); // "stem:ID" -> node id

  for (const file of requirementFiles) {
    const abs = path.join(reqDir, file);
    const stem = file.replace(/\.md$/, '');
    const text = readText(abs);
    const blocks = parseRequirementFile(text);
    const wiId = `wi:${stem}`;
    addNode(wiId, 'work_item', stem, { requirementFile: `.agents/requirements/${file}` }, {
      rule: 'R-WORKITEM',
      source: `.agents/requirements/${file}`,
      line: 1,
    });
    for (const b of blocks) {
      const nid = `req:${stem}:${b.id}`;
      addNode(nid, 'requirement', `${b.id} — ${b.title || excerpt(b.text, 80)}`, {
        workItem: wiId,
        requirementFile: `.agents/requirements/${file}`,
        text: b.text,
        check: b.check,
        source: b.source,
        title: b.title,
        fieldsPresent: b.fieldsPresent,
      }, {
        rule: 'R-REQ-BLOCK',
        source: `.agents/requirements/${file}`,
        line: b.line,
        endLine: b.endLine,
        fieldRule: 'R-REQ-FIELD',
      });
      addEdge('contains', wiId, nid, { via: 'requirement block in the same file' }, {
        rule: 'R-REQ-BLOCK',
        source: `.agents/requirements/${file}`,
        line: b.line,
      });
      requirementNodes.push({ nodeId: nid, stem, id: b.id, file, block: b });
      requirementIndex.set(`${stem}:${b.id}`, nid);
    }
  }

  /* ------------------------------------------------------------------ *
   * 2. Board tasks
   * ------------------------------------------------------------------ */
  const boardTaskIds = new Set(board.tasks.map((t) => t.id));
  /* The board's own field name is `description`; a cached board snapshot may
   * carry the older `text`. Both are read, so the board is read into ONE shape
   * whatever the caller calls it. */
  const boardText = (t) => String(t.description ?? t.text ?? '');
  /* the promotion path is recorded by the board: the promoting task's
   * description carries a `discovers:` token (design §R3.2). The tokens are
   * resolved after the report pass, which creates the discovery nodes. */
  const promotionTokens = [];
  for (const t of board.tasks) {
    addNode(`task:${t.id}`, 'task', t.subject, {
      boardId: t.id,
      status: t.status,
      revision: t.revision ?? null,
      blockedBy: t.blockedBy ?? [],
      writeScopes: t.writeScopes ?? [],
      requirementSetMention: (boardText(t).match(REQ_SET_PATH_RE) || [])[0] ?? null,
    }, {
      rule: 'R-BOARD-TASK',
      source: `live team board (${board.capturedBy})`,
      line: null,
    });
    for (const m of boardText(t).matchAll(DISCOVERS_TOKEN_RE)) {
      promotionTokens.push({ taskId: t.id, token: m[1] });
    }
    for (const scope of t.writeScopes ?? []) {
      /* the path style is the board's, not the graph's: one file node per path.
       * The node is created here so every writes edge targets an existing node
       * (audit M2): report mentions skip `.agents/` paths, so nothing else would
       * create the file node for a board scope. */
      const scopePath = String(scope).replace(/\\/g, '/');
      addNode(`file:${scopePath}`, 'file', scopePath, { path: scopePath, fromBoardScope: true }, {
        rule: 'R-WRITE-SCOPE',
        source: `board task ${t.id} write_scopes`,
        line: null,
      });
      addEdge('writes', `task:${t.id}`, `file:${scopePath}`, { scopeKind: 'board write scope', scopePath: scope }, {
        rule: 'R-WRITE-SCOPE',
        source: `board task ${t.id} write_scopes`,
        line: null,
      });
      /* a write scope that names a report produces the report node and the
       * `produces` edge — whichever separator the board wrote it with. */
      const reportScope = REPORT_SCOPE_RE.exec(String(scope));
      if (reportScope) {
        const reportFile = reportScope[1];
        const repId = `report:${reportFile.replace(/\.md$/, '')}`;
        addNode(repId, 'report', reportFile, { path: `.agents/reports/${reportFile}`, declaredByScope: true }, {
          rule: 'R-PRODUCES',
          source: `board task ${t.id} write_scopes`,
          line: null,
        });
        addEdge('produces', `task:${t.id}`, repId, { scopePath: scope }, {
          rule: 'R-PRODUCES',
          source: `board task ${t.id} write_scopes`,
          line: null,
        });
      }
    }
    for (const dep of t.blockedBy ?? []) {
      addEdge('depends_on', `task:${t.id}`, `task:${dep}`, {}, {
        rule: 'R-DEP-BLOCKED',
        source: `board task ${t.id} blocked_by`,
        line: null,
      });
    }
  }

  /* ------------------------------------------------------------------ *
   * 3. requirement --satisfies--> task
   * ------------------------------------------------------------------ */
  const satisfiesDetails = [];
  const ambiguousIds = [];
  for (const t of board.tasks) {
    /* every requirement set the task names, in the host's own path style: the
     * set may be written POSIX or Windows, and a task may name more than one
     * (its own set plus a quoted example of another). */
    const stemOf = (m) => m.replace(/^.*[\\/]/, '').replace(/\.md$/, '');
    const setMentions = [...new Set(boardText(t).match(REQ_SET_PATH_RE) || [])];
    const namedStems = [...new Set(setMentions.map(stemOf))];
    const idTokens = [...new Set(boardText(t).match(ID_TOKEN_RE) || [])];
    for (const token of idTokens) {
      let candidates = requirementNodes.filter((r) => r.id === token);
      if (!candidates.length) { ambiguousIds.push({ task: t.id, token, reason: 'no requirement with this id in the corpus' }); continue; }
      if (namedStems.length) {
        /* the task names the requirement set file: the id is disambiguated by it.
         * The id resolves only when exactly one NAMED set carries it, so a token
         * never resolves to more than one block, and naming a set that does not
         * carry the id yields no edge rather than a wrong one. */
        const scoped = candidates.filter((r) => namedStems.includes(r.stem));
        if (scoped.length !== 1) {
          const named = namedStems.join(', ');
          ambiguousIds.push({
            task: t.id,
            token,
            reason: namedStems.length === 1
              ? `the task names ${named}.md but ${scoped.length} blocks in that set carry the id ${token}`
              : `the task names ${named}.md but ${scoped.length === 0 ? 'no named set carries' : `${scoped.length} blocks in the named sets carry`} the id ${token}`,
          });
          continue;
        }
        candidates = scoped;
      } else if (candidates.length > 1) {
        ambiguousIds.push({ task: t.id, token, reason: `id exists in ${candidates.length} requirement sets (${candidates.map((c) => c.stem).join(', ')}) and the task names no set to disambiguate it` });
        continue;
      }
      const target = candidates[0];
      const resolvedMention = setMentions.find((m) => stemOf(m) === target.stem) ?? null;
      addEdge('satisfies', target.nodeId, `task:${t.id}`, {
        requirementId: target.id,
        requirementSet: `.agents/requirements/${target.file}`,
        note: 'the requirement is served by this board task',
      }, {
        rule: namedStems.length ? 'R-SATISFIES-FILE' : 'R-SATISFIES-ID',
        source: `board task ${t.id} text`,
        line: null,
        evidence: clean(
          (resolvedMention ? `${resolvedMention} ` : '') + `${t.subject}`
        ),
      });
      satisfiesDetails.push({ task: t.id, requirement: target.nodeId, token });
    }
  }

  /* ------------------------------------------------------------------ *
   * 4. Reports, decisions — nodes + edges
   * ------------------------------------------------------------------ */
  const reportDir = path.join(SWARM, 'reports');
  /* the graph does not ingest the reports that describe it: a findings report that
     names the graph would otherwise add edges describing itself, which makes the
     counts depend on the report's wording */
  const SELF_REPORTS = new Set(['corpus-graph-findings.md', 'graph-ops-prototype.md']);
  const reportFiles = listMd(reportDir).filter((f) => !SELF_REPORTS.has(f));
  const decisionDir = path.join(SWARM, 'decisions');
  const decisionFiles = listMd(decisionDir);

  /** requirement-set stems: the work-item names of the corpus */
  const stems = requirementFiles.map((f) => f.replace(/\.md$/, ''));
  const reportFileSet = new Set(reportFiles);
  const reqSetFileSet = new Set(requirementFiles);

  /** every report file name a text points at: the `.agents/reports/x.md` form, or a bare name that is a real report */
  function reportPointers(text) {
    const out = new Set();
    const explicitReports = new Set();
    const explicitSets = new Set();
    for (const m of text.matchAll(/\.agents\/reports\/([A-Za-z0-9._-]+\.md)/g)) explicitReports.add(m[1]);
    for (const m of text.matchAll(/\.agents\/requirements\/([A-Za-z0-9._-]+\.md)/g)) explicitSets.add(m[1]);
    for (const name of explicitReports) out.add(name);
    for (const m of text.matchAll(/([A-Za-z0-9._-]+\.md)/g)) {
      const name = m[1];
      if (out.has(name) || explicitSets.has(name)) continue;
      if (reqSetFileSet.has(name)) continue;
      if (reportFileSet.has(name)) out.add(name);
    }
    return [...out];
  }

  /** every requirement-set file name a text points at */
  function reqSetPointers(text) {
    const out = new Set();
    for (const m of text.matchAll(/\.agents\/requirements\/([A-Za-z0-9._-]+\.md)/g)) out.add(m[1]);
    for (const m of text.matchAll(/([A-Za-z0-9._-]+\.md)/g)) {
      const name = m[1];
      if (out.has(name)) continue;
      if (reqSetFileSet.has(name)) out.add(name);
    }
    return [...out];
  }

  /** which work item owns a report: file-name prefix first, then the report's own declaration */
  function workItemOfReport(name, text = '') {
    const base = name.replace(/\.md$/, '');
    let best = null;
    for (const s of stems) {
      if (base === s || base.startsWith(`${s}-`) || base.startsWith(`${s}_`)) {
        if (!best || s.length > best.length) best = s;
      }
    }
    if (best) return { workItem: best, rule: 'R-WORKITEM-PREFIX', via: 'report file name prefix' };
    const head = text.split(/\r?\n/).slice(0, 40).join('\n');
    for (const line of head.split(/\r?\n/)) {
      if (!/work\s*item|工作项/i.test(line)) continue;
      for (const s of stems) {
        if (line.includes(s)) return { workItem: s, rule: 'R-REPORT-OWNERSHIP', via: 'the report names its own work item' };
      }
    }
    let firstPos = Infinity;
    let firstStem = null;
    for (const s of stems) {
      const p = head.indexOf(s);
      if (p < 0) continue;
      if (p < firstPos || (p === firstPos && s.length > (firstStem ? firstStem.length : 0))) {
        firstPos = p;
        firstStem = s;
      }
    }
    if (firstStem) return { workItem: firstStem, rule: 'R-REPORT-OWNERSHIP', via: 'the first work-item name in the report header' };
    return { workItem: null, rule: null, via: null };
  }

  /** global uniqueness of requirement ids (for report -> requirement edges) */
  const idOwners = new Map();
  for (const r of requirementNodes) {
    if (!idOwners.has(r.id)) idOwners.set(r.id, []);
    idOwners.get(r.id).push(r);
  }
  const uniqueIds = new Set([...idOwners.entries()].filter(([, v]) => v.length === 1).map(([k]) => k));

  const reportNodeId = (file) => `report:${file.replace(/\.md$/, '')}`;
  /* the discoveries of each report, in line order — the design's promotion
   * token (`disc:<report>#<n>`) names the n-th of them */
  const discoveriesByReport = new Map();

  for (const file of reportFiles) {
    const abs = path.join(reportDir, file);
    const relPath = `.agents/reports/${file}`;
    const text = readText(abs);
    const lines = text.split(/\r?\n/);
    const own = workItemOfReport(file, text);
    const wi = own.workItem;
    addNode(reportNodeId(file), 'report', file, {
      path: relPath,
      workItem: wi ? `wi:${wi}` : null,
      ownershipRule: own.rule,
      lines: lines.length,
      title: clean((lines.find((l) => /^#\s/.test(l)) || '').replace(/^#\s*/, '')),
    }, {
      rule: 'R-REPORT-NODE',
      source: relPath,
      line: 1,
    });
    if (wi) addEdge('contains', `wi:${wi}`, reportNodeId(file), { via: own.via }, {
      rule: own.rule,
      source: relPath,
      line: 1,
    });

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const prev = i > 0 ? lines[i - 1] : '';

      // 4a. report names a requirement id that is unique corpus-wide
      for (const token of new Set(line.match(ID_TOKEN_RE) || [])) {
        if (!uniqueIds.has(token)) continue;
        const owner = idOwners.get(token)[0];
        if (file === owner.file) continue; // that is the requirement's own file
        addEdge('covers', reportNodeId(file), owner.nodeId, { requirementId: token }, {
          rule: 'R-REPORT-REQ-ID',
          source: relPath,
          line: i + 1,
          evidence: excerpt(clean(line)),
        });
      }

      // 4b. report names a board task id, or a historical one
      for (const m of line.matchAll(TASK_REF_RE)) {
        const tid = `task-${m[1]}`;
        if (boardTaskIds.has(tid)) {
          addEdge('produced_by', reportNodeId(file), `task:${tid}`, {}, {
            rule: 'R-REPORT-TASK-REF',
            source: relPath,
            line: i + 1,
            evidence: excerpt(clean(line)),
          });
        } else {
          const hid = `histtask:${tid}`;
          addNode(hid, 'historical_task', `${tid} (not on the live board)`, { boardId: tid, presentOnBoard: false }, {
            rule: 'R-HIST-TASK-REF',
            source: relPath,
            line: i + 1,
          });
          addEdge('produced_by', reportNodeId(file), hid, { dangling: true }, {
            rule: 'R-HIST-TASK-REF',
            source: relPath,
            line: i + 1,
            evidence: excerpt(clean(line)),
          });
        }
      }

      // 4c. report names a repository file that exists on disk
      for (const m of line.matchAll(REPO_FILE_RE)) {
        const p = m[1];
        if (p.startsWith('.agents/')) continue;
        const abs2 = path.join(REPO, p);
        if (!fs.existsSync(abs2)) continue;
        if (fs.statSync(abs2).isDirectory()) continue;
        const nid = `file:${p}`;
        addNode(nid, 'file', p, { path: p }, {
          rule: 'R-REPORT-FILE-MENTION',
          source: relPath,
          line: i + 1,
        });
        const isWrite =
          (WRITE_VERB_RE.test(line) || WRITE_VERB_RE.test(prev)) && !SCOPE_LABEL_RE.test(line);
        addEdge(isWrite ? 'writes' : 'references', reportNodeId(file), nid, {
          relation: isWrite ? 'write' : 'reference',
          verbDetected: isWrite,
        }, {
          rule: 'R-REPORT-FILE-MENTION',
          source: relPath,
          line: i + 1,
          evidence: excerpt(clean(line)),
        });
      }

      // 4c-bis. the lane claims ownership of the files named on this line
      if (OWN_RE.test(line)) {
        for (const m of line.matchAll(REPO_FILE_RE)) {
          const p = m[1];
          if (p.startsWith('.agents/')) continue;
          const abs2 = path.join(REPO, p);
          if (!fs.existsSync(abs2)) continue;
          if (fs.statSync(abs2).isDirectory()) continue;
          const nid = `file:${p}`;
          addNode(nid, 'file', p, { path: p }, {
            rule: 'R-REPORT-OWNS',
            source: relPath,
            line: i + 1,
          });
          addEdge('owns', reportNodeId(file), nid, { relation: 'ownership-claim' }, {
            rule: 'R-REPORT-OWNS',
            source: relPath,
            line: i + 1,
            evidence: excerpt(clean(line)),
          });
        }
      }

      // 4d. report line carries a follow-up marker -> discovered work
      if (FOLLOWUP_RE.test(line) && clean(line).length > 12) {
        const dw = `discovered:${file}:${i + 1}`;
        if (!discoveriesByReport.has(file)) discoveriesByReport.set(file, []);
        discoveriesByReport.get(file).push({ nodeId: dw, line: i + 1, ordinal: discoveriesByReport.get(file).length + 1 });
        addNode(dw, 'discovered_work', excerpt(clean(line), 120), {
          report: relPath,
          line: i + 1,
        }, {
          rule: 'R-REPORT-FOLLOWUP',
          source: relPath,
          line: i + 1,
        });
        addEdge('discovers', reportNodeId(file), dw, {}, {
          rule: 'R-REPORT-FOLLOWUP',
          source: relPath,
          line: i + 1,
          evidence: excerpt(clean(line)),
        });
      }
    }
  }

  /* ------------------------------------------------------------------ *
   * 2b. discovered work --promoted_to--> task
   *
   * The board carries the promotion: the promoting task's description
   * holds a `discovers:` token that names the discovery (design §R3.2).
   * The report pass above creates the discovery nodes, so the promotion
   * pass runs after it. A token that names no discovery is recorded as
   * unresolved — it is never turned into an edge.
   * ------------------------------------------------------------------ */
  const promotionResults = [];
  for (const { taskId, token } of promotionTokens) {
    const parsed = parseDiscoveryToken(token);
    const resolved = resolveDiscoveryNode(parsed, discoveriesByReport, nodes);
    if (!resolved) {
      promotionResults.push({
        task: taskId,
        token,
        resolved: null,
        status: 'unresolved',
        reason: parsed
          ? 'the token names no discovered-work node'
          : 'the token is not a discovery reference',
      });
      continue;
    }
    addEdge('promoted_to', resolved.nodeId, `task:${taskId}`, { token, promotionRoute: 'discovers-token' }, {
      rule: 'R-PROMOTED-TO',
      source: `live team board (${board.capturedBy})`,
      line: null,
      evidence: token,
    });
    promotionResults.push({
      task: taskId,
      token,
      resolved: resolved.nodeId,
      status: 'promoted',
      reason: resolved.via,
    });
  }

  /* requirement --evidenced_by--> report (from the source: field) */
  for (const r of requirementNodes) {
    const seen = new Set();
    for (const target of reportPointers(r.block.source)) {
      if (seen.has(target)) continue;
      seen.add(target);
      const file = target.replace(/\.md$/, '');
      const exists = fs.existsSync(path.join(reportDir, `${file}.md`));
      const rid = reportNodeId(`${file}.md`);
      const pointerForm = r.block.source.includes(`.agents/reports/${target}`) ? 'path' : 'bare-name';
      if (exists) {
        addEdge('evidenced_by', r.nodeId, rid, { pointerExists: true, pointerForm }, {
          rule: 'R-SOURCE-POINTER',
          source: `.agents/requirements/${r.file}`,
          line: r.block.line,
          evidence: excerpt(r.block.source),
        });
      } else {
        addEdge('evidenced_by', r.nodeId, rid, { pointerExists: false, dangling: true, pointerForm }, {
          rule: 'R-DANGLING',
          source: `.agents/requirements/${r.file}`,
          line: r.block.line,
          evidence: excerpt(r.block.source),
        });
      }
    }
  }

  /* R-SOURCE-POINTER widened (utility fix U2): every repo-relative path the
   * source: field names is resolved against the repo root — not only the
   * .agents/reports/ pointers above. A path that does not exist is recorded in
   * findings.danglingPointers.namedPaths; no edge is made, so coverage evidence
   * is unchanged (a named path that is not a report is not evidence). */
  const danglingNamedPaths = [];
  for (const r of requirementNodes) {
    const seen = new Set();
    /* the host writes POSIX or Windows separators; the separator must not
     * decide whether the rule fires */
    const sourceText = r.block.source.replace(/\\/g, '/');
    for (const m of sourceText.matchAll(REPO_FILE_RE)) {
      const p = m[1];
      if (seen.has(p)) continue;
      seen.add(p);
      if (fs.existsSync(path.join(REPO, p))) continue;
      danglingNamedPaths.push({
        requirement: r.nodeId,
        path: p,
        source: `.agents/requirements/${r.file}`,
        line: r.block.line,
        evidence: excerpt(r.block.source),
      });
    }
  }

  /* decisions */
  for (const file of decisionFiles) {
    const abs = path.join(decisionDir, file);
    const relPath = `.agents/decisions/${file}`;
    const text = readText(abs);
    const lines = text.split(/\r?\n/);
    const did = `decision:${file.replace(/\.md$/, '')}`;
    const decisionNode = addNode(did, 'decision', file.replace(/^\d{4}-\d{2}-\d{2}-/, ''), {
      path: relPath,
      title: clean((lines.find((l) => /^#\s/.test(l)) || '').replace(/^#\s*/, '')),
      lines: lines.length,
    }, {
      rule: 'R-DECISION-NODE',
      source: relPath,
      line: 1,
    });
    const mentioned = new Set();
    /* the open-decision lines (utility fix U3, rule R-DECISION-OPEN): the
     * standing facts the answers must surface, read with the decision markers */
    const openLines = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (DECISION_OPEN_RE.test(line) && clean(line).length > 12) {
        openLines.push({ line: i + 1, text: excerpt(clean(line), 200), rule: 'R-DECISION-OPEN' });
      }
      for (const m of line.matchAll(/([A-Za-z0-9._-]+\.md)/g)) {
        const name = m[1];
        if (name === file) continue;
        if (mentioned.has(name)) continue;
        /* the SELF_REPORTS-filtered set, read once above — not a per-mention
         * directory re-read, and not the unfiltered list (audit N5): an informs
         * edge must not target a report the graph deliberately does not ingest */
        if (reportFileSet.has(name)) {
          mentioned.add(name);
          addEdge('informs', did, reportNodeId(name), {}, {
            rule: 'R-DECISION-INFORMS',
            source: relPath,
            line: i + 1,
            evidence: excerpt(clean(line)),
          });
        }
      }
      for (const s of stems) {
        if (mentioned.has(`set:${s}`)) continue;
        if (line.includes(s)) {
          mentioned.add(`set:${s}`);
          addEdge('informs', did, `wi:${s}`, {}, {
            rule: 'R-DECISION-INFORMS',
            source: relPath,
            line: i + 1,
            evidence: excerpt(clean(line)),
          });
        }
      }
      for (const m of line.matchAll(TASK_REF_RE)) {
        const tid = `task-${m[1]}`;
        if (!boardTaskIds.has(tid)) continue;
        if (mentioned.has(`task:${tid}`)) continue;
        mentioned.add(`task:${tid}`);
        addEdge('informs', did, `task:${tid}`, {}, {
          rule: 'R-DECISION-INFORMS',
          source: relPath,
          line: i + 1,
          evidence: excerpt(clean(line)),
        });
      }
    }
    decisionNode.props.openDecisionLines = openLines;
  }

  /* work item --depends_on--> work item: a requirement set cites another item's report or requirement set */
  const workItemDepSeen = new Set();
  for (const r of requirementNodes) {
    const targets = [];
    for (const p of reportPointers(r.block.source)) targets.push({ kind: 'report', name: p });
    for (const p of reqSetPointers(r.block.source)) targets.push({ kind: 'requirement-set', name: p });
    for (const t of targets) {
      let owner = null;
      let via = '';
      if (t.kind === 'report') {
        const abs = path.join(reportDir, t.name);
        const own = workItemOfReport(t.name, fs.existsSync(abs) ? readText(abs) : '');
        owner = own.workItem;
        via = `.agents/reports/${t.name}`;
      } else {
        owner = t.name.replace(/\.md$/, '');
        via = `.agents/requirements/${t.name}`;
      }
      if (!owner || owner === r.stem) continue;
      const key = `${r.stem}->${owner}`;
      if (workItemDepSeen.has(key)) continue;
      workItemDepSeen.add(key);
      addEdge('depends_on', `wi:${r.stem}`, `wi:${owner}`, {
        via: `requirement ${r.id} cites ${via}`,
      }, {
        rule: 'R-WORKITEM-DEP',
        source: `.agents/requirements/${r.file}`,
        line: r.block.line,
        evidence: excerpt(r.block.source),
      });
    }
  }

  /* ------------------------------------------------------------------ *
   * 5. Findings
   * ------------------------------------------------------------------ */
  const outEdges = (type) => edges.filter((e) => e.type === type);
  const outNodes = (type) => [...nodes.values()].filter((n) => n.type === type);
  const inEdges = (type, id) => edges.filter((e) => e.type === type && e.to === id);

  const findings = {};

  // -- coverage --------------------------------------------------------
  const satisfiedReqs = new Set(outEdges('satisfies').map((e) => e.from));
  /* a dangling pointer (pointerExists:false) is not evidence — it is flagged
     in findings.danglingPointers instead (audit M1) */
  const evidencedReqs = new Set(
    outEdges('evidenced_by').filter((e) => e.props?.pointerExists !== false).map((e) => e.from),
  );
  const coverage = requirementNodes.map((r) => ({
    requirement: r.nodeId,
    id: r.id,
    file: `.agents/requirements/${r.file}`,
    line: r.block.line,
    satisfiedByTask: satisfiedReqs.has(r.nodeId),
    evidencedByReport: evidencedReqs.has(r.nodeId),
    covered: satisfiedReqs.has(r.nodeId) || evidencedReqs.has(r.nodeId),
  }));
  const orphanRequirements = coverage.filter((c) => !c.covered);
  const uncoveredByTaskOnly = coverage.filter((c) => !c.satisfiedByTask);
  const taskIds = board.tasks.map((t) => `task:${t.id}`);
  const orphanTasks = taskIds.filter((tid) => inEdges('satisfies', tid).length === 0);
  const reqPerWorkItem = new Map();
  for (const c of coverage) {
    const wi = `wi:${c.file.replace(/^\.agents\/requirements\//, '').replace(/\.md$/, '')}`;
    reqPerWorkItem.set(wi, (reqPerWorkItem.get(wi) ?? 0) + 1);
  }
  const workItemCoverage = [...reqPerWorkItem.entries()].map(([wi, total]) => {
    const reqs = coverage.filter((c) => c.requirement.startsWith(`req:${wi.split(':')[1]}:`));
    const byTask = reqs.filter((c) => c.satisfiedByTask).length;
    const byReport = reqs.filter((c) => c.evidencedByReport).length;
    return { workItem: wi, requirements: total, satisfiedByTask: byTask, evidencedByReport: byReport, uncovered: total - new Set([...reqs.filter((c) => c.satisfiedByTask).map((c) => c.requirement), ...reqs.filter((c) => c.evidencedByReport).map((c) => c.requirement)]).size };
  });
  findings.coverage = {
    requirementsTotal: coverage.length,
    requirementSets: requirementFiles.length,
    satisfiedByABoardTask: coverage.filter((c) => c.satisfiedByTask).length,
    evidencedByAReport: coverage.filter((c) => c.evidencedByReport).length,
    covered: coverage.filter((c) => c.covered).length,
    uncovered: orphanRequirements.map((c) => ({ requirement: c.requirement, file: c.file, line: c.line })),
    uncoveredByTaskOnly: uncoveredByTaskOnly.map((c) => ({ requirement: c.requirement, file: c.file, line: c.line, evidencedByReport: c.evidencedByReport })),
    boardTasks: board.tasks.length,
    tasksWithNoRequirementLink: orphanTasks,
    perWorkItem: workItemCoverage,
    ambiguousIdMentions: ambiguousIds,
  };

  // -- dangling pointers ----------------------------------------------
  const danglingReportPointers = edges
    .filter((e) => e.type === 'evidenced_by' && e.props?.pointerExists === false)
    .map((e) => ({
      edge: e.id,
      requirement: e.from,
      pointer: e.to,
      pointerForm: e.props?.pointerForm ?? null,
      source: e.derived.source,
      line: e.derived.line,
      evidence: e.derived.evidence ?? null,
    }));
  const danglingTaskReferences = edges
    .filter((e) => e.type === 'produced_by' && e.props?.dangling === true)
    .map((e) => ({
      edge: e.id,
      report: e.from,
      task: e.to.replace(/^histtask:/, ''),
      source: e.derived.source,
      line: e.derived.line,
      evidence: e.derived.evidence ?? null,
    }));
  findings.danglingPointers = {
    reportPointers: danglingReportPointers,
    taskReferences: danglingTaskReferences,
    namedPaths: danglingNamedPaths,
    namedPathsNote: 'every repo-relative path named in a requirement source: field, resolved against the repo root (R-SOURCE-POINTER widened); a path that does not exist is listed here. A dangling report pointer is also listed in reportPointers and excluded from coverage evidence.',
  };

  // -- write-scope conflicts ------------------------------------------
  const boardScopeUse = new Map(); // scope -> [task ids]
  for (const e of outEdges('writes')) {
    if (!e.derived.source.includes('board task')) continue;
    const scope = e.to.replace(/^file:/, '');
    if (!boardScopeUse.has(scope)) boardScopeUse.set(scope, []);
    boardScopeUse.get(scope).push(e.from.replace(/^task:/, ''));
  }
  const boardScopeCollisions = [...boardScopeUse.entries()]
    .filter(([, tasks]) => tasks.length > 1)
    .map(([scope, tasks]) => ({ scope, tasks }));

  const fileWriters = new Map(); // file -> [{report, line, evidence}]
  for (const e of outEdges('writes')) {
    if (!e.from.startsWith('report:')) continue;
    const p = e.to.replace(/^file:/, '');
    if (!fileWriters.has(p)) fileWriters.set(p, []);
    fileWriters.get(p).push({ report: e.derived.source, line: e.derived.line, evidence: e.derived.evidence });
  }
  const multiWriterFiles = [...fileWriters.entries()]
    .filter(([, w]) => w.length > 1)
    .map(([p, w]) => ({
      path: p,
      writes: w.length,
      distinctReports: new Set(w.map((x) => x.report)).size,
      reports: [...new Set(w.map((x) => x.report))],
      evidence: w.slice(0, 6).map((x) => ({ report: x.report, line: x.line, evidence: x.evidence })),
    }))
    .sort((a, b) => b.writes - a.writes);

  /* files a lane explicitly claims as its own */
  const fileOwners = new Map(); // file -> [{report, line, evidence}]
  for (const e of outEdges('owns')) {
    const p = e.to.replace(/^file:/, '');
    if (!fileOwners.has(p)) fileOwners.set(p, []);
    fileOwners.get(p).push({ report: e.derived.source, line: e.derived.line, evidence: e.derived.evidence });
  }
  const multiClaimFiles = [...fileOwners.entries()]
    .filter(([, w]) => new Set(w.map((x) => x.report)).size > 1)
    .map(([p, w]) => ({
      path: p,
      claims: w.length,
      distinctReports: new Set(w.map((x) => x.report)).size,
      reports: [...new Set(w.map((x) => x.report))],
      evidence: w.slice(0, 8).map((x) => ({ report: x.report, line: x.line, evidence: x.evidence })),
    }))
    .sort((a, b) => b.distinctReports - a.distinctReports);

  /* every write scope the board declares */
  const boardScopeSet = new Set(board.tasks.flatMap((t) => t.writeScopes ?? []));

  /* what each board task's own report says it wrote, against the scope the board declared */
  const boardTaskActualWrites = board.tasks.map((t) => {
    const declared = t.writeScopes ?? [];
    const ownedReports = declared
      .filter((s) => /^\.agents\/reports\//.test(s))
      .map((s) => s.replace(/^\.agents\/reports\//, '').replace(/\.md$/, ''));
    const written = new Set();
    for (const rf of ownedReports) {
      for (const e of outEdges('writes')) {
        if (e.from !== `report:${rf}`) continue;
        written.add(e.to.replace(/^file:/, ''));
      }
    }
    const list = [...written];
    return {
      task: t.id,
      subject: t.subject,
      declaredWriteScopes: declared,
      reportExists: ownedReports.length > 0 && ownedReports.every((rf) => reportFiles.includes(`${rf}.md`)),
      filesItsReportSaysItWrote: list,
      writtenOutsideDeclaredScope: list.filter((f) => !declared.includes(f)),
    };
  });

  /* what each board task's own report explicitly claims as its own files */
  const boardTaskClaimedFiles = board.tasks.map((t) => {
    const declared = t.writeScopes ?? [];
    const ownedReports = declared
      .filter((s) => /^\.agents\/reports\//.test(s))
      .map((s) => s.replace(/^\.agents\/reports\//, '').replace(/\.md$/, ''));
    const claimed = new Map(); // file -> evidence
    for (const rf of ownedReports) {
      for (const e of outEdges('owns')) {
        if (e.from !== `report:${rf}`) continue;
        const p = e.to.replace(/^file:/, '');
        if (!claimed.has(p)) claimed.set(p, { report: e.derived.source, line: e.derived.line, evidence: e.derived.evidence });
      }
    }
    const list = [...claimed.keys()];
    return {
      task: t.id,
      subject: t.subject,
      declaredWriteScopes: declared,
      filesItsReportClaimsAsItsOwn: list,
      claimedOutsideDeclaredScope: list.filter((f) => !declared.includes(f)),
      evidence: [...claimed.values()],
    };
  });

  findings.writeScopeConflicts = {
    boardScopeCollisions,
    boardScopeUse: [...boardScopeUse.entries()].map(([scope, tasks]) => ({ scope, tasks })),
    filesWrittenByMoreThanOneReport: multiWriterFiles,
    filesWrittenByMoreThanOneReportCount: multiWriterFiles.length,
    /* the board's declared write scopes versus what the lanes actually wrote */
    boardScopeSet: [...boardScopeSet],
    multiWriterFilesOutsideAnyBoardScope: multiWriterFiles
      .filter((m) => !boardScopeSet.has(m.path))
      .map((m) => ({ path: m.path, distinctReports: m.distinctReports, reports: m.reports })),
    boardTaskActualWrites: boardTaskActualWrites,
    filesClaimedByMoreThanOneReport: multiClaimFiles,
    filesClaimedByMoreThanOneReportCount: multiClaimFiles.length,
    claimedFilesOutsideAnyBoardScope: multiClaimFiles
      .filter((m) => !boardScopeSet.has(m.path))
      .map((m) => ({ path: m.path, distinctReports: m.distinctReports, reports: m.reports })),
    boardTaskClaimedFiles: boardTaskClaimedFiles,
  };

  // -- critical path ---------------------------------------------------
  const boardDep = longestChain(
    new Map(board.tasks.map((t) => [`task:${t.id}`, (t.blockedBy ?? []).map((b) => `task:${b}`)])),
    board.tasks.map((t) => `task:${t.id}`)
  );
  const wiAdj = new Map();
  for (const e of outEdges('depends_on')) {
    if (!e.from.startsWith('wi:') || !e.to.startsWith('wi:')) continue;
    if (!wiAdj.has(e.from)) wiAdj.set(e.from, []);
    wiAdj.get(e.from).push(e.to);
  }
  const wiChain = longestChain(wiAdj, [...wiAdj.keys()]);
  findings.criticalPath = {
    boardBlockedByEdges: outEdges('depends_on').filter((e) => e.from.startsWith('task:')).length,
    boardChain: boardDep,
    boardChainNote: boardDep.length === 0
      ? 'the live board carries no blocked_by edge at all, so the board-level critical path is empty (length 0)'
      : null,
    derivedWorkItemChain: wiChain,
    derivedWorkItemEdges: outEdges('depends_on')
      .filter((e) => e.from.startsWith('wi:'))
      .map((e) => ({ from: e.from, to: e.to, via: e.props.via, source: e.derived.source, line: e.derived.line })),
  };

  // -- discovery latency ----------------------------------------------
  const discovered = outNodes('discovered_work');
  const reportsWithFollowups = new Set(discovered.map((d) => d.props.report));
  const perReportFollowups = {};
  for (const d of discovered) {
    const r = d.props.report;
    perReportFollowups[r] = (perReportFollowups[r] ?? 0) + 1;
  }
  const totalReportLines = reportFiles.reduce((sum, f) => sum + readText(path.join(reportDir, f)).split(/\r?\n/).length, 0);
  /* how many reports must be opened to see a follow-up the graph already exposes as one node */
  const followupReportIndex = [...reportsWithFollowups];
  const latencyExamples = discovered.slice(0, 8).map((d) => ({
    report: d.props.report,
    line: d.props.line,
    text: d.label,
    reportsToOpenInProse: followupReportIndex.indexOf(d.props.report) + 1,
    graphHops: 1,
  }));
  findings.discoveryLatency = {
    reportsInCorpus: reportFiles.length,
    totalReportLines,
    averageLinesPerReport: Math.round(totalReportLines / reportFiles.length),
    followupMarkers: discovered.length,
    reportsContainingFollowupMarkers: reportsWithFollowups.size,
    reportsWithNoFollowupMarker: reportFiles.length - reportsWithFollowups.size,
    perReport: perReportFollowups,
    proseCost: {
      reportsToOpenForOneFollowup: reportFiles.length,
      linesToReadForOneFollowup: totalReportLines,
      graphHops: 1,
      note: 'each follow-up marker is a discovered_work node carrying its report path and line, so the graph answers "where is the open item" with one lookup instead of a corpus sweep',
    },
    example: latencyExamples,
  };

  // -- expansion evidence ---------------------------------------------
  const histTasks = outNodes('historical_task');
  const histRefs = histTasks.map((h) => ({
    task: h.props.boardId,
    firstSeenIn: h.derived.source,
    line: h.derived.line,
    node: h.id,
  }));
  const discoveredNoTask = discovered.filter((d) => {
    const text = `${d.label} ${d.props.report}`;
    return !board.tasks.some((t) => text.includes(t.id));
  });
  findings.expansion = {
    historicalTaskIdsReferencedByReports: histRefs.length,
    historicalTaskIds: histRefs,
    liveBoardTaskIds: [...boardTaskIds],
    discoveredWorkNodes: discovered.length,
    discoveredWorkWithNoBoardTask: discoveredNoTask.length,
    requirementSetsWithoutAnyBoardTask: requirementFiles
      .filter((f) => !board.tasks.some((t) => (boardText(t).match(REQ_SET_PATH_RE) || []).some((p) => p.endsWith(`/${f}`) || p.endsWith(`\\${f}`))))
      .map((f) => `.agents/requirements/${f}`),
  };
  findings.promotions = {
    tokensRead: promotionTokens.length,
    promoted: promotionResults.filter((p) => p.status === 'promoted').length,
    unresolved: promotionResults.filter((p) => p.status !== 'promoted').length,
    results: promotionResults,
    derived: 'derived: a `discovers:` token in a board task description names the discovery it promotes (rule R-PROMOTED-TO); a token that names no discovery is recorded here instead of becoming an edge',
  };
  /* ------------------------------------------------------------------ *
   * meta — the degradation state, never silent
   * ------------------------------------------------------------------ */
  const artefacts = {
    present: true,
    requirements: requirementFiles.length,
    reports: reportFiles.length,
    decisions: decisionFiles.length,
    workItems: stems.length,
  };
  const boardAvailable = board.present;
  /* meta describes the CORPUS, not the board: the board's absence is the
     answer envelope's business (the op's `board available` check), not the
     graph's. The artefacts are here, so the graph is not degraded. */
  const meta = {
    degraded: null,
    degradedReason: null,
    degradationChecks: [
      { check: 'workspace artefacts present', ok: true, detail: `.agents/ exists under ${REPO}` },
    ],
    detail: null,    root: REPO,
    board: {
      available: boardAvailable,
      capturedAt: board.capturedAt,
      capturedBy: board.capturedBy,
      tasks: board.tasks.length,
    },
    artefacts,
    derivedAt: new Date().toISOString(),
  };

  /* ------------------------------------------------------------------ *
   * 6. Emit
   * ------------------------------------------------------------------ */
  const byType = (arr) => {
    const out = {};
    for (const x of arr) out[x.type] = (out[x.type] ?? 0) + 1;
    return out;
  };

  const graph = {
    schema: buildSchema(REPO, board),
    counts: {
      nodes: nodes.size,
      edges: edges.length,
      nodesByType: byType([...nodes.values()]),
      edgesByType: byType(edges),
    },
    board: publicBoard(board),
    nodes: [...nodes.values()],
    edges,
    findings,
    meta,
  };
  return graph;
}
