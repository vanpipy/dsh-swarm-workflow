#!/usr/bin/env node
// tools/probe-fixtures.mjs
//
// The probe that established the conventions of the conventions fixture.
//
// It answers the three questions the new checks depend on:
//   1. which form of a written requirement id the plugin reads (the heading,
//      an `id:` line, or both),
//   2. which form of a board mention produces a covers edge,
//   3. which form of a board mention promotes a discovery,
// and it prints the cyclic fixture's current critical-path answer, which is
// what the S-03 mutation has to move.
//
// The probe is not a check: it prints, it asserts nothing, and the bed does
// not run it. It is kept so that every number in the report can be reproduced.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { answerAll } from './lib/derive.js';
import { writeCycleFixture } from './lib/cycle-fixture.js';

const REPORT_LINES = [
  '# Conventions report',
  '',
  'Work item: `conventions-lab`',
  '',
  'The conventions fixture exercises the conventions the plugin documents.',
  '',
  "## Lead's follow-up: the promotion rule needs a written mention",
  '',
  'The discovery in this report is promoted only when a board task names it.',
  '',
];

const REQUIREMENT_VARIANTS = {
  'heading-only': [
    '## RC-01 The first convention',
    '',
    'requirement: the id is written in the heading.',
    'check: the coverage answer counts RC-01.',
    'source: .swarm/reports/conventions-report.md',
    '',
    '## RC-02 The second convention',
    '',
    'requirement: the id is written in the heading.',
    'check: the coverage answer counts RC-02.',
    'source: .swarm/reports/conventions-report.md',
    '',
  ],
  'id-line-only': [
    '## The first convention',
    '',
    'id: RC-01',
    'requirement: the id is written on its own line.',
    'check: the coverage answer counts RC-01.',
    'source: .swarm/reports/conventions-report.md',
    '',
    '## The second convention',
    '',
    'id: RC-02',
    'requirement: the id is written on its own line.',
    'check: the coverage answer counts RC-02.',
    'source: .swarm/reports/conventions-report.md',
    '',
  ],
  'both': [
    '## RC-01 The first convention',
    '',
    'id: RC-01',
    'requirement: the id is written twice.',
    'check: the coverage answer counts RC-01.',
    'source: .swarm/reports/conventions-report.md',
    '',
    '## RC-02 The second convention',
    '',
    'id: RC-02',
    'requirement: the id is written twice.',
    'check: the coverage answer counts RC-02.',
    'source: .swarm/reports/conventions-report.md',
    '',
  ],
};

const BOARD_TASKS = [
  { id: 'task-201', subject: 'One', text: '', status: 'completed', blockedBy: [], writeScopes: ['src/'] },
  { id: 'task-202', subject: 'Two', text: '', status: 'in_progress', blockedBy: ['task-201'], writeScopes: ['src/'] },
  { id: 'task-203', subject: 'Three', text: '', status: 'pending', blockedBy: ['task-202'], writeScopes: ['docs/'] },
];

function boardWith(texts) {
  return {
    capturedAt: '2026-12-06T00:00:00.000Z',
    capturedBy: 'probe',
    tasks: BOARD_TASKS.map((task, index) => ({ ...task, text: texts[index] })),
  };
}

function makeRoot(requirementLines) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'graph-lab-probe-'));
  fs.mkdirSync(path.join(root, '.swarm', 'requirements'), { recursive: true });
  fs.mkdirSync(path.join(root, '.swarm', 'reports'), { recursive: true });
  fs.writeFileSync(path.join(root, '.swarm', 'requirements', 'conventions-lab.md'), requirementLines.join('\n'), 'utf8');
  fs.writeFileSync(path.join(root, '.swarm', 'reports', 'conventions-report.md'), REPORT_LINES.join('\n'), 'utf8');
  return root;
}

function ids(list) {
  return (list || []).map((entry) => (entry && entry.id !== undefined ? entry.id : entry));
}

function edgesOfType(graph, type) {
  return graph.edges
    .filter((edge) => edge.type === type)
    .map((edge) => `${edge.from} -> ${edge.to}`)
    .sort();
}

console.log('=== 1. which form of a written id does the plugin read? ===');
for (const [name, lines] of Object.entries(REQUIREMENT_VARIANTS)) {
  const root = makeRoot(lines);
  const world = answerAll(root, boardWith(['', '', '']));
  const denominator = world.answers.coverage.result.denominator;
  console.log(`${name}: requirementBlocks=${denominator.requirementBlocks} writtenIds=${denominator.writtenIds} derivedIds=${denominator.derivedIds}`);
  console.log(`   nodes: ${JSON.stringify(world.graph.counts.nodesByType)}`);
  console.log(`   edges: ${JSON.stringify(world.graph.counts.edgesByType)}`);
  fs.rmSync(root, { recursive: true, force: true });
}

console.log('');
console.log('=== 2. which board mention produces a covers edge? ===');
const COVER_FORMS = [
  'covers: .swarm/requirements/conventions-lab.md RC-01 and RC-02',
  'covers: RC-01 and RC-02',
  'Covers RC-01 and RC-02.',
  'covers: conventions-lab.md RC-01 and RC-02',
  'covers: .swarm/requirements/conventions-lab.md',
];
for (const form of COVER_FORMS) {
  const root = makeRoot(REQUIREMENT_VARIANTS['heading-only']);
  const world = answerAll(root, boardWith([form, '', '']));
  const counts = world.answers.coverage.result.coverageCounts;
  console.log(`${JSON.stringify(form)} -> coveredByTask=${counts.coveredByTask} uncoveredByTask=${counts.uncoveredByTask}`);
  console.log(`   covers edges: ${JSON.stringify(edgesOfType(world.graph, 'covers'))}`);
  console.log(`   all edge types: ${JSON.stringify(world.graph.counts.edgesByType)}`);
  fs.rmSync(root, { recursive: true, force: true });
}

console.log('');
console.log('=== 3. which board mention promotes a discovery? ===');
const reportLine = REPORT_LINES.findIndex((line) => line.startsWith('## ')) + 1;
const PROMOTION_FORMS = [
  'discovers: .swarm/reports/conventions-report.md',
  `discovers: discovered:conventions-report.md:${reportLine}`,
  "discovers: Lead's follow-up: the promotion rule needs a written mention",
  'discovers: conventions-report.md',
  "discovers: the Lead's follow-up",
];
for (const form of PROMOTION_FORMS) {
  const root = makeRoot(REQUIREMENT_VARIANTS['heading-only']);
  const world = answerAll(root, boardWith(['', form, '']));
  const expansion = world.answers.expansion.result;
  console.log(`${JSON.stringify(form)} -> promoted=${expansion.denominator.promoted} unpromoted=${expansion.denominator.unpromoted} discoveredWorkNodes=${expansion.denominator.discoveredWorkNodes}`);
  console.log(`   promotionSignal: ${JSON.stringify(expansion.promotionSignal)}`);
  console.log(`   promoted: ${JSON.stringify(expansion.promotedDiscoveredWork)}`);
  console.log(`   unpromoted: ${JSON.stringify(ids(expansion.unpromotedDiscoveredWork))}`);
  console.log(`   discovers edges: ${JSON.stringify(edgesOfType(world.graph, 'discovers'))}`);
  console.log(`   discoveryShape: ${JSON.stringify(expansion.discoveryShape)}`);
  fs.rmSync(root, { recursive: true, force: true });
}

console.log('');
console.log('=== 4. the cyclic fixture: what the critical-path answer says now ===');
{
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'graph-lab-probe-cycle-'));
  writeCycleFixture(root, fs, path);
  const world = answerAll(root, null);
  const critical = world.answers.critical_path.result;
  console.log(`cycleDetected=${critical.cycleDetected}`);
  console.log(`note=${JSON.stringify(critical.note)}`);
  console.log(`source=${JSON.stringify(critical.source)}`);
  console.log(`longestChain=${JSON.stringify(critical.longestChain)}`);
  console.log(`gatingItem=${JSON.stringify(critical.gatingItem)}`);
  console.log(`allDependencyEdges=${JSON.stringify(critical.allDependencyEdges)}`);
  console.log(`nodes: ${JSON.stringify(world.graph.counts.nodesByType)}`);
  console.log(`edges: ${JSON.stringify(world.graph.counts.edgesByType)}`);
  console.log(`edges: ${JSON.stringify(world.graph.edges.map((edge) => `${edge.from} -${edge.type}-> ${edge.to}`).sort())}`);
  fs.rmSync(root, { recursive: true, force: true });
}
