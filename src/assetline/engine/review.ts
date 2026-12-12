// Review and revision rounds (R8).
import { DEFAULT_POLICY, type Policy } from './policy.ts';

export type ReviewOutcome = 'approved' | 'changes_requested';

export interface RoundSummary {
  reviewRounds: number;
  revisionRounds: number;
  firstPassApproval: boolean;
  excessRevisions: boolean;
}

export function summarizeRounds(outcomes: readonly ReviewOutcome[], policy: Policy = DEFAULT_POLICY): RoundSummary {
  const revisionRounds = outcomes.filter((o) => o === 'changes_requested').length;
  return {
    reviewRounds: outcomes.length,
    revisionRounds,
    firstPassApproval: outcomes[0] === 'approved',
    excessRevisions: revisionRounds > policy.revisionLimit,
  };
}
