import type { Tx } from '@/core/db/rls';
import { withOrg } from '@/core/db/rls';
import { STAGES, type AssetType, type OpenItem, type Priority, type ReviewOutcome, type Stage } from '@/assetline/engine';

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

// ---- Phase 3 reads (PHASE-3-PLAN step 3.2). Facts only; the pages hand them to the engines.

export type ProductRole = 'requester' | 'producer' | 'reviewer' | 'ops_lead';
export type Viewer = { id: string; name: string; role: ProductRole };

/** The signed-in user's assetline person in this org: the `Person` with their email (D-047), or null. */
export async function readViewer(tx: Tx, orgId: string, email: string): Promise<Viewer | null> {
  const p = await tx.person.findFirst({ where: { orgId, email: email.toLowerCase() }, select: { id: true, name: true, role: true } });
  return p ? { id: p.id, name: p.name, role: p.role as ProductRole } : null;
}

/** The org's people, by name (the reviewer picker). */
export const readPeople = (tx: Tx, orgId: string) =>
  tx.person.findMany({ where: { orgId }, orderBy: [{ name: 'asc' }, { email: 'asc' }], select: { id: true, name: true, role: true } });

export interface BoardRow {
  code: string;
  title: string;
  /** Producer if one is set, otherwise the requester. */
  owner: string;
  /** Decided review rounds (R8: a round is a pass that ended in approved or changes_requested). */
  rounds: number;
  /** The engine input (readBoard's shape): priority at stage entry, reviewer of the open round. */
  open: OpenItem;
}
export interface ClosedRow { code: string; title: string; state: 'published' | 'cancelled'; on: string }

/** Open items with what a board row shows, and closed items, both ordered by code. */
export async function readBoardPage(tx: Tx, orgId: string): Promise<{ rows: BoardRow[]; closed: ClosedRow[] }> {
  const [open, facts] = await Promise.all([
    readBoard(tx, orgId),
    tx.item.findMany({
      where: { orgId },
      orderBy: { code: 'asc' },
      select: {
        code: true, title: true, stage: true, stageEnteredOn: true,
        requester: { select: { name: true } }, producer: { select: { name: true } }, _count: { select: { reviewRounds: { where: { outcome: { not: null } } } } },
      },
    }),
  ]);
  const byCode = new Map(facts.map((f) => [f.code, f]));
  const rows = open.map((o) => {
    const f = byCode.get(o.id)!;
    return { code: f.code, title: f.title, owner: f.producer?.name ?? f.requester.name, rounds: f._count.reviewRounds, open: o };
  });
  const closed = facts
    .filter((f) => f.stage === 'published' || f.stage === 'cancelled')
    .map((f) => ({ code: f.code, title: f.title, state: f.stage as ClosedRow['state'], on: civil(f.stageEnteredOn) }));
  return { rows, closed };
}

/** One item by its code with everything item detail shows, or null when the org has no such item. */
export async function readItem(tx: Tx, orgId: string, code: string) {
  const r = await tx.item.findFirst({
    where: { orgId, code },
    include: {
      requester: { select: { id: true, name: true } },
      producer: { select: { id: true, name: true } },
      brief: true,
      reviewRounds: {
        orderBy: { round: 'asc' },
        include: { reviewer: { select: { id: true, name: true } }, comments: { orderBy: { createdAt: 'asc' }, include: { reviewer: { select: { name: true } } } } },
      },
      stageEvents: { orderBy: { seq: 'asc' }, include: { actor: { select: { name: true } } } },
    },
  });
  if (!r) return null;
  const open = r.reviewRounds.find((x) => x.outcome === null);
  const last = r.stageEvents.at(-1);
  return {
    id: r.id,
    code: r.code,
    title: r.title,
    assetType: r.assetType as AssetType,
    channel: r.channel,
    priority: r.priority as Priority,
    /** The priority in force for the current stage: the latest StageEvent's, as readBoard reads it (R14, D-032). */
    stagePriority: (last && last.toStage === r.stage ? last.priority : r.priority) as Priority,
    state: r.stage,
    stageEnteredOn: civil(r.stageEnteredOn),
    submittedOn: civil(r.submittedOn),
    neededBy: civil(r.neededBy),
    publishedOn: r.publishedOn ? civil(r.publishedOn) : null,
    requester: r.requester,
    producer: r.producer,
    brief: { audience: r.brief?.audience ?? null, keyMessage: r.brief?.keyMessage ?? null, mandatories: r.brief?.mandatories ?? null, references: r.brief?.references ?? null },
    reviewerId: r.stage === 'review' ? (open?.reviewer.id ?? null) : null,
    rounds: r.reviewRounds.map((x) => ({
      round: x.round,
      reviewer: x.reviewer.name,
      enteredOn: civil(x.enteredOn),
      outcome: x.outcome as 'approved' | 'changes_requested' | null,
      decidedOn: x.decidedOn ? civil(x.decidedOn) : null,
      comments: x.comments.map((c) => ({ reviewer: c.reviewer.name, tag: c.tag, body: c.body })),
    })),
    events: r.stageEvents.map((e) => ({ seq: e.seq, fromStage: e.fromStage, toStage: e.toStage, on: civil(e.on), priority: e.priority as Priority, actor: e.actor.name })),
  };
}
export type ItemDetail = NonNullable<Awaited<ReturnType<typeof readItem>>>;

// ---- Phase 4 reads (PHASE-4-PLAN step 4.4). Facts only; the bottleneck page hands them to the engines.

export interface ChurnFacts { code: string; title: string; stage: Stage; outcomes: ReviewOutcome[] }

/** Open items (in one of the four stages) with their decided review outcomes in round order; open rounds are left out (R8). */
export async function readChurn(tx: Tx, orgId: string): Promise<ChurnFacts[]> {
  const rows = await tx.item.findMany({
    where: { orgId, stage: { in: [...STAGES] } },
    orderBy: { code: 'asc' },
    select: { code: true, title: true, stage: true, reviewRounds: { where: { outcome: { not: null } }, orderBy: { round: 'asc' }, select: { outcome: true } } },
  });
  return rows.map((r) => {
    if (!isStage(r.stage)) throw new Error(`${r.code}: unexpected stage ${r.stage}`);
    return { code: r.code, title: r.title, stage: r.stage, outcomes: r.reviewRounds.map((x) => x.outcome as ReviewOutcome) };
  });
}
