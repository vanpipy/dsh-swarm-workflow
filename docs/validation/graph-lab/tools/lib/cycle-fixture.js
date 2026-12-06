// tools/lib/cycle-fixture.js
//
// The synthetic cyclic fixture of R-07: four files whose dependency edges form
// a two-node cycle (alpha → beta → alpha).
//
// The fixture is written into a temporary directory at run time rather than
// checked in: the repository ignores every directory named `.swarm/`, so a
// checked-in copy under `tools/` would not survive `git add`, and writing it
// into the repository at run time would break R-09 ("the bed writes nothing").
// The bytes below are fixed, so the fixture is the same on every run.

export const CYCLE_FILES = {
  '.swarm/requirements/alpha.md': [
    '# alpha',
    '',
    '## A-1 Alpha requirement',
    '',
    'requirement: the alpha work item depends on the beta work item',
    'check: the beta report exists and names its own work item',
    'source: .swarm/reports/beta-report.md',
    '',
  ].join('\n'),
  '.swarm/requirements/beta.md': [
    '# beta',
    '',
    '## B-1 Beta requirement',
    '',
    'requirement: the beta work item depends on the alpha work item',
    'check: the alpha report exists and names its own work item',
    'source: .swarm/reports/alpha-report.md',
    '',
  ].join('\n'),
  '.swarm/reports/alpha-report.md': [
    '# Alpha report',
    '',
    'Work item: `alpha`',
    '',
    '- the alpha lane wrote this report',
    '',
  ].join('\n'),
  '.swarm/reports/beta-report.md': [
    '# Beta report',
    '',
    'Work item: `beta`',
    '',
    '- the beta lane wrote this report',
    '',
  ].join('\n'),
};

/** Write the cyclic fixture into `root` and return the root. */
export function writeCycleFixture(root, fs, path) {
  for (const [relative, content] of Object.entries(CYCLE_FILES)) {
    const file = path.join(root, relative);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content, 'utf8');
  }
  return root;
}
