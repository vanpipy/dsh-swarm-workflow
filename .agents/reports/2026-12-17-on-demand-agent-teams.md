# On-demand Agent Teams — 2026-12-17

`enable_agent_teams` is an empty-input tool resolved only for the exact live root Agent. It asks the host to enable and flush Teams for that root, with no change to the profile default. The tool tells the root to use the board on the next model step; a failed flush is reported separately from a failed live change.

`index.js` grew from 2994 to 3043 lines (+49); its longest measured function remains 1173 lines and now starts at line 1481, up from 1434. The shipped set remains 21 modules (15370 → 15419 lines). The module-coverage gate is unchanged.

The host-runtime regression first failed because the root could not resolve the switch. With the implementation it checks root-only visibility and execution, cancellation forwarding, a simulated flush failure, and a successful retry. The fixture uses the installed Cordis runtime with simulated Team and tool services; it does not exercise session reopen or live board task creation.
