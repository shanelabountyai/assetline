import { dbSystem as db } from '@/core/db/system';

// CLONE-OWNED. The INV-01..04 harness seeds these rows in both fixture orgs, so it can drive
// actions whose inputs use ref('<model>') for the clone's own tables. Return { model: id } for
// one row of each model, owned by `org.orgId`. INV-29 (RLS enforce) calls it too, so every org-owned clone table has rows to scope.
// assetline (Phase 2, D-029): one row in each of its six tables. Fixed ids: the harness re-seeds before every call and
// reuses the ids it read on the first seed. Invented fixture values; dates from the PRD §7 calendar.
export async function seedApp(org: { orgId: string; userId: string }, key: 'a' | 'b'): Promise<Record<string, string>> {
  const { orgId } = org;
  const id = (n: number) => `00000000-0000-4000-8000-0000000${key}${String(n).padStart(4, '0')}`;
  const day = (d: string) => new Date(`${d}T00:00:00Z`);
  const person = await db.person.create({ data: { id: id(1), orgId, name: `Fixture ${key}`, email: `fixture-${key}@example.com`, role: 'reviewer' } });
  const item = await db.item.create({
    data: {
      id: id(2), orgId, code: 'AL-001', title: `Fixture item ${key}`, assetType: 'social_post', channel: 'social', priority: 'standard',
      requesterId: person.id, stage: 'review', stageEnteredOn: day('2027-01-12'), submittedOn: day('2027-01-04'), neededBy: day('2027-01-29'),
    },
  });
  const brief = await db.brief.create({ data: { id: id(3), orgId, itemId: item.id, audience: 'Fixture audience', keyMessage: 'Fixture message' } });
  const round = await db.reviewRound.create({ data: { id: id(4), orgId, itemId: item.id, round: 1, reviewerId: person.id, enteredOn: day('2027-01-12') } });
  const comment = await db.reviewComment.create({ data: { id: id(5), orgId, itemId: item.id, round: 1, reviewerId: person.id, tag: 'copy', body: 'Fixture comment' } });
  const event = await db.stageEvent.create({ data: { id: id(6), orgId, itemId: item.id, seq: 1, toStage: 'review', on: day('2027-01-12'), priority: 'standard', actorId: person.id } });
  return { person: person.id, item: item.id, brief: brief.id, reviewRound: round.id, reviewComment: comment.id, stageEvent: event.id };
}

// CLONE-OWNED. The clone's models with no orgId column, i.e. outside tenancy and RLS on purpose (INV-42, v1.7.0). Name
// each one with a comment saying why; a model without orgId that is not here (or in core's list) fails INV-42.
export const GLOBAL_MODELS: readonly string[] = [];
