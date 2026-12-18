# Agent records

`.agents/` is the single workspace root for agent-owned records. The task
graph and review tools read `.agents/` directly. The former directory is
neither an alias nor a discovery marker.

| Directory | Contents |
| --- | --- |
| `requirements/` | requirement sets and their acceptance checks |
| `reports/` | implementation, review, and verification reports |
| `decisions/` | durable design decisions |
| `designs/` | longer designs and contracts |
| `reviews/` | the durable, per-item review queue written by `swarm_review` |
| `graph/` | derived graph caches and board snapshots; never a source of truth |
| `tools/`, `probes/`, `must-keep/` | task-specific analysis helpers and their fixtures |

`skills/` is reserved for project-local skills. This migration establishes
the record root only; it does not add a skill lifecycle or an automatic
publishing path.

Records keep relative `.agents/...` paths. Git history preserves the earlier
directory name, so the migration does not maintain old links or a second copy.
