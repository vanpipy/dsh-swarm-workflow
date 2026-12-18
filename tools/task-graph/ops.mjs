/**
 * ops.mjs — the five graph operations the design names, over a graph the
 * derivation produced.
 *
 * The design (`.agents/designs/swarm-graph-task-design.md`) names the operations:
 *   §R3.1 D1-D6  design  — D3 critical path, D4 coverage check, D5 conflict check
 *   §R4.2        the read-only `swarm_graph` tool's actions: coverage, conflicts,
 *                critical_path, frontier, expansion
 *
 * Contract (`.agents/designs/swarm-graph-tool-contract.md` §2.2)
 *   export const OP_NAMES = ['coverage', 'conflicts', 'critical_path', 'frontier', 'expansion']
 *   export function runOp(op, graph, context = {}) -> the §R6.1 envelope
 *
 * `runOp` never prints and never reads a file; the CLI wrappers
 * (`tools/task-graph/cli.mjs`, `.agents/graph/graph-ops.mjs`) do that.
 *
 * The corpus parsing rules are NOT re-implemented here: they live in
 * `derive.mjs` (the `R-*` rules) and this module imports them. The only rules
 * defined here are operation rules (`OP-*`), and they read the graph — they
 * never re-parse an artefact.
 *
 * No dependencies: plain `node`, ESM, node >= 18.
 */

import { longestChain, WRITE_VERB_RE } from './derive.mjs';

/** the five operations, in the order the design names them */
export const OP_NAMES = ['coverage', 'conflicts', 'critical_path', 'frontier', 'expansion'];

/* -------------------------------------------------------------------------- *
 * Vocabulary — ONE place (task-9: "if you map prototype names to design names,
 * do it in ONE place in the code").
 *
 * The design §R2.2 fixes a closed 11-edge enum; the prototype (written first)
 * used its own names, and two of them collide with the design's names while
 * meaning something else. The ops speak the DESIGN vocabulary and keep the
 * prototype name on every edge they touch, so a reader can walk either way.
 * ------------------------------------------------------------------------- */
const DESIGN_EDGE_ENUM = [
  'contains', 'covers', 'depends_on', 'conflicts', 'writes', 'owns',
  'produced', 'evidenced_by', 'discovers', 'promoted_to', 'informs',
];

/** design edge name -> how the prototype expresses it */
const EDGE_VOCABULARY = {
  contains: {
    design: 'contains', prototype: 'contains', arrow: 'same',
    note: 'the prototype also contains work_item→report; the design lists work_item→requirement',
  },
  covers: {
    design: 'covers', prototype: 'satisfies', arrow: 'inverted',
    note: 'design: task→requirement ("covers:" id tokens). prototype: requirement→task. Same relation, opposite arrow.',
  },
  depends_on: {
    design: 'depends_on', prototype: 'depends_on', arrow: 'same',
    note: 'board blocked_by (task level) and requirement source: pointers (work-item level)',
  },
  conflicts: {
    design: 'conflicts', prototype: null, arrow: 'computed',
    note: 'never stored (§R2.2) — computed by the conflicts op from write scopes and ownership claims',
  },
  writes: {
    design: 'writes', prototype: 'writes', arrow: 'same',
    note: 'report prose ("changed X") — an upper bound; the prototype also has task→file from write_scopes',
  },
  owns: {
    design: 'owns', prototype: 'owns', arrow: 'same',
    note: 'the explicit ownership line — the exact claim',
  },
  produced: {
    design: 'produced', prototype: 'produced_by', arrow: 'same',
    note: 'report→task ("produced task-7")',
  },
  evidenced_by: {
    design: 'evidenced_by', prototype: 'evidenced_by', arrow: 'same',
    note: "the requirement block's source: pointer",
  },
  discovers: {
    design: 'discovers', prototype: 'discovers', arrow: 'same',
    note: 'the follow-up marker',
  },
  promoted_to: {
    design: 'promoted_to', prototype: 'promoted_to', arrow: 'same',
    note: "the `discovers:` token in the promoting task's description (rule R-PROMOTED-TO): discovered_work -> task",
  },
  informs: {
    design: 'informs', prototype: 'informs', arrow: 'same',
    note: 'decision file body mention',
  },
};

/** prototype edge names with no design counterpart, and why */
const PROTOTYPE_ONLY_EDGES = {
  references: {
    design: null, status: 'advisory-only',
    note: 'the design keeps text mentions as advisory provenance; they never count toward coverage, dependency or conflict',
  },
  covers: {
    design: null, status: 'advisory-only',
    note: 'prototype: report→requirement (a report names a requirement id). The design reserves `covers` for task→requirement, so this relation has no design name.',
  },
  produces: {
    design: 'produced', status: 'inverted',
    note: 'prototype: task→report (from write_scopes). The design arrow for the same relation runs report→task.',
  },
};

/* -------------------------------------------------------------------------- *
 * Operation rules — the only rules defined here. They read the graph; they do
 * not re-parse the corpus.
 * ------------------------------------------------------------------------- */

/** OP-BOARD-SCOPE-REFERENCES: a file path named in a board task's own text. */
const BOARD_PATH_RE = /(?:^|[\s`("'\[])([.A-Za-z0-9_\-/]+\.(?:md|mjs|js|json|yml|yaml|ps1|txt|svg|html|ts))\b/g;
/** OP-BOARD-WRITE-CLAIM: a line that claims a write (the builder's write verbs + a scope statement). */
const BOARD_WRITE_CLAIM_RE = /(?:write\s+scope|files?\s+(?:i|we)\s+(?:own|wrote|changed|edited)|owned\s+files?)/i;
/** a scope-declaration label ("Write scope: …") enumerates the task's scope; the
 *  paths it lists are the declaration itself, not undeclared writes (audit N2).
 *  Same idea as the builder's SCOPE_LABEL_RE guard on the write-verb heuristic. */
const BOARD_SCOPE_LABEL_RE = /^\s*[*_#`>-]*\s*(?:write\s+)?scopes?\b\s*[:：]/i;

/** OP-SCOPE-OVERLAP: two scopes collide when one is the other, or a directory prefix of it. */
function scopeOverlap(a, b) {
  if (a === b) return { kind: 'exact', shared: [a] };
  if (b.startsWith(`${a}/`)) return { kind: 'prefix', shared: [b] };
  if (a.startsWith(`${b}/`)) return { kind: 'prefix', shared: [a] };
  return null;
}

/** OP-REQUIREMENT-ID: the corpus predates the design's `id:` line (§R2.4), so most
 *  blocks carry no written id. A local id is derived here (never written into a
 *  requirement file) and every entry says whether its id was written or derived. */
function requirementIdentities(reqs) {
  const byWorkItem = new Map();
  for (const r of reqs) {
    const wi = r.props.workItem ?? 'wi:unknown';
    if (!byWorkItem.has(wi)) byWorkItem.set(wi, []);
    byWorkItem.get(wi).push(r);
  }
  const out = new Map();
  for (const [wi, list] of byWorkItem) {
    list.sort((a, b) => (a.derived.line ?? 0) - (b.derived.line ?? 0));
    const stem = wi.replace(/^wi:/, '');
    let ordinal = 0;
    for (const r of list) {
      const segment = r.id.slice(r.id.lastIndexOf(':') + 1);
      const written = segment.startsWith('#') ? null : segment;
      if (written) {
        out.set(r.id, {
          id: written, localId: r.id, idOrigin: 'written',
          workItem: wi, file: r.props.requirementFile, line: r.derived.line,
        });
        continue;
      }
      ordinal += 1;
      const slug = (r.props.text ?? r.label ?? '')
        .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
      out.set(r.id, {
        id: `d${String(ordinal).padStart(2, '0')}`,
        localId: `req:${stem}:d${String(ordinal).padStart(2, '0')}`,
        idOrigin: 'derived',
        idSlug: slug || null,
        workItem: wi, file: r.props.requirementFile, line: r.derived.line,
        corpusId: r.id,
      });
    }
  }
  return out;
}

/** OP-PROMOTION-SIGNAL: a discovered_work node names a live task id in its own text. */
function promotionSignal(node, liveTaskIds) {
  const text = `${node.label} ${node.props.report ?? ''}`;
  /* a whole-id match only: "task-2" must not match inside "task-22" */
  return liveTaskIds.find((id) => new RegExp(`\\b${id}\\b`).test(text)) ?? null;
}

/** OP-DISCOVERY-SHAPE: a discovery marker that carries no content beyond the marker
 *  (a section heading or a bare label) is boilerplate, not a work item. */
const MARKER_WORDS = /follow-?up|followup|未覆盖|未解决|遗留|待办|open items?|not covered|recommend|下一步|next steps?|后续工作|建议/gi;
function discoveryShape(node) {
  const raw = String(node.props.text ?? node.label ?? '');
  const line = raw.trim();
  if (line.startsWith('#')) return 'heading';
  const stripped = line
    .replace(/^[*_#>\-\s]+/, '')
    .replace(/\*\*|__|`/g, '')
    .replace(MARKER_WORDS, '')
    .replace(/[:：\-—–.]+\s*$/, '')
    .trim();
  if (stripped.length === 0) return 'bare-marker';
  if (stripped.length < 8) return 'bare-marker';
  return 'discovery';
}

/** OP-DISCOVERY-PARTITION: classifier v2, the exact 7-step definition of
 *  `.agents/designs/graph-l4-discovery-redesign.md` §4.1 (adopted U5-A). A pure
 *  function of the node text and the existing discoveryShape signal — no file
 *  reads, no derive change. The class is structural only: it is NOT a
 *  live/handled verdict (the staleness axis the design names in §2.3). */
const PARTITION_CLASSES = ['heading', 'bare-marker', 'table-row', 'meta-label', 'report-header', 'prose-mention', 'actionable'];
const REPORT_HEADER_RE = /^(?:Lane|Round|Work item|Produced by|Date|Status)\b/i;
const MARKER_AT_START_RE = /^(?:\*\*)?(?:follow-?up|next step|open item|not covered|recommend|待办|遗留|未覆盖|未解决|后续工作|下一步|建议)/i;
function discoveryPartitionClass(node) {
  const t = String(node.props.text ?? node.label ?? '').trim();
  const signal = discoveryShape(node);
  if (signal === 'heading') return 'heading';                 // step 1
  if (signal === 'bare-marker') return 'bare-marker';         // step 2
  if (t.startsWith('|')) return 'table-row';                  // step 3
  /* step 4: strip leading bullet/quote/number decoration and emphasis */
  const s = t
    .replace(/^[\s>*\-•]+/, '')
    .replace(/^\d+[.)]\s+/, '')
    .replace(/\*\*|__|`/g, '')
    .trim();
  if (/[:：]$/.test(s)) return 'meta-label';                  // step 4
  if (REPORT_HEADER_RE.test(s)) return 'report-header';       // step 5
  if (!MARKER_AT_START_RE.test(s)) return 'prose-mention';    // step 6
  return 'actionable';                                        // step 7
}


/* -------------------------------------------------------------------------- *
 * The five operations, bound to one graph.
 *
 * The op bodies are the prototype's, unchanged: they read the graph and never
 * re-parse an artefact. Binding them to a graph is what lets `runOp` take the
 * graph as an argument instead of importing a builder.
 * ------------------------------------------------------------------------- */
function createOps(graph, board) {
  /* -------------------------------------------------------------------------- *
   * Shared graph accessors
   * ------------------------------------------------------------------------- */
  const nodesById = new Map(graph.nodes.map((n) => [n.id, n]));
  const edgesOfType = (type) => graph.edges.filter((e) => e.type === type);
    const boardTasks = board?.tasks ?? [];

  /** the design's `covers` edge (task→requirement) is the prototype's `satisfies` (requirement→task) */
  const coversEdges = edgesOfType('satisfies');
  /* a dangling source: pointer (props.pointerExists === false) names a report
   * that does not exist — it is flagged, never counted as evidence (audit M1) */
  const evidenceEdges = edgesOfType('evidenced_by').filter((e) => e.props?.pointerExists !== false);
  const coversByRequirement = new Map();
  const coversByTask = new Map();
  for (const e of coversEdges) {
    if (!coversByRequirement.has(e.from)) coversByRequirement.set(e.from, []);
    coversByRequirement.get(e.from).push(e.to);
    if (!coversByTask.has(e.to)) coversByTask.set(e.to, []);
    coversByTask.get(e.to).push(e.from);
  }

  const requirementNodes = graph.nodes.filter((n) => n.type === 'requirement');
  const identities = requirementIdentities(requirementNodes);
  const reqId = (nodeId) => identities.get(nodeId)?.id ?? nodeId.slice(nodeId.lastIndexOf(':') + 1);
  const reqLocalId = (nodeId) => identities.get(nodeId)?.localId ?? nodeId;

  /* -------------------------------------------------------------------------- *
   * Shared finding helpers (redesign U6-B / U6-A). Computed from the answer's
   * own board argument + the graph in memory; ops never reads files.
   * ------------------------------------------------------------------------- */

  /** U6-B: the board-dependency absence (or presence) as a first-class finding,
   *  published in BOTH critical_path.result and frontier.result. The edge count
   *  comes from the answer's own board argument, so the provenance is the
   *  answer's own (design graph-l5-path-redesign.md §3 Option B). */
  function boardDependencyFinding() {
    const blockedByEdges = boardTasks.reduce((n, t) => n + (t.blockedBy ?? []).length, 0);
    const present = blockedByEdges > 0;
    return {
      present,
      boardTasks: boardTasks.length,
      blockedByEdges,
      boardSource: describeBoard(board),
      consequence: present
        ? 'the board DAG is the dependency graph: critical_path reads the board blocked_by edges and frontier blocks a task whose blocker is not completed'
        : 'critical_path falls back to requirement-file edges; frontier cannot block anything — "ready" is only "not completed"',
      remedy: 'swarm_task set_dependencies: blocked_by + expected_revision (CAS); the host refuses self-blocks, nonexistent blockers and cycles',
    };
  }

  /** U6-A: the live task links of a work item — its requirement blocks'
   *  satisfies edges walked to the board tasks they name (the U1 task-covered
   *  notion; satisfies edges only ever target tasks on the board this answer
   *  read). One entry per task, in first-seen order. */
  const taskStatusById = new Map(boardTasks.map((t) => [t.id, t.status]));
  function liveTaskLinksOf(wiId) {
    const links = [];
    const seen = new Set();
    for (const e of coversEdges) {
      if (!e.to.startsWith('task:')) continue;
      const reqNode = nodesById.get(e.from);
      if ((reqNode?.props?.workItem ?? null) !== wiId) continue;
      const taskId = e.to.slice('task:'.length);
      if (seen.has(taskId)) continue;
      seen.add(taskId);
      links.push({ task: taskId, status: taskStatusById.get(taskId) ?? nodesById.get(e.to)?.props?.status ?? null });
    }
    return links;
  }

  /** U6-A: the labelled three-state openness rule (design §3 Option A, with the
   *  adopted defaults: closed requires ALL blocks evidenced; unknown is never
   *  guessed into either bucket). */
  function workItemState(wiId) {
    const blocks = requirementNodes.filter((r) => r.props.workItem === wiId);
    const evidencedBlocks = blocks.filter((r) => evidenceEdges.some((e) => e.from === r.id)).length;
    const liveTaskLinks = liveTaskLinksOf(wiId);
    const openLinks = liveTaskLinks.filter((l) => l.status !== 'completed');
    let openness;
    let notion;
    if (openLinks.length > 0) {
      openness = 'open';
      notion = `open: ${openLinks.length} live task link(s) on ${describeBoard(board)} with status ≠ completed (the task-covered notion)`;
    } else if (liveTaskLinks.length > 0) {
      openness = 'closed';
      notion = 'closed: every live task link is completed (the task-covered notion)';
    } else if (blocks.length > 0 && evidencedBlocks === blocks.length) {
      openness = 'closed';
      notion = 'closed: no task links and every requirement block is report-evidenced by an existing report (the report-evidenced notion; evidence is not acceptance)';
    } else {
      openness = 'unknown';
      notion = 'unknown: neither signal fires — the counts are published, never guessed';
    }
    return { node: wiId, requirementBlocks: blocks.length, evidencedBlocks, liveTaskLinks, openness, notion };
  }

  /** U6-A: reverse-topological order of a depends_on DAG (edges run
   *  dependent → dependency, so dependencies come first). Deterministic: each
   *  ready batch is emitted in sorted order. A cycle yields null — the DAG is
   *  rejected, never sorted into a fake order. */
  function dependencyFirstOrder(nodeIds, depEdges) {
    const depsOf = new Map(nodeIds.map((id) => [id, []]));
    for (const e of depEdges) {
      if (depsOf.has(e.from) && depsOf.has(e.to)) depsOf.get(e.from).push(e.to);
    }
    const emitted = new Set();
    const order = [];
    let remaining = [...nodeIds];
    while (remaining.length > 0) {
      const ready = remaining.filter((id) => depsOf.get(id).every((d) => emitted.has(d))).sort();
      if (ready.length === 0) return null;
      for (const id of ready) {
        emitted.add(id);
        order.push(id);
      }
      remaining = remaining.filter((id) => !emitted.has(id));
    }
    return order;
  }

  /* -------------------------------------------------------------------------- *
   * OP 1 — coverage (design §R3.1 D4)
   * -------------------------------------------------------------------------- */
  function opCoverage() {
    const workItemGroups = new Map();
    for (const r of requirementNodes) {
      const wi = r.props.workItem ?? 'wi:unknown';
      if (!workItemGroups.has(wi)) workItemGroups.set(wi, []);
      workItemGroups.get(wi).push(r);
    }

    const perWorkItem = [];
    for (const [wi, list] of [...workItemGroups].sort()) {
      const coveredIds = [];
      const uncoveredIds = [];
      const reportEvidenceIds = [];
      for (const r of list) {
        const id = reqId(r.id);
        if (coversByRequirement.has(r.id)) coveredIds.push(id);
        else uncoveredIds.push(id);
        if (evidenceEdges.some((e) => e.from === r.id)) reportEvidenceIds.push(id);
      }
      perWorkItem.push({
        workItem: wi,
        requirementFile: list[0]?.props.requirementFile ?? null,
        requirements: list.length,
        coveredByTaskIds: coveredIds,
        /* the array's ACTUAL notion (utility fix U1): satisfies edges only ever
         * target tasks on the board this answer read — a historical task id is
         * never credited here. The label names the board by its own provenance,
         * so a cache-backed board is never called a live board. */
        coveredByTaskIdsNotion: `a task on ${describeBoard(board)} names the requirement id (satisfies edge); a historical task id never appears in this array`,
        uncoveredIds,
        evidencedByReportIds: reportEvidenceIds,
        evidencedByReportIdsNotion: 'an existing report named in the requirement source: field (a dangling pointer is excluded)',
        covered: coveredIds.length,
        uncovered: uncoveredIds.length,
        coverage: `${coveredIds.length}/${list.length}`,
      });
    }

    const uncovered = requirementNodes
      .filter((r) => !coversByRequirement.has(r.id))
      .map((r) => {
        const id = identities.get(r.id);
        const evidence = evidenceEdges
          .filter((e) => e.from === r.id)
          .map((e) => ({ report: e.to.replace(/^report:/, ''), source: e.derived.source, line: e.derived.line }));
        return {
          id: reqId(r.id),
          localId: reqLocalId(r.id),
          idOrigin: id?.idOrigin ?? 'derived',
          corpusId: r.id,
          workItem: r.props.workItem,
          file: r.props.requirementFile,
          line: r.derived.line,
          coveredByTask: false,
          evidencedByReport: evidence.length > 0,
          evidence,
          derived: 'derived: no board task names this requirement id (no `covers` edge exists)',
        };
      });

    const uncoveredByTaskAndReport = uncovered.filter((u) => !u.evidencedByReport);
    const uncoveredBothNodeIds = new Set(
      requirementNodes
        .filter((r) => !coversByRequirement.has(r.id)
          && !evidenceEdges.some((e) => e.from === r.id))
        .map((r) => r.id),
    );
    for (const w of perWorkItem) {
      w.uncoveredByTaskAndReportIds = requirementNodes
        .filter((r) => (r.props.workItem ?? 'wi:unknown') === w.workItem && uncoveredBothNodeIds.has(r.id))
        .map((r) => reqId(r.id));
    }

    /* OP-ID-AMBIGUITY: a requirement id is unique only INSIDE its work item. The
     * design's `covers` edge (task→requirement) is keyed by id alone, so a task
     * that names "R1" names six different requirements in this corpus. */
    const idIndex = new Map();
    for (const r of requirementNodes) {
      const id = reqId(r.id);
      if (!idIndex.has(id)) idIndex.set(id, []);
      idIndex.get(id).push({
        workItem: r.props.workItem ?? 'wi:unknown',
        file: r.props.requirementFile,
        line: r.derived.line,
        localId: r.id,
      });
    }
    const idCollisions = [...idIndex.entries()]
      .filter(([, list]) => list.length > 1)
      .map(([id, list]) => ({
        id,
        count: list.length,
        workItems: [...new Set(list.map((o) => o.workItem))],
        occurrences: list,
        derived: 'derived: the same requirement id string appears in more than one requirement set — the id alone is not a key',
      }))
      .sort((a, b) => b.count - a.count || a.id.localeCompare(b.id));

    const coveredWithTask = requirementNodes.filter((r) => coversByRequirement.has(r.id));
    const orphanTasks = graph.nodes
      .filter((n) => n.type === 'task' && !coversByTask.has(n.id))
      .map((n) => ({
        task: n.props.boardId,
        subject: n.label,
        status: n.props.status,
        derived: 'derived: no requirement block names this task id — no `covers` edge points at it',
      }));

    const ghostTasks = graph.nodes
      .filter((n) => n.type === 'historical_task')
      .map((n) => ({
        task: n.props.boardId,
        firstSeenIn: n.derived.source,
        line: n.derived.line,
        onLiveBoard: false,
      }));

    const written = [...identities.values()].filter((i) => i.idOrigin === 'written');
    const derivedIds = [...identities.values()].filter((i) => i.idOrigin === 'derived');

    return {
      denominator: {
        requirementBlocks: requirementNodes.length,
        requirementSets: workItemGroups.size,
        boardTasks: boardTasks.length,
        writtenIds: written.length,
        derivedIds: derivedIds.length,
        laneReports: graph.nodes.filter((n) => n.type === 'report').length,
      },
      metric: 'a requirement is COVERED when a board task names its id (design `covers`, task→requirement); `evidencedByReport` is reported separately and never counted as coverage',
      idOrigins: {
        written: written.length,
        derived: derivedIds.length,
        note: 'the corpus predates the design §R2.4 `id:` line convention; derived ids exist only in this output and are never written into a requirement file',
        derivedIds: derivedIds.map((i) => ({
          localId: i.localId, corpusId: i.corpusId, workItem: i.workItem, file: i.file, line: i.line, slug: i.idSlug,
        })),
      },
      perWorkItem,
      coverageCounts: {
        coveredByTask: coveredWithTask.length,
        uncoveredByTask: uncovered.length,
        uncoveredByTaskAndReport: uncoveredByTaskAndReport.length,
        uncoveredByTaskButEvidencedByReport: uncovered.length - uncoveredByTaskAndReport.length,
        denominator: requirementNodes.length,
        definition: 'COVERED = a board task names the requirement id (design `covers`, task→requirement). `evidencedByReport` is reported separately and is never counted as coverage; every number here carries its denominator.',
      },
      /* utility fix U1: the headline is three labelled numbers, not the
       * strictest alone. reportEvidenced counts ONLY requirements with no task
       * coverage, so the three numbers partition the denominator. */
      coverageHeadline: {
        taskCovered: coveredWithTask.length,
        reportEvidenced: uncovered.length - uncoveredByTaskAndReport.length,
        genuinelyUncovered: uncoveredByTaskAndReport.length,
        denominator: requirementNodes.length,
        notions: {
          taskCovered: `a task on ${describeBoard(board)} names the requirement id (design covers / prototype satisfies); a historical task id is not counted`,
          reportEvidenced: 'no board task covers the requirement, but an existing report named in its source: field evidences it (a dangling pointer is excluded)',
          genuinelyUncovered: 'neither a board task nor an existing report evidences the requirement',
        },
        reconciliation: 'taskCovered + reportEvidenced + genuinelyUncovered = denominator; the three numbers partition the requirement blocks',
      },
      uncovered,
      uncoveredByTaskAndReport,
      idCollisions,
      ambiguousIdCount: idCollisions.length,
      ambiguousIdOccurrences: idCollisions.reduce((n, c) => n + c.count, 0),
      coveredByTask: coveredWithTask.map((r) => ({
        id: reqId(r.id),
        localId: reqLocalId(r.id),
        idOrigin: identities.get(r.id)?.idOrigin ?? 'derived',
        workItem: r.props.workItem,
        file: r.props.requirementFile,
        line: r.derived.line,
        tasks: coversByRequirement.get(r.id).map((t) => t.replace(/^task:/, '')),
      })),
      orphanTasks,
      ghostTasks: { count: ghostTasks.length, tasks: ghostTasks },
    };
  }

  /* -------------------------------------------------------------------------- *
   * OP 2 — conflicts (design §R3.1 D5)
   * -------------------------------------------------------------------------- */
  function opConflicts() {
    /* (a) pairs of board tasks whose write scopes intersect */
    const scopeIntersections = [];
    for (let i = 0; i < boardTasks.length; i++) {
      for (let j = i + 1; j < boardTasks.length; j++) {
        const a = boardTasks[i];
        const b = boardTasks[j];
        const aScopes = a.writeScopes ?? [];
        const bScopes = b.writeScopes ?? [];
        const shared = [];
        const kinds = new Set();
        for (const sa of aScopes) {
          for (const sb of bScopes) {
            const hit = scopeOverlap(sa, sb);
            if (!hit) continue;
            kinds.add(hit.kind);
            for (const p of hit.shared) if (!shared.includes(p)) shared.push(p);
          }
        }
        if (!shared.length) continue;
        scopeIntersections.push({
          tasks: [a.id, b.id],
          subjects: [a.subject, b.subject],
          statuses: [a.status, b.status],
          sharedScopes: shared,
          kinds: [...kinds],
          derived: `derived: board write_scopes of ${a.id} and ${b.id} intersect (${kinds.has('prefix') ? 'a directory prefix of the other' : 'the same scope'})`,
          source: `${describeBoard(board)} write_scopes (see inputs.board.source)`,
        });
      }
    }

    /* (a-bis) one task declaring a scope that is a directory prefix of its own other scope */
    const intraTaskPrefixScopes = [];
    for (const t of boardTasks) {
      const scopes = t.writeScopes ?? [];
      for (let i = 0; i < scopes.length; i++) {
        for (let j = i + 1; j < scopes.length; j++) {
          const hit = scopeOverlap(scopes[i], scopes[j]);
          if (!hit || hit.kind !== 'prefix') continue;
          intraTaskPrefixScopes.push({
            task: t.id,
            scopes: [scopes[i], scopes[j]],
            derived: `derived: task ${t.id} declares a directory scope and a file scope under it (design §R3.1 D6: narrow the directory to files)`,
          });
        }
      }
    }

    /* (a-ter) a board task names a file in its own text that its write_scopes do not cover */
    const undeclaredScopeWrites = [];
    for (const t of boardTasks) {
      const declared = t.writeScopes ?? [];
      const text = String(t.description ?? t.text ?? '');
      const lines = text.split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const isWriteLine = (WRITE_VERB_RE.test(line) || BOARD_WRITE_CLAIM_RE.test(line))
          && !BOARD_SCOPE_LABEL_RE.test(line);
        if (!isWriteLine) continue;
        for (const m of line.matchAll(BOARD_PATH_RE)) {
          const p = m[1];
          const covered = declared.some((s) => p === s || p.startsWith(`${s}/`));
          if (covered) continue;
          undeclaredScopeWrites.push({
            task: t.id,
            path: p,
            declaredWriteScopes: declared,
            evidence: line.trim().slice(0, 200),
            derived: `derived: board task ${t.id} names ${p} in a write claim, but no write_scope of that task covers it`,
            source: `${describeBoard(board)} task text`,
            line: i + 1,
          });
        }
      }
    }

    /* (b) files claimed by two different lanes — the exact ownership statement */
    const ownsByFile = new Map();
    for (const e of edgesOfType('owns')) {
      const file = e.to.replace(/^file:/, '');
      if (!ownsByFile.has(file)) ownsByFile.set(file, []);
      ownsByFile.get(file).push({ report: e.derived.source, line: e.derived.line, evidence: e.derived.evidence ?? null });
    }
    const twoLaneFileClaims = [...ownsByFile.entries()]
      .filter(([, claims]) => new Set(claims.map((c) => c.report)).size > 1)
      .map(([file, claims]) => ({
        path: file,
        claims: claims.length,
        lanes: [...new Set(claims.map((c) => c.report))],
        evidence: claims,
        derived: 'derived: two report nodes carry an `owns` edge to the same file (design §R2.2 owns)',
      }))
      .sort((a, b) => b.claims - a.claims);

    /* supporting: files rewritten by more than one report (the write-verb upper bound) */
    const writesByFile = new Map();
    for (const e of edgesOfType('writes')) {
      if (!e.from.startsWith('report:')) continue;
      const file = e.to.replace(/^file:/, '');
      if (!writesByFile.has(file)) writesByFile.set(file, []);
      writesByFile.get(file).push({ report: e.derived.source, line: e.derived.line });
    }
    const multiWriterFiles = [...writesByFile.entries()]
      .filter(([, w]) => new Set(w.map((x) => x.report)).size > 1)
      .map(([file, w]) => ({
        path: file,
        writes: w.length,
        lanes: [...new Set(w.map((x) => x.report))],
        evidence: w.slice(0, 8),
        derived: 'derived: more than one report carries a `writes` edge to this file (an upper bound — the write verb is a heuristic)',
      }))
      .sort((a, b) => b.writes - a.writes);

    const declaredScopeSet = new Set(boardTasks.flatMap((t) => t.writeScopes ?? []));

    return {
      denominator: {
        boardTasks: boardTasks.length,
        declaredWriteScopes: declaredScopeSet.size,
        filesWithOwnershipClaims: ownsByFile.size,
        filesWrittenByAnyReport: writesByFile.size,
      },
      scopeIntersections,
      scopeIntersectionCount: scopeIntersections.length,
      intraTaskPrefixScopes,
      undeclaredScopeWrites,
      twoLaneFileClaims,
      twoLaneFileClaimCount: twoLaneFileClaims.length,
      multiWriterFiles,
      multiWriterFileCount: multiWriterFiles.length,
      declaredScopes: [...declaredScopeSet],
    };
  }

  /* -------------------------------------------------------------------------- *
   * OP 3 — critical_path (design §R3.1 D3)
   * -------------------------------------------------------------------------- */
  function opCriticalPath() {
    const boardDeps = edgesOfType('depends_on').filter((e) => e.from.startsWith('task:') && e.to.startsWith('task:'));
    const workItemDeps = edgesOfType('depends_on').filter((e) => e.from.startsWith('wi:') && e.to.startsWith('wi:'));

    const useBoard = boardDeps.length > 0;
    const source = useBoard ? 'board blocked_by' : 'requirement-file dependency edges';
    const deps = useBoard ? boardDeps : workItemDeps;
    const boardLabel = describeBoard(board);

    const adj = new Map();
    for (const e of deps) {
      if (!adj.has(e.from)) adj.set(e.from, []);
      adj.get(e.from).push(e.to);
    }
    const keys = useBoard
      ? boardTasks.map((t) => `task:${t.id}`)
      : [...new Set(deps.flatMap((e) => [e.from, e.to]))];
    const chain = longestChain(adj, keys);

    /* every chain of the maximum length, with its evidence — the leaf is part of
       the path, so the edge into it is one of the chain's edges */
    const chainEdges = chain.path.slice(0, -1).map((from, i) => {
      const to = chain.path[i + 1];
      const e = deps.find((d) => d.from === from && d.to === to);
      return {
        from, to,
        via: e?.props?.via ?? null,
        source: e?.derived?.source ?? null,
        line: e?.derived?.line ?? null,
        evidence: e?.derived?.evidence ?? null,
      };
    });

    /* a cycle is reported, never sorted away */
    const cycles = chain.cycles ?? [];
    const cycleMembers = [...new Set(cycles.flatMap((c) => c.members))].sort();

    /* The gating item is the last node of the chain — the item every other node
       in the chain waits for. Its downstream is what it BLOCKS, never what it
       waits for: the board edge runs from the blocked task to its blocker, so
       the dependents of a node are the edges that point AT it. */
    const gatingId = chain.path[chain.path.length - 1] ?? null;
    const downstream = new Set();
    const gateDependencies = new Set();
    if (gatingId) {
      /* the nodes the gate waits for */
      const depStack = [gatingId];
      const depSeen = new Set([gatingId]);
      while (depStack.length) {
        const cur = depStack.pop();
        for (const e of deps) {
          if (e.from !== cur) continue;
          if (depSeen.has(e.to)) continue;
          depSeen.add(e.to);
          gateDependencies.add(e.to);
          depStack.push(e.to);
        }
      }
      /* the nodes the gate blocks */
      const downStack = [gatingId];
      const downSeen = new Set([gatingId]);
      while (downStack.length) {
        const cur = downStack.pop();
        for (const e of deps) {
          if (e.to !== cur) continue;
          if (downSeen.has(e.from)) continue;
          downSeen.add(e.from);
          downstream.add(e.from);
          downStack.push(e.from);
        }
      }
      /* in a cycle a node can be both; the gate never waits for what it blocks */
      for (const d of gateDependencies) downstream.delete(d);
    }
    const gatedCounts = (nodeId) => {
      const wi = nodeId.replace(/^wi:/, '');
      return {
        requirementBlocks: requirementNodes.filter((r) => r.props.workItem === nodeId).length,
        laneReports: graph.nodes.filter((n) => n.type === 'report' && n.props.workItem === nodeId).length,
        downstreamWorkItems: [...downstream].filter((d) => d.startsWith('wi:')).length,
      };
    };

    const boardChainLength = useBoard ? chain.length : longestChain(
      new Map(boardTasks.map((t) => [`task:${t.id}`, (t.blockedBy ?? []).map((b) => `task:${b}`)])),
      boardTasks.map((t) => `task:${t.id}`),
    ).length;

    /* U6-A gate semantics (design graph-l5-path-redesign.md §3 Option A, the
     * adopted conservative defaults). The wi-level fields describe the
     * requirement-file DAG; when board blocked_by edges exist the board DAG is
     * task-level and the wi DAG is empty — frontier states the board's own
     * readiness rule there, so no work-item readiness is smuggled in. */
    const dagWiNodes = [...new Set(deps.flatMap((e) => [e.from, e.to]))]
      .filter((id) => id.startsWith('wi:')).sort();
    const wiDagEdges = deps.filter((e) => e.from.startsWith('wi:') && e.to.startsWith('wi:'));
    const nodeStates = dagWiNodes.map(workItemState);
    const stateByNode = new Map(nodeStates.map((s) => [s.node, s]));
    const order = dependencyFirstOrder(dagWiNodes, wiDagEdges);
    const actionableOrder = order === null
      ? null
      : order.map((id) => ({ node: id, openness: stateByNode.get(id)?.openness ?? 'unknown' }));
    const firstOpenId = order === null ? null : (order.find((id) => stateByNode.get(id)?.openness === 'open') ?? null);
    const firstActionable = firstOpenId ? stateByNode.get(firstOpenId) : null;
    const firstActionableNote = firstActionable
      ? 'the first node in actionableOrder whose openness is open (conservative rule: unknown is NOT actionable)'
      : order === null
        ? 'the DAG is rejected rather than sorted: a dependency cycle was detected, so no actionable order or firstActionable is published'
        : useBoard
          ? 'the board DAG is task-level; work-item actionability is not computed from it — frontier states the board\'s own readiness rule'
          : dagWiNodes.length === 0
            ? 'the depends_on DAG carries no work-item node, so no work-item order exists'
            : 'no node in the depends_on DAG is open (conservative rule: unknown is NOT actionable); see corpusDependencyFinding';

    /* the longest chain restricted to non-closed nodes — the all-nodes view
     * above stays; this one drops closed gates so a closed gate never headlines
     * as something to wait for */
    const nonClosedWi = dagWiNodes.filter((id) => stateByNode.get(id)?.openness !== 'closed');
    const openAdj = new Map();
    for (const e of wiDagEdges) {
      if (!nonClosedWi.includes(e.from) || !nonClosedWi.includes(e.to)) continue;
      if (!openAdj.has(e.from)) openAdj.set(e.from, []);
      openAdj.get(e.from).push(e.to);
    }
    const openChainWalk = longestChain(openAdj, nonClosedWi);
    const openChain = openChainWalk.path.length > 0
      ? {
          lengthInNodes: openChainWalk.path.length,
          lengthInEdges: openChainWalk.path.length - 1,
          path: openChainWalk.path,
          notion: 'the longest chain restricted to non-closed nodes (open + unknown); a closed gate is excluded',
        }
      : null;
    const openChainNote = openChain
      ? null
      : 'no chain of non-closed work items exists — every node in the depends_on DAG is closed, or the DAG is empty';

    /* the disconnected-open-item finding: the DAG carries no open node, so the
     * open work items with live task links are named here instead of being
     * silently absent from the order */
    let corpusDependencyFinding = null;
    if (!useBoard && firstActionable === null) {
      const dagNodeSet = new Set(dagWiNodes);
      const allWiIds = [...new Set([
        ...graph.nodes.filter((n) => n.type === 'work_item').map((n) => n.id),
        ...requirementNodes.map((r) => r.props.workItem ?? 'wi:unknown'),
      ])].sort();
      corpusDependencyFinding = {
        present: true,
        disconnectedOpenWorkItems: allWiIds
          .filter((id) => !dagNodeSet.has(id))
          .map(workItemState)
          .filter((s) => s.openness === 'open'),
        consequence: 'the dependency graph connects only closed/unknown work items; the open work item(s) with live task links have no depends_on edge',
        remedy: 'record the round plan as board blocked_by edges via swarm_task set_dependencies (blocked_by + expected_revision); the corpus fallback cannot manufacture a plan',
        notion: 'corpus-derived openness (the nodeStates rule); the board is named by its own provenance',
      };
    }
    const gatingOpenness = gatingId
      ? (gatingId.startsWith('wi:')
        ? (stateByNode.get(gatingId)?.openness ?? 'unknown')
        : (taskStatusById.get(gatingId.slice('task:'.length)) === 'completed' ? 'closed' : 'open'))
      : null;

    return {
      source,
      sourceReason: useBoard
        ? `${boardLabel} carries ${boardDeps.length} blocked_by edge(s) across ${boardTasks.length} tasks, so the board DAG is the dependency graph`
        : boardIsPresent(board)
          ? `${boardLabel} carries 0 blocked_by edges across ${boardTasks.length} tasks — the board has no dependency structure at all — so the requirement-file dependency edges (${workItemDeps.length} edges, rule R-WORKITEM-DEP) are the only depends_on edges that exist`
          : `no board was read (the board is absent), so the requirement-file dependency edges (${workItemDeps.length} edges, rule R-WORKITEM-DEP) are the only depends_on edges that exist`,
      denominator: {
        boardTasks: boardTasks.length,
        boardTasksWithBlockers: boardTasks.filter((t) => (t.blockedBy ?? []).length > 0).length,
        boardDependencyEdges: boardDeps.length,
        requirementFileDependencyEdges: workItemDeps.length,
        openWorkItems: nodeStates.filter((s) => s.openness === 'open').length,
        closedWorkItems: nodeStates.filter((s) => s.openness === 'closed').length,
        unknownWorkItems: nodeStates.filter((s) => s.openness === 'unknown').length,
      },
      boardChainLength,
      longestChain: {
        length: chain.path.length,
        lengthInNodes: chain.path.length,
        lengthInEdges: chainEdges.length,
        path: chain.path,
        edges: chainEdges,
        cycleMembers,
      },
      gatingItem: gatingId
        ? {
            node: gatingId,
            label: nodesById.get(gatingId)?.label ?? gatingId,
            type: nodesById.get(gatingId)?.type ?? null,
            gates: gatedCounts(gatingId),
            downstream: [...downstream],
            openness: gatingOpenness,
            derived: 'derived: the last node of the longest depends_on chain is the item every other node in the chain waits for',
          }
        : null,
      allDependencyEdges: deps.map((e) => ({
        from: e.from, to: e.to,
        via: e.props?.via ?? null,
        source: e.derived?.source ?? null,
        line: e.derived?.line ?? null,
      })),
      cycleDetected: cycles.length > 0,
      note: cycles.length > 0
        ? `the DAG is rejected rather than sorted: a dependency cycle was detected among ${cycleMembers.join(', ')} — the chain above is the longest simple path through it, not a sorted one`
        : 'the DAG is rejected rather than sorted if a cycle appears; this corpus has none',
      /* U6-A / U6-B redesign fields (graph-redesign-impl I3/I4) */
      dependencySemantics: 'depends_on edges run dependent → dependency (B cites A ⇒ B depends on A). The gate is what the chain waits for; execution order is the reverse of the chain — the gate first when it is open. A closed gate\'s downstream is unblocked, not blocked.',
      nodeStates,
      actionableOrder,
      firstActionable,
      firstActionableNote,
      openChain,
      openChainNote,
      corpusDependencyFinding,
      boardDependencyFinding: boardDependencyFinding(),
    };
  }

  /* -------------------------------------------------------------------------- *
   * OP 4 — frontier (design §R4.2 action `frontier`)
   * -------------------------------------------------------------------------- */
  function opFrontier() {
    const completed = new Set(boardTasks.filter((t) => t.status === 'completed').map((t) => t.id));
    const ready = [];
    const blocked = [];
    const done = [];
    for (const t of boardTasks) {
      const unmet = (t.blockedBy ?? []).filter((b) => !completed.has(b));
      const entry = {
        task: t.id,
        subject: t.subject,
        status: t.status,
        blockers: t.blockedBy ?? [],
        unmetBlockers: unmet,
        coversRequirementIds: (coversByTask.get(`task:${t.id}`) ?? []).map((r) => reqId(r)),
        coversNothing: !(coversByTask.get(`task:${t.id}`) ?? []).length,
        derived: 'derived: board status + board blocked_by',
        source: describeBoard(board),
      };
      if (t.status === 'completed') done.push(entry);
      else if (unmet.length) blocked.push(entry);
      else ready.push(entry);
    }

    /* a requirement with no task at all — a different list from "task ready" */
    const requirementsWithNoTask = requirementNodes
      .filter((r) => !coversByRequirement.has(r.id))
      .map((r) => {
        const id = identities.get(r.id);
        return {
          id: reqId(r.id),
          localId: reqLocalId(r.id),
          idOrigin: id?.idOrigin ?? 'derived',
          workItem: r.props.workItem,
          file: r.props.requirementFile,
          line: r.derived.line,
          tasksForThisRequirement: 0,
          derived: 'derived: no board task names this requirement id, so there is nothing to be ready',
        };
      });

    const requirementsWithATask = requirementNodes
      .filter((r) => coversByRequirement.has(r.id))
      .map((r) => ({
        id: reqId(r.id),
        localId: reqLocalId(r.id),
        workItem: r.props.workItem,
        file: r.props.requirementFile,
        line: r.derived.line,
        tasks: coversByRequirement.get(r.id).map((t) => t.replace(/^task:/, '')),
      }));

    return {
      denominator: {
        boardTasks: boardTasks.length,
        completedTasks: completed.size,
        readyTasks: ready.length,
        blockedTasks: blocked.length,
        requirementBlocks: requirementNodes.length,
        requirementsWithNoTask: requirementsWithNoTask.length,
      },
      readyTasks: ready,
      blockedTasks: blocked,
      completedTasks: done,
      requirementsWithNoTask,
      requirementsWithATask,
      readyMeaning: 'the board status is not completed and every blocker names a board task whose status is completed — the board\'s own rule, so the graph and the board never disagree about readiness. A blocker that names no task is not completed, so the task is not ready.',
      note: '"ready" = the rule in readyMeaning. A requirement with no task is not a ready task: it has no task at all.',
      /* U6-B: the same absence finding critical_path publishes — the board's
       * own dependency structure, never a work-item readiness rule (contract
       * §3.4 / C9). */
      boardDependencyFinding: boardDependencyFinding(),
    };
  }

  /* -------------------------------------------------------------------------- *
   * OP 5 — expansion (design §R3.2, §R4.2 action `expansion`)
   * -------------------------------------------------------------------------- */
  function opExpansion() {
    const liveTaskIds = boardTasks.map((t) => t.id);
    const discovered = graph.nodes.filter((n) => n.type === 'discovered_work');
    const unpromoted = [];
    const promoted = [];
    const shapeCounts = { discovery: 0, heading: 0, 'bare-marker': 0 };
    const shapeExamples = { heading: [], 'bare-marker': [] };
    /* U5-A partition (classifier v2): every node keeps its place; the headline
     * counts only the content-bearing class, and every excluded class carries
     * auditable examples. */
    const partitionCounts = Object.fromEntries(PARTITION_CLASSES.map((cls) => [cls, 0]));
    const partitionExamples = Object.fromEntries(
      PARTITION_CLASSES.filter((cls) => cls !== 'actionable').map((cls) => [cls, []]),
    );
    const actionableEntries = [];

    /* Two promotion routes, never blurred:
     *   1. the board records it — a `discovers:` token in the promoting task's
     *      description yields a promoted_to edge (rule R-PROMOTED-TO). This is
     *      the design's route (design §R2.2) and the authoritative one.
     *   2. the fallback — the discovery's own text names a live task id
     *      (OP-PROMOTION-SIGNAL). It was the only route before the token
     *      existed, so it is kept and reported separately. */
    const promotedByToken = new Map();
    for (const e of edgesOfType('promoted_to')) {
      const taskId = String(e.to).replace(/^task:/, '');
      if (!promotedByToken.has(e.from)) promotedByToken.set(e.from, []);
      promotedByToken.get(e.from).push({ task: taskId, token: e.props?.token ?? e.derived?.evidence ?? null });
    }

    for (const d of discovered) {
      const tokenRoutes = promotedByToken.get(d.id) ?? [];
      const tokenTask = tokenRoutes.length > 0 ? tokenRoutes[0].task : null;
      const textTask = tokenTask ? null : promotionSignal(d, liveTaskIds);
      const promotedTo = tokenTask ?? textTask;
      const promotionRoute = tokenTask ? 'discovers-token' : (textTask ? 'text-signal' : null);
      const shape = discoveryShape(d);
      shapeCounts[shape] = (shapeCounts[shape] ?? 0) + 1;
      if (shape !== 'discovery' && shapeExamples[shape].length < 6) {
        shapeExamples[shape].push({ report: d.props.report, line: d.props.line, text: d.label });
      }
      const partitionClass = discoveryPartitionClass(d);
      partitionCounts[partitionClass] += 1;
      if (partitionClass !== 'actionable' && partitionExamples[partitionClass].length < 6) {
        partitionExamples[partitionClass].push({ node: d.id, report: d.props.report, line: d.props.line, text: d.label });
      }
      const entry = {
        node: d.id,
        text: d.label,
        report: d.props.report,
        line: d.props.line,
        source: d.derived.source,
        signal: shape,
        partitionClass,
        promotedTo,
        promotionRoute,
        promotionEvidence: tokenTask ? (tokenRoutes[0].token ?? null) : null,
        derived: promotedTo
          ? (promotionRoute === 'discovers-token'
            ? 'derived: the report line carries a follow-up marker (rule R-REPORT-FOLLOWUP); a board task promotes it with a `discovers:` token (rule R-PROMOTED-TO)'
            : 'derived: the report line carries a follow-up marker (rule R-REPORT-FOLLOWUP); the discovery text names a live task id (OP-PROMOTION-SIGNAL)')
          : 'derived: the report line carries a follow-up marker (rule R-REPORT-FOLLOWUP); no board task names it',
      };
      if (partitionClass === 'actionable') {
        /* U5-C: the ready-to-paste promotion token — the node-id spelling
         * parseDiscoveryToken already accepts (derive.mjs), built by pure
         * string manipulation from the node's props; no file reads. */
        const reportFile = String(d.props.report ?? '').replace(/^.*[\\/]/, '');
        entry.promotionToken = `discovered:${reportFile}:${d.props.line}`;
        actionableEntries.push(entry);
      }
      if (promotedTo) promoted.push(entry);
      else unpromoted.push(entry);
    }

    const danglingTaskReferences = edgesOfType('produced_by')
      .filter((e) => e.to.startsWith('histtask:'))
      .map((e) => ({
        report: e.from.replace(/^report:/, ''),
        task: e.to.replace(/^histtask:/, ''),
        source: e.derived.source,
        line: e.derived.line,
        evidence: e.derived.evidence ?? null,
        /* the board is named by its own provenance (utility fix U4, the F8 gap):
         * a cache-backed board is never called a live board in an answer string */
        derived: `derived: the report names a task id absent from ${boardIsPresent(board) ? describeBoard(board) : 'the board (no board was read)'} (rule R-HIST-TASK-REF) — a ghost task`,
      }));

    /* standing decisions (utility fix U3): every decision record, its
     * open-decision lines (R-DECISION-OPEN) and what it informs — the open work
     * the reports never carried. Read from the graph; no artefact is re-parsed. */
    const informsEdges = edgesOfType('informs');
    const decisionNodes = graph.nodes.filter((n) => n.type === 'decision');
    const standingDecisions = decisionNodes.map((n) => ({
      decision: n.id,
      path: n.props.path ?? null,
      title: n.props.title ?? n.label,
      openDecisionLines: n.props.openDecisionLines ?? [],
      informs: informsEdges.filter((e) => e.from === n.id).map((e) => e.to),
      derived: 'derived: one node per decision record (R-DECISION-NODE); an open-decision line carries R-DECISION-OPEN',
    }));
    const openDecisionLineCount = standingDecisions.reduce((sum, d) => sum + d.openDecisionLines.length, 0);

    const reportsWithoutWorkItem = graph.nodes
      .filter((n) => n.type === 'report' && !n.props.workItem)
      .map((n) => ({
        report: n.props.path,
        line: n.derived.line,
        derived: 'derived: no work-item stem claims this report by file-name prefix and the report header names none (rules R-WORKITEM-PREFIX / R-REPORT-OWNERSHIP)',
      }));

    const promotionFacts = graph.findings?.promotions ?? {};
    const byToken = promoted.filter((e) => e.promotionRoute === 'discovers-token').length;
    const byText = promoted.filter((e) => e.promotionRoute === 'text-signal').length;
    const tokensRead = promotionFacts.tokensRead ?? 0;
    const tokensUnresolved = promotionFacts.unresolved ?? 0;

    return {
      denominator: {
        discoveredWorkNodes: discovered.length,
        unpromoted: unpromoted.length,
        promoted: promoted.length,
        actionableDiscoveredWork: partitionCounts.actionable,
        boilerplateDiscoveredWork: discovered.length - partitionCounts.actionable,
        liveBoardTasks: liveTaskIds.length,
        ghostTaskIds: new Set(danglingTaskReferences.map((d) => d.task)).size,
        laneReports: graph.nodes.filter((n) => n.type === 'report').length,
        promotionsByToken: byToken,
        promotionsByTextSignal: byText,
        promotionTokensRead: tokensRead,
        promotionTokensUnresolved: tokensUnresolved,
        decisionRecords: decisionNodes.length,
        openDecisionLines: openDecisionLineCount,
      },
      promotionSignal: `a discovered_work node counts as promoted when a board task carries it. Route 1 (authoritative, the design §R2.2 promoted_to edge): the promoting task's description carries a \`discovers:\` token that names the discovery — ${tokensRead} token(s) were read from the board, ${byToken} discovery node(s) were promoted that way and ${tokensUnresolved} token(s) named no discovery. Route 2 (fallback, OP-PROMOTION-SIGNAL): the discovery's own text names a live task id — ${byText} node(s) were promoted that way. The two routes are counted separately so they are never blurred.`,
      unpromotedDiscoveredWork: unpromoted,
      promotedDiscoveredWork: promoted,
      discoveryShape: {
        counts: shapeCounts,
        note: 'OP-DISCOVERY-SHAPE: a marker that carries no content beyond the marker word (a section heading or a bare label) is boilerplate, not a work item. The counts say how many of the current nodes would survive a fixed-shape parser (design §R3.2 step 1).',
        examples: shapeExamples,
      },
      /* U5-A: the 7-class partition (classifier v2, design §4.1). The raw keys
       * above stay unchanged; the headline names the actionable count with its
       * notion — structural class only, never a live/handled verdict. */
      discoveryPartition: {
        counts: partitionCounts,
        examples: partitionExamples,
        reconciliation: 'actionable + excluded = discoveredWorkNodes',
        notion: 'structural class of the marker line; NOT a live/handled verdict',
      },
      actionableDiscoveredWork: actionableEntries,
      headline: `${partitionCounts.actionable} content-bearing follow-up lines of ${discovered.length} markers; structural class only — handled items are not detectable yet`,
      ghostTasks: danglingTaskReferences,
      reportsWithoutWorkItem,
      standingDecisions,
    };
  }
  return {
    coverage: opCoverage,
    conflicts: opConflicts,
    critical_path: opCriticalPath,
    frontier: opFrontier,
    expansion: opExpansion,
  };
}

/* -------------------------------------------------------------------------- *
 * The board the answer read.
 *
 * "No board" and "a board that holds no task" are different facts: the first
 * is a degradation, the second is a measurement. The presence flag travels
 * with the board (derive.mjs publicBoard), so the two never collapse into
 * "no tasks".
 * ------------------------------------------------------------------------- */
const boardIsPresent = (board) =>
  board !== null && board !== undefined && board.present !== false;

/** the file the board was read from, when the board records one */
const boardPath = (board) => {
  if (!boardIsPresent(board)) return null;
  if (typeof board.path === 'string' && board.path.trim() !== '') return board.path.trim();
  const capturedBy = typeof board.capturedBy === 'string' ? board.capturedBy : '';
  const m = capturedBy.match(/([A-Za-z0-9._\\/-]*\.agents[\\/][A-Za-z0-9._\\/-]*\.json)/i);
  return m ? m[1] : null;
};

/**
 * How the answer names the board it read. The wording states the board's own
 * provenance — a live board, a snapshot cache, or a board file of some other
 * kind — and never calls a file-backed board a live board.
 */
const describeBoard = (board) => {
  if (!boardIsPresent(board)) return 'no board was read (the board is absent)';
  const capturedBy = typeof board.capturedBy === 'string' ? board.capturedBy : '';
  const path = boardPath(board);
  if (/cache/i.test(capturedBy)) {
    return path ? `the board snapshot cache (${path})` : 'the board snapshot cache';
  }
  if (/\blive\b|team_task_list|board relay/i.test(capturedBy)) return 'the live board';
  return capturedBy ? `the board "${capturedBy}"` : 'the board supplied by the caller';
};

/* -------------------------------------------------------------------------- *
 * The envelope — every answer carries `degraded` and a reason (§R6.1), and a
 * count never appears without its denominator.
 *
 * The shape is the contract's, exactly: `{ op, degraded, degradedReason,
 * degradationChecks, vocabulary, inputs, denominator, result }`. The op-specific
 * payload lives under `result`; the plugin tool copies that key straight into
 * its own answer, so the key is part of the contract.
 * ------------------------------------------------------------------------- */
function envelope(op, payload, checks, graph, context, board) {
  const degradedChecks = checks.map((c) => ({ check: c.check, ok: c.ok, detail: c.detail }));
  const failed = degradedChecks.filter((c) => !c.ok);
  return {
    op,
    degraded: failed.length > 0,
    degradedReason: failed.length
      ? failed.map((c) => `${c.check}: ${c.detail}`).join('; ')
      : null,
    degradationChecks: degradedChecks,
    vocabulary: {
      designEdgeEnum: DESIGN_EDGE_ENUM,
      mapping: EDGE_VOCABULARY,
      prototypeOnlyEdges: PROTOTYPE_ONLY_EDGES,
      note: 'ops emit the DESIGN edge name; the prototype name is kept so an element can be walked back to the prototype graph',
    },
    inputs: {
      graph: {
        nodes: graph.counts?.nodes ?? graph.nodes.length,
        edges: graph.counts?.edges ?? graph.edges.length,
        nodesByType: graph.counts?.nodesByType ?? null,
        edgesByType: graph.counts?.edgesByType ?? null,
        source: 'the graph handed to runOp (derived by tools/task-graph/derive.mjs)',
        root: context.root ?? null,
      },
      /* the board the answer read — null when no board was read, so "no board"
         and "a board that holds no task" stay apart */
      board: boardIsPresent(board)
        ? {
            present: true,
            empty: (Array.isArray(board?.tasks) ? board.tasks.length : 0) === 0,
            capturedAt: board?.capturedAt ?? null,
            source: board?.capturedBy ?? null,
            tasks: Array.isArray(board?.tasks) ? board.tasks.length : 0,
            path: boardPath(board),
          }
        : null,
    },
    denominator: payload?.denominator ?? {},
    result: payload ?? {},
    // The payload's own keys, so a reader knows what the result carries
    // without knowing every operation's shape in advance. The plugin tool
    // publishes them under the same name.
    resultKeys: Object.keys(payload ?? {}),
  };
}

/* -------------------------------------------------------------------------- *
 * The checks every answer reports
 * ------------------------------------------------------------------------- */
function commonChecks(graph, board) {
  const artefactsPresent = graph?.meta?.artefacts?.present
    ?? ((graph?.nodes?.length ?? 0) + (graph?.edges?.length ?? 0) > 0);
  const boardTasks = Array.isArray(board?.tasks) ? board.tasks : [];
  /* an empty board is a measurement, not a degradation: only a board that was
     not read at all is "board unavailable" */
  const boardPresent = boardIsPresent(board);
  return [
    {
      check: 'workspace artefacts present',
      ok: artefactsPresent,
      detail: artefactsPresent
        ? 'the graph carries .agents/ artefacts'
        : 'no workspace artefacts \u2014 nothing to measure',
    },
    {
      check: 'board available',
      ok: boardPresent,
      detail: boardPresent
        ? (boardTasks.length === 0
          ? 'the board is present and holds 0 tasks — an empty board is a fact, not a degradation'
          : `${boardTasks.length} tasks in the snapshot`)
        : 'board unavailable (design §R4.2 degrade: "board unavailable")',
    },
  ];
}

/* -------------------------------------------------------------------------- *
 * runOp — the one entry point the plugin tool calls
 * ------------------------------------------------------------------------- */
export function runOp(op, graph, context = {}) {
  if (!OP_NAMES.includes(op)) {
    throw new Error(`unknown op: ${op} (known ops: ${OP_NAMES.join(', ')})`);
  }
  if (!graph || !Array.isArray(graph.nodes) || !Array.isArray(graph.edges)) {
    throw new TypeError('runOp needs the graph deriveGraph() returned');
  }
  /* an explicit `board: null` in the context means "no board" — it must not
     fall back to the board the graph was derived with */
  const board = Object.prototype.hasOwnProperty.call(context, 'board')
    ? context.board
    : (graph.board ?? null);
  const ops = createOps(graph, board);
  const payload = ops[op]();
  return envelope(op, payload, commonChecks(graph, board), graph, context, board);
}
