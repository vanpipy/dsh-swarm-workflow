/**
 * The review queue.
 *
 * The queue is a set of JSON files under `.agents/reviews/`, one file per item,
 * and this module names the whole surface the `swarm_review` tool uses:
 *
 *   item.mjs   the item's shape: the states, the verdicts, the severities, the normalizer
 *   scan.mjs   the scan: the requirement sets and reviewer reports that have no item yet
 *   store.mjs  the store: the item files, the root they live in, the ids they may carry
 *   repo.mjs   the repository facts: the directory, the branch, the upstream branch
 *
 * Nothing here draws a conclusion of its own. The tool reports what the
 * workspace holds, and the store writes only inside the queue's directory.
 */

export {
  SCHEMA,
  STATES,
  VERDICTS,
  SEVERITIES,
  normalizeClaim,
  normalizeFinding,
  normalizeItem,
  normalizeProvenance,
  normalizeSubject,
} from './item.mjs'

export {
  REQUIREMENTS_DIR,
  REPORTS_DIR,
  deriveId,
  findProposal,
  scanProposals,
  scanRequirementSets,
  scanReviewerReports,
} from './scan.mjs'

export {
  MAX_PARENTS,
  normalizeOpenInputs,
  REVIEWS_DIR,
  SWARM_DIR,
  countByState,
  hasSwarm,
  itemPath,
  listItems,
  readItem,
  openReview,
  recordReview,
  recordTestEvidence,
  resolveReviewRoot,
  resolveReviewWriteRoot,
  writeItem,
} from './store.mjs'

export {
  GIT_TIMEOUT_MS,
  repoFacts,
  stripRemote,
} from './repo.mjs'
