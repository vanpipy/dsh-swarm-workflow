# Requirement set — agent record directory

Source: user request, 2026-12-18: agent records should all live under `.agents`;
migrate the old record-directory naming first, without backward compatibility.

## R1 — one record root

- **Requirement:** Agent-owned records use `.agents/` as their workspace root.
- **Check:** The repository has `.agents/` and no former record directory at its root.
- **Source:** user request, 2026-12-18.

## R2 — readers use the new name directly

- **Requirement:** Task-graph and review readers discover `.agents/`, write beneath it, and produce path-bearing results naming `.agents/`. No legacy alias or dual-read fallback is required.
- **Check:** Shipped path constants and readers name `.agents`; a fixture with only the former directory is not discovered, while a `.agents` fixture is.
- **Source:** user request, 2026-12-18: migrate the old record-directory naming, without backward compatibility.

## R3 — migrate records and references

- **Requirement:** Existing repository records move into `.agents/` without changing their substantive content; live documentation, test fixtures, and assertions name the new paths.
- **Check:** Git records the directory rename; repository text and test fixtures carry no former path; the plugin suite passes.
- **Source:** user request, 2026-12-18: migrate record files first.

## R4 — scope

- **Requirement:** Migrate the record directory and its references only. Do not add the proposed skill authoring, publication, or evaluation workflow in this round.
- **Check:** No skill lifecycle code is added; `.agents/skills/` is documented as reserved.
- **Source:** user request, 2026-12-18: migrate record files first.
