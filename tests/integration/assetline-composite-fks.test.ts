import { beforeEach, describe, expect, it } from 'vitest';
import { dbSystem as db } from '@/core/db/system'; // the owner role: no RLS in the way, so only the foreign keys can refuse
import { resetAuthTables } from '../helpers/auth';
import { makeOrg } from '../helpers/org';

// D-073 (D-071 (1)): every child reference to Item or Person is a composite foreign key (orgId, <ref>) -> parent
// (orgId, id), so the database itself refuses a row in org A that points at a parent in org B. One case per relation.
// Each case writes with raw SQL as the owner role, keeps every other reference of the row inside org A, and names the
// constraint that must refuse it (Postgres 23503). The same-org cases show the same statements still insert.

const day = (d: string) => new Date(`${d}T00:00:00Z`);

async function world() {
  const a = await makeOrg('a');
  const b = await makeOrg('b');
  const person = (orgId: string, key: string, role: string) => db.person.create({ data: { orgId, name: key, email: `${key}@example.test`, role } });
  const item = (orgId: string, requesterId: string) =>
    db.item.create({
      data: {
        orgId, code: 'AL-001', title: 'Item', assetType: 'email', channel: 'email', priority: 'standard', requesterId,
        stage: 'review', stageEnteredOn: day('2027-01-04'), submittedOn: day('2027-01-04'), neededBy: day('2027-01-29'),
      },
    });
  const aPerson = await person(a.id, 'a-person', 'reviewer');
  const bPerson = await person(b.id, 'b-person', 'reviewer');
  const aItem = await item(a.id, aPerson.id);
  const bItem = await item(b.id, bPerson.id);
  // Org B's item has round 1, so a comment in org A naming (bItem, 1) passes the old (itemId, round) key and only the
  // composite key to Item can refuse it.
  await db.reviewRound.create({ data: { orgId: b.id, itemId: bItem.id, round: 1, reviewerId: bPerson.id, enteredOn: day('2027-01-04') } });
  // Org A's item has round 1 too, so a comment on it passes the (itemId, round) key and only its reviewer can be wrong.
  await db.reviewRound.create({ data: { orgId: a.id, itemId: aItem.id, round: 1, reviewerId: aPerson.id, enteredOn: day('2027-01-04') } });
  return { a: a.id, b: b.id, aPerson: aPerson.id, bPerson: bPerson.id, aItem: aItem.id, bItem: bItem.id };
}
type World = Awaited<ReturnType<typeof world>>;

// The raw inserts. Every one takes the row's org and the ids it points at.
const insertItem = (orgId: string, code: string, requesterId: string, producerId: string | null) => db.$executeRaw`
  INSERT INTO "Item" ("id", "orgId", "code", "title", "assetType", "channel", "priority", "requesterId", "producerId", "stage", "stageEnteredOn", "submittedOn", "neededBy")
  VALUES (gen_random_uuid(), ${orgId}::uuid, ${code}, 'Raw item', 'email', 'email', 'standard', ${requesterId}::uuid, ${producerId}::uuid, 'brief', '2027-01-04', '2027-01-04', '2027-01-29')`;
const insertBrief = (orgId: string, itemId: string) => db.$executeRaw`
  INSERT INTO "Brief" ("id", "orgId", "itemId") VALUES (gen_random_uuid(), ${orgId}::uuid, ${itemId}::uuid)`;
const insertRound = (orgId: string, itemId: string, round: number, reviewerId: string) => db.$executeRaw`
  INSERT INTO "ReviewRound" ("id", "orgId", "itemId", "round", "reviewerId", "enteredOn")
  VALUES (gen_random_uuid(), ${orgId}::uuid, ${itemId}::uuid, ${round}, ${reviewerId}::uuid, '2027-01-04')`;
const insertComment = (orgId: string, itemId: string, round: number, reviewerId: string) => db.$executeRaw`
  INSERT INTO "ReviewComment" ("id", "orgId", "itemId", "round", "reviewerId", "tag", "body")
  VALUES (gen_random_uuid(), ${orgId}::uuid, ${itemId}::uuid, ${round}, ${reviewerId}::uuid, 'copy', 'Raw comment')`;
const insertEvent = (orgId: string, itemId: string, seq: number, actorId: string) => db.$executeRaw`
  INSERT INTO "StageEvent" ("id", "orgId", "itemId", "seq", "toStage", "on", "priority", "actorId")
  VALUES (gen_random_uuid(), ${orgId}::uuid, ${itemId}::uuid, ${seq}, 'brief', '2027-01-04', 'standard', ${actorId}::uuid)`;

const counts = async () => ({
  items: await db.item.count(), briefs: await db.brief.count(), rounds: await db.reviewRound.count(), comments: await db.reviewComment.count(), events: await db.stageEvent.count(),
});

/** The statement must be refused by exactly this foreign key, and must write nothing. */
async function refusedBy(constraint: string, statement: () => Promise<unknown>) {
  const before = await counts();
  const error = await statement().then(
    () => null,
    (e: unknown) => e,
  );
  expect(error, `expected "${constraint}" to refuse the row, but it was written`).not.toBeNull();
  const text = `${(error as Error).message} ${JSON.stringify((error as { meta?: unknown }).meta ?? '')}`;
  expect(text).toContain('23503'); // foreign_key_violation
  expect(text).toContain(constraint);
  expect(await counts()).toEqual(before);
}

beforeEach(resetAuthTables);

describe('D-073: a row in org A cannot point at an Item or Person in org B', () => {
  const cases: Array<[relation: string, constraint: string, statement: (w: World) => Promise<unknown>]> = [
    ['Item.requesterId', 'Item_orgId_requesterId_fkey', (w) => insertItem(w.a, 'AL-002', w.bPerson, null)],
    ['Item.producerId', 'Item_orgId_producerId_fkey', (w) => insertItem(w.a, 'AL-002', w.aPerson, w.bPerson)],
    ['Brief.itemId', 'Brief_orgId_itemId_fkey', (w) => insertBrief(w.a, w.bItem)],
    ['ReviewRound.itemId', 'ReviewRound_orgId_itemId_fkey', (w) => insertRound(w.a, w.bItem, 2, w.aPerson)],
    ['ReviewRound.reviewerId', 'ReviewRound_orgId_reviewerId_fkey', (w) => insertRound(w.a, w.aItem, 2, w.bPerson)],
    ['ReviewComment.itemId', 'ReviewComment_orgId_itemId_fkey', (w) => insertComment(w.a, w.bItem, 1, w.aPerson)],
    ['ReviewComment.reviewerId', 'ReviewComment_orgId_reviewerId_fkey', (w) => insertComment(w.a, w.aItem, 1, w.bPerson)],
    ['StageEvent.itemId', 'StageEvent_orgId_itemId_fkey', (w) => insertEvent(w.a, w.bItem, 1, w.aPerson)],
    ['StageEvent.actorId', 'StageEvent_orgId_actorId_fkey', (w) => insertEvent(w.a, w.aItem, 1, w.bPerson)],
  ];

  it.each(cases)('%s: refused by %s', async (_relation, constraint, statement) => {
    const w = await world();
    await refusedBy(constraint, () => statement(w));
  });

  it('Item.producerId: an UPDATE to another org’s person is refused too (the path moveItem writes)', async () => {
    const w = await world();
    await refusedBy('Item_orgId_producerId_fkey', () => db.$executeRaw`UPDATE "Item" SET "producerId" = ${w.bPerson}::uuid WHERE "id" = ${w.aItem}::uuid`);
    expect((await db.item.findUniqueOrThrow({ where: { id: w.aItem } })).producerId).toBeNull();
  });
});

describe('D-073: same-org rows still insert', () => {
  it('the same statements with every reference inside the row’s own org write one row each', async () => {
    const w = await world();
    const before = await counts();
    expect(await insertItem(w.a, 'AL-002', w.aPerson, null)).toBe(1); // no producer yet: the composite key does not apply to a null
    expect(await insertItem(w.a, 'AL-003', w.aPerson, w.aPerson)).toBe(1);
    expect(await insertBrief(w.a, w.aItem)).toBe(1);
    expect(await insertRound(w.a, w.aItem, 2, w.aPerson)).toBe(1);
    expect(await insertComment(w.a, w.aItem, 1, w.aPerson)).toBe(1);
    expect(await insertEvent(w.a, w.aItem, 1, w.aPerson)).toBe(1);
    expect(await db.$executeRaw`UPDATE "Item" SET "producerId" = ${w.aPerson}::uuid WHERE "id" = ${w.aItem}::uuid`).toBe(1);
    expect(await counts()).toEqual({ items: before.items + 2, briefs: before.briefs + 1, rounds: before.rounds + 1, comments: before.comments + 1, events: before.events + 1 });
  });

  it('the Prisma client writes the same rows with the scalar ids the app and the seed use', async () => {
    const w = await world();
    const item = await db.item.create({
      data: {
        orgId: w.a, code: 'AL-002', title: 'Client item', assetType: 'email', channel: 'email', priority: 'standard', requesterId: w.aPerson, producerId: w.aPerson,
        stage: 'review', stageEnteredOn: day('2027-01-04'), submittedOn: day('2027-01-04'), neededBy: day('2027-01-29'),
      },
    });
    await db.brief.create({ data: { orgId: w.a, itemId: item.id } });
    await db.reviewRound.create({ data: { orgId: w.a, itemId: item.id, round: 1, reviewerId: w.aPerson, enteredOn: day('2027-01-04') } });
    await db.reviewComment.create({ data: { orgId: w.a, itemId: item.id, round: 1, reviewerId: w.aPerson, tag: 'copy', body: 'ok' } });
    await db.stageEvent.create({ data: { orgId: w.a, itemId: item.id, seq: 1, toStage: 'review', on: day('2027-01-04'), priority: 'standard', actorId: w.aPerson } });
    const read = await db.item.findUniqueOrThrow({
      where: { id: item.id },
      include: { requester: true, producer: true, brief: true, reviewRounds: { include: { reviewer: true, comments: { include: { reviewer: true } } } }, stageEvents: { include: { actor: true } } },
    });
    expect(read.requester.id).toBe(w.aPerson);
    expect(read.producer?.id).toBe(w.aPerson);
    expect(read.brief?.itemId).toBe(item.id);
    expect(read.reviewRounds[0]?.reviewer.id).toBe(w.aPerson);
    expect(read.reviewRounds[0]?.comments[0]?.reviewer.id).toBe(w.aPerson);
    expect(read.stageEvents[0]?.actor.id).toBe(w.aPerson);
  });
});
