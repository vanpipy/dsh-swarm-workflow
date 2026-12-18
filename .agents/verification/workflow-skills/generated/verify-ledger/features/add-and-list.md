# Add and list an open item

## Sub-features

- `add <title>` records one open item in the isolated ledger.
- `list` shows the persisted item in insertion order.
- An item contains its title and `done: false`.

## How to get to it (user POV)

From the project root, point `LEDGER_DATA` at a fresh JSON file, run
`node app.mjs add "Ship the report"`, then run `node app.mjs list` with the same
environment variable.

## Driving it with the Ledger CLI helper

Run `node .agents/skills/verify-ledger/scripts/verify.mjs --out .agents/verification/ledger/run-001`.
The helper launches those two separate real CLI processes and checks output,
exit codes, persisted JSON, and cleanup.

## Gotchas

- Missing `LEDGER_DATA` exits 2; there is no default user ledger.
- The `add` title is a single shell argument here because it is one quoted string.
- `list` on a fresh data file prints `No items.`; read the file only after `add`
  so the precondition exists. Never seal a passed journey by manually writing data.
