// Revision-churn list (R8, PHASE-4-PLAN J, D-084): the items that have been sent back at least once, most revisions first.
import { summarizeRounds, type ReviewOutcome, type RoundSummary } from './review.ts';
import { DEFAULT_POLICY, type Policy } from './policy.ts';

export interface ChurnInput {
  id: string;
  /** Decided review outcomes in round order. An open round has no outcome and is not listed. */
  outcomes: readonly ReviewOutcome[];
}

export interface ChurnRow extends RoundSummary {
  id: string;
}

/** Rows for items with at least one revision round, by revision rounds desc, then id A→Z. The input is not changed. */
export function revisionChurn(items: readonly ChurnInput[], policy: Policy = DEFAULT_POLICY): ChurnRow[] {
  return items
    .map((it) => ({ id: it.id, ...summarizeRounds(it.outcomes, policy) }))
    .filter((r) => r.revisionRounds > 0)
    .sort((a, b) => b.revisionRounds - a.revisionRounds || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}
