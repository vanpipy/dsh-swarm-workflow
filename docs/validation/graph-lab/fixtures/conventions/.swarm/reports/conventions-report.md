# Conventions report

Work item: `conventions-lab`

The conventions fixture records what the plugin does with the conventions the
documentation names: a written id, a board mention, a dependency edge, and a
promoted discovery.

## Lead's follow-up: the promotion rule needs a written mention

The discovery in this report is promoted only when a board task names its node
id. The task `task-202` of `board-populated.json` carries that mention; without
it the discovery stays unpromoted.
