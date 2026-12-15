// Every PRD §7 worked example as a golden test (AC1).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  addBusinessDays, boardView, briefCompleteness, businessDaysBetween, canTransition, cycleTime,
  effectiveStart, fakeModel, isBusinessDay, lateBy, leadTimeCheck, requiredLead, stageClock,
  summarizeComments, summarizeRounds,
  type AssetType, type OpenItem, type Priority, type ReviewComment, type ReviewOutcome, type Stage,
} from '../engine/index.ts';

const G = JSON.parse(readFileSync(new URL('../fixtures/golden.json', import.meta.url), 'utf8'));

for (const c of G.A.isBusinessDay) test(`${c.id} isBusinessDay ${c.date}`, () => assert.equal(isBusinessDay(c.date), c.expected));
for (const c of G.A.effectiveStart) test(`${c.id} effectiveStart ${c.date}`, () => assert.equal(effectiveStart(c.date), c.expected));
for (const c of G.A.between) test(`${c.id} businessDaysBetween`, () => assert.equal(businessDaysBetween(c.a, c.b), c.expected));
for (const c of G.A.add) test(`${c.id} addBusinessDays`, () => assert.equal(addBusinessDays(c.date, c.n), c.expected));

for (const c of G.B) {
  test(`${c.id} stage clock`, () => {
    const r = stageClock({ stage: c.stage as Stage, priority: c.priority as Priority, assetType: c.assetType as AssetType | undefined, enteredOn: c.enteredOn, asOf: c.asOf });
    assert.equal(r.age, c.age);
    assert.equal(r.status, c.status);
    assert.equal(r.daysOver, c.daysOver);
    if (c.dueDate) assert.equal(r.dueDate, c.dueDate);
  });
}

test('§6.3 required lead table', () => {
  for (const [t, v] of Object.entries(G.requiredLead) as [AssetType, Record<Priority, number>][]) {
    assert.equal(requiredLead(t, 'standard'), v.standard, `${t} standard`);
    assert.equal(requiredLead(t, 'rush'), v.rush, `${t} rush`);
  }
});

for (const c of G.C) {
  test(`${c.id} lead-time check`, () => {
    const r = leadTimeCheck(c.assetType as AssetType, c.submittedOn, c.neededBy);
    assert.equal(r.available, c.available);
    assert.equal(r.result, c.result);
  });
}

for (const c of G.D) {
  test(`${c.id} review rounds`, () => {
    const r = summarizeRounds(c.outcomes as ReviewOutcome[]);
    assert.deepEqual(r, { reviewRounds: c.reviewRounds, revisionRounds: c.revisionRounds, firstPassApproval: c.firstPassApproval, excessRevisions: c.excessRevisions });
  });
}

test('D5 review clock restarts on re-entry', () => {
  const c = G.D5;
  const r = stageClock({ stage: c.stage, priority: c.priority, enteredOn: c.enteredOn, asOf: c.asOf });
  assert.equal(r.age, c.age);
  assert.equal(r.status, c.status);
});

const board = boardView(G.E.items as OpenItem[], G.asOfBoard);
test('E items: ages and statuses', () => {
  for (const it of board.items) {
    const e = G.E.itemExpect[it.id];
    assert.deepEqual({ age: it.age, status: it.status, daysOver: it.daysOver }, e, it.id);
  }
});
test('E1 stage table', () => {
  for (const row of board.stages) {
    const { key, ...rest } = row;
    assert.deepEqual(rest, G.E.E1_stages[key], key);
  }
});
test('E2 stage ranking and top bottleneck', () => {
  assert.deepEqual(board.stages.map((r) => r.key), G.E.E2_order);
  assert.equal(board.topStage, G.E.E2_top);
});
test('E3 reviewer table', () => {
  assert.deepEqual(board.reviewers, G.E.E3_reviewers);
  assert.equal(board.topReviewer, 'Imani K.');
});
test('E4 board totals', () => assert.deepEqual(board.totals, G.E.E4_totals));

for (const c of G.F.cycle) test(`${c.id} cycle time`, () => assert.equal(cycleTime(c.submittedOn, c.publishedOn), c.expected));
for (const c of G.F.late) test(`${c.id} late by`, () => assert.equal(lateBy(c.neededBy, c.publishedOn), c.expected));

for (const c of G.G) {
  test(`${c.id} brief completeness`, () => {
    const r = briefCompleteness(c.brief);
    assert.equal(r.complete, c.complete);
    assert.equal(r.filled, c.filled);
    assert.equal(r.required, 7);
    assert.deepEqual(r.missing, c.missing);
  });
}

const comments = G.H.comments as ReviewComment[];
test('H1 AI off → template', () => assert.deepEqual(summarizeComments(comments, { aiEnabled: false, model: fakeModel('FAKE SUMMARY') }), { source: 'template', text: G.H.templateText }));
test('H2 AI on, fake model', () => assert.deepEqual(summarizeComments(comments, { aiEnabled: true, model: fakeModel('FAKE SUMMARY') }), { source: 'model', text: 'FAKE SUMMARY' }));
test('H3 AI on, model throws → template', () => {
  const broken = { summarize: (): string => { throw new Error('boom'); } };
  assert.deepEqual(summarizeComments(comments, { aiEnabled: true, model: broken }), { source: 'template', text: G.H.templateText });
});

const completeBrief = G.G[0].brief;
test('I1 requester cannot accept a brief', () =>
  assert.deepEqual(canTransition({ state: 'brief', requesterId: 'u-req-1', brief: completeBrief }, 'production', { id: 'u-req-1', role: 'requester' }), { allowed: false, reason: 'role_not_allowed' }));
test('I2 ops lead blocked by incomplete brief', () =>
  assert.deepEqual(canTransition({ state: 'brief', requesterId: 'u-req-1', brief: G.G[1].brief }, 'production', { id: 'u-ops', role: 'ops_lead' }), { allowed: false, reason: 'brief_incomplete' }));
test('I3 unassigned reviewer cannot approve', () =>
  assert.deepEqual(canTransition({ state: 'review', requesterId: 'u-req-1', reviewerId: 'Imani K.' }, 'publish', { id: 'Theo B.', role: 'reviewer' }), { allowed: false, reason: 'not_assigned_reviewer' }));
test('I4 assigned reviewer approves', () =>
  assert.deepEqual(canTransition({ state: 'review', requesterId: 'u-req-1', reviewerId: 'Imani K.' }, 'publish', { id: 'Imani K.', role: 'reviewer' }), { allowed: true, to: 'publish' }));
