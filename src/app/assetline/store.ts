import type { Tx } from '@/core/db/rls';
import { withOrg } from '@/core/db/rls';
import { STAGES, type AssetType, type OpenItem, type Priority, type Stage } from '@/assetline/engine';

// assetline store (PHASE-2-PLAN step 2.4). Reads facts and hands them to the Phase 1 engines; computes nothing itself
// and stores nothing derived (D-032). Every read runs inside withOrg (RLS). Dates leave the database as YYYY-MM-DD
// civil dates (D-040); the as-of date is the caller's, never read here.

/** A @db.Date column as a civil date. Prisma returns it as midnight UTC. */
export const civil = (d: Date): string => d.toISOString().slice(0, 10);

/** A civil date as the value Prisma writes into a @db.Date column. */
export const toDbDate = (day: string): Date => new Date(`${day}T00:00:00Z`);

const isStage = (s: string): s is Stage => (STAGES as readonly string[]).includes(s);

/**
 * The org's open items (stage is one of the four stages, not an end state) as the engines' `OpenItem`s, ordered by code.
 * - `id` is the item's code (`AL-###`), the id people see.
 * - `priority` is the one in force when the item entered its current stage: the latest StageEvent's (R14, D-032).
 * - `reviewer` is the name of the reviewer on the item's open review round (no outcome yet), for items in `review`.
 */
export async function readBoard(tx: Tx, orgId: string): Promise<OpenItem[]> {
  const rows = await tx.item.findMany({
    where: { orgId, stage: { in: [...STAGES] } },
    orderBy: { code: 'asc' },
    select: {
      code: true,
      stage: true,
      assetType: true,
      priority: true,
      stageEnteredOn: true,
      stageEvents: { orderBy: { seq: 'desc' }, take: 1, select: { toStage: true, priority: true } },
      reviewRounds: { where: { outcome: null }, orderBy: { round: 'desc' }, take: 1, select: { reviewer: { select: { name: true } } } },
    },
  });
  return rows.map((r) => {
    if (!isStage(r.stage)) throw new Error(`${r.code}: unexpected stage ${r.stage}`);
    const last = r.stageEvents[0];
    // An item with no history yet (not possible through the seed) falls back to its current priority. An item whose latest
    // event names another stage is inconsistent data: refuse it rather than guess which priority R14 means (D-068).
    if (last && last.toStage !== r.stage) throw new Error(`${r.code}: stage ${r.stage} does not match its latest stage event (${last.toStage})`);
    const priority = (last ? last.priority : r.priority) as Priority;
    const item: OpenItem = { id: r.code, stage: r.stage, priority, assetType: r.assetType as AssetType, stageEnteredOn: civil(r.stageEnteredOn) };
    const reviewer = r.stage === 'review' ? r.reviewRounds[0]?.reviewer.name : undefined;
    if (reviewer) item.reviewer = reviewer;
    return item;
  });
}

/** `readBoard` inside the org's RLS scope. */
export const loadBoard = (orgId: string): Promise<OpenItem[]> => withOrg({ orgId }, (tx) => readBoard(tx, orgId));
