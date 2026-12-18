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
| `verification/` | durable outputs captured by real verification runs |
| `tools/`, `probes/`, `must-keep/` | task-specific analysis helpers and their fixtures |

`skills/` is reserved for project-local skills generated in a workspace.
Plugin-owned sources live in the plugin's `skills/` directory. Loading a skill
does not automatically publish it.

Records keep relative `.agents/...` paths. Git history preserves the earlier
directory name, so the migration does not maintain old links or a second copy.
