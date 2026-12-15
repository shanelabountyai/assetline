// SLA, asset-type and calendar policy as data (PRD §6). Changing a value here
// changes engine results without code edits (AC3).

export type Stage = 'brief' | 'production' | 'review' | 'publish';
export type EndState = 'published' | 'cancelled';
export type Priority = 'standard' | 'rush';
export type AssetType =
  | 'social_post'
  | 'email'
  | 'display_banner_set'
  | 'landing_page'
  | 'video_short';

export const STAGES: readonly Stage[] = ['brief', 'production', 'review', 'publish'];

export interface Policy {
  stageSla: Record<Exclude<Stage, 'production'>, Record<Priority, number>>;
  productionSla: Record<AssetType, Record<Priority, number>>;
  holidays: readonly string[];
  revisionLimit: number;
}

export const DEFAULT_POLICY: Policy = {
  stageSla: {
    brief: { standard: 2, rush: 1 },
    review: { standard: 2, rush: 1 },
    publish: { standard: 1, rush: 1 },
  },
  productionSla: {
    social_post: { standard: 3, rush: 2 },
    email: { standard: 4, rush: 2 },
    display_banner_set: { standard: 5, rush: 3 },
    landing_page: { standard: 8, rush: 5 },
    video_short: { standard: 10, rush: 6 },
  },
  // Demo calendar (PRD §6.4); not any jurisdiction's official holidays.
  holidays: ['2027-01-01', '2027-01-18'],
  revisionLimit: 2,
};

export function slaFor(
  stage: Stage,
  priority: Priority,
  assetType: AssetType | undefined,
  policy: Policy = DEFAULT_POLICY,
): number {
  if (stage === 'production') {
    if (!assetType) throw new Error('assetType is required for production SLA');
    return policy.productionSla[assetType][priority];
  }
  return policy.stageSla[stage][priority];
}

/** Brief + production + one review round + publish (PRD §6.3). */
export function requiredLead(
  assetType: AssetType,
  priority: Priority,
  policy: Policy = DEFAULT_POLICY,
): number {
  return (
    slaFor('brief', priority, assetType, policy) +
    slaFor('production', priority, assetType, policy) +
    slaFor('review', priority, assetType, policy) +
    slaFor('publish', priority, assetType, policy)
  );
}
