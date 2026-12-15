import { beforeEach, describe, expect, it } from 'vitest';
import { boardView } from '@/assetline/engine';
import { moveItem, submitIntake, updateBrief } from '@/app/o/[org]/assetline/actions';
import { readBoard } from '@/app/assetline/store';
import { advanceClock } from '@/core/clock';
import { withOrg } from '@/core/db/rls';
import { dbSystem as db } from '@/core/db/system'; // fixtures run as the owner role (RLS enforce leg)
import { resetAuthTables, signInAs } from '../helpers/auth';
import { NavSignal } from '../helpers/next';
import { addMember, makeOrg } from '../helpers/org';

// PHASE-3-PLAN step 3.3 (D-047, D-050 to D-053, D-062). Each action: its allowed path, its refusals (PRD §6.6 codes from
// the Phase 1 engine), and a cross-org refusal. The dates are PRD §7's January 2027 calendar; "today" is pinned with
// the template's advanceClock (D-060).

const pin = (day: string) => advanceClock(Date.parse(`${day}T15:00:00Z`) - Date.now());
const day = (d: string) => new Date(`${d}T00:00:00Z`);

async function world() {
  pin('2027-01-04');
  const a = await makeOrg('a');
  const b = await makeOrg('b');
  const user = async (orgId: string, email: string, role?: 'requester' | 'producer' | 'reviewer' | 'ops_lead', name = email.split('@')[0]!) => {
    const u = await addMember(orgId, 'member', email);
    const p = role ? await db.person.create({ data: { orgId, name, email, role } }) : null;
    return { userId: u.id, personId: p?.id ?? '' };
  };
  const w = {
    a, b,
    ops: await user(a.id, 'ops@example.test', 'ops_lead', 'Ops'),
    req: await user(a.id, 'req@example.test', 'requester', 'Req'),
    req2: await user(a.id, 'req2@example.test', 'requester', 'Req Two'),
    prod: await user(a.id, 'prod@example.test', 'producer', 'Prod'),
    rev: await user(a.id, 'rev@example.test', 'reviewer', 'Rev'),
    rev2: await user(a.id, 'rev2@example.test', 'reviewer', 'Rev Two'),
    nobody: await user(a.id, 'nobody@example.test'), // a member with no assetline person (D-047)
    bOps: await user(b.id, 'b-ops@example.test', 'ops_lead', 'B Ops'),
  };
  // One item in org B, made directly, for the cross-org cases.
  const bReq = await db.person.create({ data: { orgId: b.id, name: 'B Req', email: 'b-req@example.test', role: 'reviewer' } });
  const bItem = await db.item.create({
    data: {
      orgId: b.id, code: 'AL-001', title: 'B item', assetType: 'email', channel: 'email', priority: 'standard', requesterId: bReq.id,
      stage: 'brief', stageEnteredOn: day('2027-01-04'), submittedOn: day('2027-01-04'), neededBy: day('2027-01-29'),
    },
  });
  await db.brief.create({ data: { orgId: b.id, itemId: bItem.id, audience: 'B', keyMessage: 'B' } });
  return { ...w, bItemId: bItem.id, bPersonId: bReq.id };
}

const as = (u: { userId: string }) => signInAs(u.userId, { mfa: true });

/** Runs an action and returns its result, or the navigation it threw ({ redirect } / { notFound }). */
async function run(p: Promise<unknown>): Promise<Record<string, unknown>> {
  try {
    return (await p) as Record<string, unknown>;
  } catch (e) {
    if (e instanceof NavSignal) return e.kind === 'notFound' ? { notFound: true } : { redirect: e.to };
    throw e;
  }
}

const full = { title: 'Launch email', assetType: 'email', channel: 'email', audience: 'Trial users', keyMessage: 'Try the new plan', neededBy: '2027-01-29', mandatories: '', references: '' };
const itemIn = (orgId: string, code: string) => db.item.findUniqueOrThrow({ where: { orgId_code: { orgId, code } }, include: { brief: true, stageEvents: { orderBy: { seq: 'asc' } }, reviewRounds: { orderBy: { round: 'asc' } } } });
const counts = async () => ({ items: await db.item.count(), events: await db.stageEvent.count(), rounds: await db.reviewRound.count(), briefs: await db.brief.count() });
const auditOf = (action: string) => db.auditEvent.count({ where: { action } });

beforeEach(async () => {
  await resetAuthTables();
  advanceClock(0);
});

describe('submitIntake', () => {
  it('a requester submits: AL-001 enters brief today with its brief and first stage event; the next code is AL-002', async () => {
    const w = await world();
    await as(w.req);
    expect(await run(submitIntake('a', full))).toEqual({ redirect: '/o/a/assetline/items/AL-001' });
    const it1 = await itemIn(w.a.id, 'AL-001');
    expect(it1).toMatchObject({ stage: 'brief', priority: 'standard', requesterId: w.req.personId, title: 'Launch email', submittedOn: day('2027-01-04'), stageEnteredOn: day('2027-01-04'), neededBy: day('2027-01-29') });
    expect(it1.brief).toMatchObject({ audience: 'Trial users', keyMessage: 'Try the new plan', mandatories: null, references: null });
    expect(it1.stageEvents.map((e) => [e.seq, e.fromStage, e.toStage, e.priority, e.actorId])).toEqual([[1, null, 'brief', 'standard', w.req.personId]]);
    expect(await auditOf('assetline.item.submitted')).toBe(1);

    // An incomplete brief is stored (D-033, D-051): the item waits in brief.
    await as(w.ops);
    expect(await run(submitIntake('a', { ...full, audience: '  ', keyMessage: '' }))).toEqual({ redirect: '/o/a/assetline/items/AL-002' });
    expect((await itemIn(w.a.id, 'AL-002')).brief).toMatchObject({ audience: null, keyMessage: null });
  });

  it('refuses a producer, a member with no assetline person, and a request missing an item field; writes nothing', async () => {
    const w = await world();
    const before = await counts();
    await as(w.prod);
    expect(await run(submitIntake('a', full))).toMatchObject({ code: 'role_not_allowed' });
    await as(w.nobody);
    expect(await run(submitIntake('a', full))).toMatchObject({ code: 'no_person' });
    await as(w.req);
    expect(await run(submitIntake('a', { ...full, title: ' ' }))).toMatchObject({ error: expect.stringContaining('title') });
    expect(await run(submitIntake('a', { ...full, neededBy: '2027-02-30' }))).toMatchObject({ error: expect.stringContaining('needed-by') });
    expect(await run(submitIntake('a', { ...full, assetType: 'poster' }))).toHaveProperty('error');
    expect(await counts()).toEqual(before);
  });

  it('cross-org: a member of org B cannot submit into org A', async () => {
    const w = await world();
    const before = await counts();
    await as(w.bOps);
    expect(await run(submitIntake('a', full))).toEqual({ notFound: true });
    expect(await counts()).toEqual(before);
  });
});

describe('updateBrief', () => {
  it('the own requester or the ops lead completes a brief while it is in brief; others are refused', async () => {
    const w = await world();
    await as(w.req);
    await run(submitIntake('a', { ...full, keyMessage: '' }));
    const { id } = await itemIn(w.a.id, 'AL-001');
    expect(await run(updateBrief('a', { itemId: id, audience: 'Trial users', keyMessage: 'Try it', mandatories: 'Logo top left', references: '' }))).toMatchObject({ notice: expect.stringContaining('7 of 7') });
    expect((await itemIn(w.a.id, 'AL-001')).brief).toMatchObject({ keyMessage: 'Try it', mandatories: 'Logo top left', references: null });

    await as(w.req2);
    expect(await run(updateBrief('a', { itemId: id, audience: 'x', keyMessage: 'x', mandatories: '', references: '' }))).toMatchObject({ code: 'not_own_item' });
    await as(w.prod);
    expect(await run(updateBrief('a', { itemId: id, audience: 'x', keyMessage: 'x', mandatories: '', references: '' }))).toMatchObject({ code: 'role_not_allowed' });
    await as(w.ops);
    expect(await run(updateBrief('a', { itemId: id, audience: 'Trial users', keyMessage: 'Try it now', mandatories: '', references: '' }))).toHaveProperty('notice');
    await run(moveItem('a', { itemId: id, to: 'production', priority: 'standard' }));
    expect(await run(updateBrief('a', { itemId: id, audience: 'x', keyMessage: 'x', mandatories: '', references: '' }))).toMatchObject({ code: 'invalid_transition' });
    expect((await itemIn(w.a.id, 'AL-001')).brief).toMatchObject({ keyMessage: 'Try it now' });
  });

  it('cross-org: another org’s item id is not found, as is any id for a non-member', async () => {
    const w = await world();
    const before = await db.brief.findUniqueOrThrow({ where: { itemId: w.bItemId } });
    await as(w.ops);
    expect(await run(updateBrief('a', { itemId: w.bItemId, audience: 'x', keyMessage: 'x', mandatories: '', references: '' }))).toEqual({ notFound: true });
    expect(await run(updateBrief('a', { itemId: '00000000-0000-4000-8000-000000000999', audience: 'x', keyMessage: 'x', mandatories: '', references: '' }))).toEqual({ notFound: true });
    await as(w.bOps);
    expect(await run(updateBrief('a', { itemId: w.bItemId, audience: 'x', keyMessage: 'x', mandatories: '', references: '' }))).toEqual({ notFound: true });
    expect(await db.brief.findUniqueOrThrow({ where: { itemId: w.bItemId } })).toEqual(before);
  });
});

describe('moveItem', () => {
  it('walks brief → production → review → production → review → publish → published with the PRD §6.6 checks (I1–I4)', async () => {
    const w = await world();
    await as(w.req);
    await run(submitIntake('a', { ...full, audience: '' }));
    const { id } = await itemIn(w.a.id, 'AL-001');
    const move = (to: string, extra: object = {}) => run(moveItem('a', { itemId: id, to, ...extra }));

    expect(await move('production', { priority: 'standard' })).toMatchObject({ code: 'role_not_allowed' }); // I1
    await as(w.ops);
    expect(await move('production', { priority: 'rush' })).toMatchObject({ code: 'brief_incomplete' }); // I2
    expect(await auditOf('assetline.transition.refused')).toBe(2);
    await run(updateBrief('a', { itemId: id, audience: 'Trial users', keyMessage: 'Try the new plan', mandatories: '', references: '' }));
    pin('2027-01-05');
    expect(await move('production', { priority: 'rush' })).toMatchObject({ notice: expect.any(String) });
    let it1 = await itemIn(w.a.id, 'AL-001');
    expect(it1).toMatchObject({ stage: 'production', priority: 'rush', stageEnteredOn: day('2027-01-05') });
    expect(it1.stageEvents.at(-1)).toMatchObject({ seq: 2, fromStage: 'brief', toStage: 'production', priority: 'rush', actorId: w.ops.personId }); // R14

    await as(w.prod);
    expect(await move('review')).toMatchObject({ code: 'no_reviewer_assigned' });
    expect(await move('review', { reviewerId: w.prod.personId })).toMatchObject({ code: 'no_reviewer_assigned' }); // not a reviewer (D-053)
    pin('2027-01-07');
    expect(await move('review', { reviewerId: w.rev.personId })).toHaveProperty('notice');
    expect((await itemIn(w.a.id, 'AL-001')).reviewRounds.map((r) => [r.round, r.reviewerId, r.enteredOn, r.outcome])).toEqual([[1, w.rev.personId, day('2027-01-07'), null]]);

    await as(w.rev2);
    expect(await move('publish')).toMatchObject({ code: 'not_assigned_reviewer' }); // I3
    await as(w.ops);
    expect(await move('publish')).toMatchObject({ code: 'role_not_allowed' });
    await as(w.rev);
    pin('2027-01-08');
    expect(await move('production')).toHaveProperty('notice'); // changes requested
    await as(w.prod);
    pin('2027-01-11');
    expect(await move('review', { reviewerId: w.rev.personId })).toHaveProperty('notice');
    await as(w.rev);
    expect(await move('publish')).toHaveProperty('notice'); // I4
    it1 = await itemIn(w.a.id, 'AL-001');
    expect(it1.reviewRounds.map((r) => [r.round, r.outcome, r.decidedOn])).toEqual([[1, 'changes_requested', day('2027-01-08')], [2, 'approved', day('2027-01-11')]]);

    await as(w.req);
    expect(await move('published')).toMatchObject({ code: 'role_not_allowed' });
    await as(w.prod);
    pin('2027-01-12');
    expect(await move('published')).toHaveProperty('notice');
    it1 = await itemIn(w.a.id, 'AL-001');
    expect(it1).toMatchObject({ stage: 'published', publishedOn: day('2027-01-12'), stageEnteredOn: day('2027-01-12') });
    expect(it1.stageEvents.map((e) => e.toStage)).toEqual(['brief', 'production', 'review', 'production', 'review', 'publish', 'published']);
    expect(it1.stageEvents.map((e) => e.seq)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    await as(w.ops);
    expect(await move('cancelled')).toMatchObject({ code: 'invalid_transition' }); // from an end state
    expect(await auditOf('assetline.item.moved')).toBe(6);
  });

  it('the rush priority chosen on accept sets the production SLA (R14): 2 business days for an email', async () => {
    const w = await world();
    await as(w.ops);
    await run(submitIntake('a', full));
    const { id } = await itemIn(w.a.id, 'AL-001');
    await run(moveItem('a', { itemId: id, to: 'production', priority: 'rush' }));
    const open = await withOrg({ orgId: w.a.id }, (tx) => readBoard(tx, w.a.id));
    expect(boardView(open, '2027-01-06').items[0]).toMatchObject({ priority: 'rush', sla: 2, age: 2, status: 'due_today' });
  });

  it('a requester cancels their own item in brief; not someone else’s; a move dated before the stage entry is refused (D-050)', async () => {
    const w = await world();
    await as(w.req);
    await run(submitIntake('a', full));
    const { id } = await itemIn(w.a.id, 'AL-001');
    await as(w.req2);
    expect(await run(moveItem('a', { itemId: id, to: 'cancelled' }))).toMatchObject({ code: 'not_own_item' });
    await as(w.req);
    pin('2027-01-01');
    expect(await run(moveItem('a', { itemId: id, to: 'cancelled' }))).toMatchObject({ code: 'before_stage_entry' });
    pin('2027-01-04');
    expect(await run(moveItem('a', { itemId: id, to: 'cancelled' }))).toHaveProperty('notice');
    expect(await itemIn(w.a.id, 'AL-001')).toMatchObject({ stage: 'cancelled' });
  });

  it('cross-org: another org’s item or reviewer id is not found, as is any call from a non-member; nothing is written', async () => {
    const w = await world();
    await as(w.ops);
    await run(submitIntake('a', full));
    const { id } = await itemIn(w.a.id, 'AL-001');
    await run(moveItem('a', { itemId: id, to: 'production', priority: 'standard' }));
    const before = await counts();
    expect(await run(moveItem('a', { itemId: w.bItemId, to: 'cancelled' }))).toEqual({ notFound: true });
    expect(await run(moveItem('a', { itemId: id, to: 'review', reviewerId: w.bPersonId }))).toEqual({ notFound: true });
    await as(w.bOps);
    expect(await run(moveItem('a', { itemId: id, to: 'cancelled' }))).toEqual({ notFound: true });
    expect(await counts()).toEqual(before);
    expect(await db.item.findUniqueOrThrow({ where: { id: w.bItemId } })).toMatchObject({ stage: 'brief' });
  });
});

// Review fixes (D-064): cases the independent review of PR #5 found untested.
describe('moveItem and updateBrief, more refusals (D-064)', () => {
  async function inReview() {
    const w = await world();
    await as(w.ops);
    await run(submitIntake('a', full));
    const { id } = await itemIn(w.a.id, 'AL-001');
    await run(moveItem('a', { itemId: id, to: 'production', priority: 'standard' }));
    await as(w.prod);
    await run(moveItem('a', { itemId: id, to: 'review', reviewerId: w.rev.personId }));
    return { w, id };
  }

  it('a reviewer cannot decide someone else’s round by naming themself; a producer cannot accept; refusals write nothing but the refusal audit', async () => {
    const { w, id } = await inReview();
    const before = await counts();
    const moved = await auditOf('assetline.item.moved');
    await as(w.rev2);
    expect(await run(moveItem('a', { itemId: id, to: 'publish', reviewerId: w.rev2.personId }))).toMatchObject({ code: 'not_assigned_reviewer' });
    expect(await counts()).toEqual(before);
    expect(await auditOf('assetline.item.moved')).toBe(moved);
    expect(await itemIn(w.a.id, 'AL-001')).toMatchObject({ stage: 'review' });

    await as(w.req);
    await run(submitIntake('a', full));
    const two = await itemIn(w.a.id, 'AL-002');
    await as(w.prod);
    expect(await run(moveItem('a', { itemId: two.id, to: 'production', priority: 'rush' }))).toMatchObject({ code: 'role_not_allowed' });
    expect(await itemIn(w.a.id, 'AL-002')).toMatchObject({ stage: 'brief', priority: 'standard' });
  });

  it('a member with no assetline person is refused by updateBrief and moveItem too', async () => {
    const { w, id } = await inReview();
    const before = await counts();
    await as(w.nobody);
    expect(await run(moveItem('a', { itemId: id, to: 'cancelled' }))).toMatchObject({ code: 'no_person' });
    expect(await run(updateBrief('a', { itemId: id, audience: 'x', keyMessage: 'x', mandatories: '', references: '' }))).toMatchObject({ code: 'no_person' });
    expect(await counts()).toEqual(before);
  });

  it('the producer who sends an item to review becomes its producer (board owner); cancel from review leaves the round undecided', async () => {
    const { w, id } = await inReview();
    expect(await itemIn(w.a.id, 'AL-001')).toMatchObject({ producerId: w.prod.personId });
    await as(w.ops);
    expect(await run(moveItem('a', { itemId: id, to: 'cancelled' }))).toHaveProperty('notice');
    const it1 = await itemIn(w.a.id, 'AL-001');
    expect(it1).toMatchObject({ stage: 'cancelled' });
    expect(it1.reviewRounds.map((r) => [r.round, r.outcome, r.decidedOn])).toEqual([[1, null, null]]);
  });

  it('a move refused as before the stage entry is audited (D-053)', async () => {
    const w = await world();
    await as(w.req);
    await run(submitIntake('a', full));
    const { id } = await itemIn(w.a.id, 'AL-001');
    pin('2027-01-01');
    expect(await run(moveItem('a', { itemId: id, to: 'cancelled' }))).toMatchObject({ code: 'before_stage_entry' });
    expect(await auditOf('assetline.transition.refused')).toBe(1);
  });

  it('two decisions on the same round at once: one moves the item, the other is refused, history has one entry for it', async () => {
    const { w, id } = await inReview();
    await as(w.rev);
    const [x, y] = await Promise.all([run(moveItem('a', { itemId: id, to: 'publish' })), run(moveItem('a', { itemId: id, to: 'production' }))]);
    expect([x, y].filter((r) => 'notice' in r)).toHaveLength(1);
    expect([x, y].filter((r) => 'error' in r)).toHaveLength(1);
    const it1 = await itemIn(w.a.id, 'AL-001');
    expect(it1.stageEvents.map((e) => e.seq)).toEqual([1, 2, 3, 4]);
    expect(it1.reviewRounds.filter((r) => r.outcome !== null)).toHaveLength(1);
  });
});
