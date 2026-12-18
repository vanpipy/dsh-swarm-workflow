# Command help

## Sub-features

- Prints the `add` and `list` command shapes.
- Names the `LEDGER_DATA` data-file input.

## How to get to it (user POV)

From the project root run `node app.mjs --help`.

## Driving it with the Ledger CLI helper

The read-only doctor runs `node .agents/skills/verify-ledger/scripts/verify.mjs --doctor`
and checks the help exit status and named commands. The first proof exercises the
add-and-list journey; a doctor pass is not reported as a help-feature proof.

## Gotchas

- No data file is written by help, so this output alone does not prove persistence.
