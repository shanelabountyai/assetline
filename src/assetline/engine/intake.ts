// Intake: lead-time check (R9), brief completeness (R12), cycle time (R10).
import { businessDaysBetween, effectiveStart } from './calendar.ts';
import { DEFAULT_POLICY, requiredLead, type AssetType, type Policy } from './policy.ts';

export type LeadTimeResult = 'ok' | 'needs_rush' | 'not_feasible';

export interface LeadTimeCheck {
  available: number;
  requiredStandard: number;
  requiredRush: number;
  result: LeadTimeResult;
}

export function leadTimeCheck(
  assetType: AssetType,
  submittedOn: string,
  neededBy: string,
  policy: Policy = DEFAULT_POLICY,
): LeadTimeCheck {
  const available = businessDaysBetween(effectiveStart(submittedOn, policy.holidays), neededBy, policy.holidays);
  const requiredStandard = requiredLead(assetType, 'standard', policy);
  const requiredRush = requiredLead(assetType, 'rush', policy);
  const result: LeadTimeResult =
    available >= requiredStandard ? 'ok' : available >= requiredRush ? 'needs_rush' : 'not_feasible';
  return { available, requiredStandard, requiredRush, result };
}

export const REQUIRED_BRIEF_FIELDS = [
  'title',
  'assetType',
  'channel',
  'audience',
  'keyMessage',
  'neededBy',
  'requester',
] as const;

export type BriefField = (typeof REQUIRED_BRIEF_FIELDS)[number];
export type BriefInput = Partial<Record<BriefField | 'mandatories' | 'references', string | null | undefined>>;

export interface BriefCompleteness {
  complete: boolean;
  filled: number;
  required: number;
  missing: BriefField[];
}

export function briefCompleteness(brief: BriefInput): BriefCompleteness {
  const missing = REQUIRED_BRIEF_FIELDS.filter((f) => {
    const v = brief[f];
    return typeof v !== 'string' || v.trim() === '';
  });
  return {
    complete: missing.length === 0,
    filled: REQUIRED_BRIEF_FIELDS.length - missing.length,
    required: REQUIRED_BRIEF_FIELDS.length,
    missing,
  };
}

export function cycleTime(submittedOn: string, publishedOn: string, policy: Policy = DEFAULT_POLICY): number {
  return businessDaysBetween(effectiveStart(submittedOn, policy.holidays), publishedOn, policy.holidays);
}

export function lateBy(neededBy: string, publishedOn: string, policy: Policy = DEFAULT_POLICY): number {
  return businessDaysBetween(neededBy, publishedOn, policy.holidays);
}
