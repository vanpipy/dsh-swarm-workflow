# Ledger CLI

A small user-facing command-line ledger. No install step is required.

- `node app.mjs add "Ship the report"` adds an open item.
- `node app.mjs list` shows all items.
- `node app.mjs --help` prints the command surface.

`LEDGER_DATA` names the JSON file used by both commands. Set it to an isolated
path when verifying; omitting it is an error and does not write a file.
