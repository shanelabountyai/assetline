import { notFound } from 'next/navigation';
import { briefCompleteness, canTransition, type AssetType, type DenyReason, type Priority, type State } from '@/assetline/engine';
import { audit } from '@/core/audit';
import { Refused } from '@/core/errors';
import type { OrgCtx } from '@/core/authz/guards';
import { now } from '@/core/clock';
import { withOrg, type Tx } from '@/core/db/rls';
import { isIsoDate, words } from './explain';
import { civil, readViewer, toDbDate, type ProductRole, type Viewer } from './store';

// assetline writes (PHASE-3-PLAN step 3.3). Every function runs in one withOrg transaction and looks up each row id it is
// given inside the caller's org first: another org's id is notFound(), the same as an id that does not exist (INV-02 to
// 04). Only then is the viewer's product role read (D-047), and the Phase 1 engine decides every move (D-053). Dates of
// fact are today (D-060); the page's as-of date never reaches a write (D-049).

/** Codes the store returns beside the engine's PRD §6.6 reasons (D-063): no assetline person; a move dated before the entry. */
export type StoreCode = 'no_person' | 'before_stage_entry';
export type Refusal = { error: string; code: DenyReason | StoreCode };

export const today = () => civil(now());

const REASON: Record<DenyReason | StoreCode, string> = {
  invalid_transition: 'That move is not possible from this stage.',
  role_not_allowed: 'Your assetline role cannot make this change.',
  not_assigned_reviewer: 'Only the reviewer assigned to this round can decide it.',
  not_own_item: 'Only the item’s own requester (or the ops lead) can do that.',
  brief_incomplete: 'The brief is incomplete; fill in the missing fields first.',
  no_reviewer_assigned: 'Choose a reviewer (a person with the reviewer role).',
  no_person: 'You have no assetline person in this org, so you can read but not change anything. The ops lead can add one with your email.',
  before_stage_entry: 'Today is before the date the item entered its current stage, so a move dated today would come before it.',
};
const refuse = (code: DenyReason | StoreCode): Refusal => ({ error: REASON[code], code });

async function viewerOf(tx: Tx, ctx: OrgCtx): Promise<Viewer | null> {
  return readViewer(tx, ctx.orgId, ctx.session.email);
}

const clean = (s: string | undefined) => {
  const t = (s ?? '').trim();
  return t === '' ? null : t;
};

// ---- intake

export interface IntakeInput {
  title: string; assetType: AssetType; channel: string; audience: string; keyMessage: string; neededBy: string; mandatories?: string; references?: string;
}

/** Creates the item in `brief` (D-051). Returns its code, or a refusal. */
export async function submitIntake(ctx: OrgCtx, i: IntakeInput): Promise<{ code: string } | Refusal | { error: string }> {
  const missing = [['title', i.title], ['channel', i.channel]].filter(([, v]) => !clean(v)).map(([k]) => k);
  if (missing.length) return { error: `Fill in the ${missing.join(' and ')} before submitting.` };
  const neededBy = (i.neededBy ?? '').trim();
  if (!isIsoDate(neededBy)) return { error: 'Give the needed-by date as a real date (YYYY-MM-DD).' };

  // Two intakes at the same moment can pick the same code; the (orgId, code) key refuses the second (D-062, D-064).
  return withOrg(ctx, async (tx) => {
    const viewer = await viewerOf(tx, ctx);
    if (!viewer) return refuse('no_person');
    if (viewer.role !== 'requester' && viewer.role !== 'ops_lead') return refuse('role_not_allowed');
    const day = today();
    const codes = await tx.item.findMany({ where: { orgId: ctx.orgId }, select: { code: true } });
    const next = 1 + Math.max(0, ...codes.map((c) => Number(/^AL-(\d+)$/.exec(c.code)?.[1] ?? 0)));
    const code = `AL-${String(next).padStart(3, '0')}`;
    const item = await tx.item.create({
      data: {
        orgId: ctx.orgId, code, title: clean(i.title)!, assetType: i.assetType, channel: clean(i.channel)!, priority: 'standard',
        requesterId: viewer.id, stage: 'brief', stageEnteredOn: toDbDate(day), submittedOn: toDbDate(day), neededBy: toDbDate(neededBy),
      },
    });
    await tx.brief.create({
      data: { orgId: ctx.orgId, itemId: item.id, audience: clean(i.audience), keyMessage: clean(i.keyMessage), mandatories: clean(i.mandatories), references: clean(i.references) },
    });
    await tx.stageEvent.create({ data: { orgId: ctx.orgId, itemId: item.id, seq: 1, fromStage: null, toStage: 'brief', on: toDbDate(day), priority: 'standard', actorId: viewer.id } });
    await audit(ctx, 'assetline.item.submitted', { targetType: 'item', targetId: item.id, data: { code } }, tx);
    return { code };
  }).catch((e: unknown) => {
    if ((e as { code?: string })?.code === 'P2002') return { error: 'Another request took the same code at the same moment. Submit again.' };
    throw e;
  });
}

// ---- brief

export interface BriefFields { audience?: string; keyMessage?: string; mandatories?: string; references?: string }

/** Edits the brief while the item is in `brief`, by the ops lead or the item's own requester (D-052). */
export async function updateBrief(ctx: OrgCtx, itemId: string, f: BriefFields): Promise<{ notice: string } | Refusal> {
  return withOrg(ctx, async (tx) => {
    const item = await tx.item.findFirst({ where: { id: itemId, orgId: ctx.orgId }, select: { id: true, code: true, title: true, assetType: true, channel: true, neededBy: true, stage: true, requesterId: true } });
    if (!item) notFound();
    const viewer = await viewerOf(tx, ctx);
    if (!viewer) return refuse('no_person');
    if (viewer.role !== 'ops_lead') {
      if (viewer.role !== 'requester') return refuse('role_not_allowed');
      if (viewer.id !== item.requesterId) return refuse('not_own_item');
    }
    if (item.stage !== 'brief') return refuse('invalid_transition');
    const data = { audience: clean(f.audience), keyMessage: clean(f.keyMessage), mandatories: clean(f.mandatories), references: clean(f.references) };
    await tx.brief.upsert({ where: { itemId: item.id }, create: { orgId: ctx.orgId, itemId: item.id, ...data }, update: data });
    await audit(ctx, 'assetline.brief.updated', { targetType: 'item', targetId: item.id, data: { code: item.code } }, tx);
    const c = briefCompleteness({ title: item.title, assetType: item.assetType, channel: item.channel, neededBy: civil(item.neededBy), requester: item.requesterId, ...data });
    return { notice: `Brief saved: ${c.filled} of ${c.required} fields${c.missing.length ? `; missing ${c.missing.map(words).join(', ')}` : ''}.` };
  });
}

// ---- moves

export type MoveTo = 'production' | 'review' | 'publish' | 'published' | 'cancelled';

/** One PRD §6.6 move, decided by the engine (D-053). */
export async function moveItem(ctx: OrgCtx, i: { itemId: string; to: MoveTo; reviewerId?: string; priority?: Priority }): Promise<{ notice: string } | Refusal> {
  return withOrg(ctx, async (tx) => {
    const item = await tx.item.findFirst({
      where: { id: i.itemId, orgId: ctx.orgId },
      include: { brief: true, requester: { select: { id: true } }, reviewRounds: { orderBy: { round: 'asc' }, select: { id: true, round: true, reviewerId: true, outcome: true } }, stageEvents: { orderBy: { seq: 'desc' }, take: 1, select: { seq: true } } },
    });
    if (!item) notFound();
    const chosen = i.reviewerId ? await tx.person.findFirst({ where: { id: i.reviewerId, orgId: ctx.orgId }, select: { id: true, role: true } }) : null;
    if (i.reviewerId && !chosen) notFound();
    const viewer = await viewerOf(tx, ctx);
    if (!viewer) return refuse('no_person');

    const openRound = item.reviewRounds.find((r) => r.outcome === null);
    const reviewerId = item.stage === 'review' ? openRound?.reviewerId : chosen?.role === 'reviewer' ? chosen.id : undefined;
    const verdict = canTransition(
      {
        state: item.stage as State,
        requesterId: item.requesterId,
        reviewerId,
        brief: { title: item.title, assetType: item.assetType, channel: item.channel, neededBy: civil(item.neededBy), requester: item.requesterId, audience: item.brief?.audience, keyMessage: item.brief?.keyMessage },
      },
      i.to,
      { id: viewer.id, role: viewer.role as ProductRole },
    );
    if (!verdict.allowed) {
      await audit(ctx, 'assetline.transition.refused', { targetType: 'item', targetId: item.id, data: { code: item.code, from: item.stage, to: i.to, reason: verdict.reason } }, tx);
      return refuse(verdict.reason);
    }
    const day = today();
    if (day < civil(item.stageEnteredOn)) {
      await audit(ctx, 'assetline.transition.refused', { targetType: 'item', targetId: item.id, data: { code: item.code, from: item.stage, to: i.to, reason: 'before_stage_entry' } }, tx);
      return refuse('before_stage_entry');
    }
    // Claim the move first: the update only matches while the item is still where this request read it. A concurrent
    // second move (a double click, a cancel during an approval) then matches nothing and is refused, and this
    // transaction rolls back whole, instead of failing on the StageEvent (itemId, seq) key (D-064).
    const producer = i.to === 'review' && viewer.role === 'producer' ? { producerId: viewer.id } : {}; // D-064

    // R14: a priority set on accept applies from this entry on.
    const priority: Priority = item.stage === 'brief' && i.to === 'production' && i.priority ? i.priority : (item.priority as Priority);
    // The reviewer's decision closes the open round (R7, R8). A cancel leaves the round undecided: it has no outcome.
    const claimed = await tx.item.updateMany({
      where: { id: item.id, orgId: ctx.orgId, stage: item.stage, stageEnteredOn: item.stageEnteredOn },
      data: { stage: i.to, stageEnteredOn: toDbDate(day), priority, ...producer, ...(i.to === 'published' ? { publishedOn: toDbDate(day) } : {}) },
    });
    if (claimed.count !== 1) throw new Refused('The item changed while you were moving it. Reload the page and try again.');
    if (openRound && (i.to === 'publish' || i.to === 'production')) {
      await tx.reviewRound.update({ where: { id: openRound.id }, data: { outcome: i.to === 'publish' ? 'approved' : 'changes_requested', decidedOn: toDbDate(day) } });
    }
    if (i.to === 'review') {
      const round = 1 + Math.max(0, ...item.reviewRounds.map((r) => r.round));
      await tx.reviewRound.create({ data: { orgId: ctx.orgId, itemId: item.id, round, reviewerId: reviewerId!, enteredOn: toDbDate(day) } });
    }
    await tx.stageEvent.create({
      data: { orgId: ctx.orgId, itemId: item.id, seq: (item.stageEvents[0]?.seq ?? 0) + 1, fromStage: item.stage, toStage: i.to, on: toDbDate(day), priority, actorId: viewer.id },
    });
    await audit(ctx, 'assetline.item.moved', { targetType: 'item', targetId: item.id, data: { code: item.code, from: item.stage, to: i.to } }, tx);
    return { notice: `${item.code} moved to ${words(i.to)} on ${day}.` };
  }).catch((e: unknown) => {
    // A race the claim above cannot see (the same stage re-entered the same day) still meets the (itemId, seq) key.
    if ((e as { code?: string })?.code === 'P2002') throw new Refused('The item changed while you were moving it. Reload the page and try again.');
    throw e;
  });
}
