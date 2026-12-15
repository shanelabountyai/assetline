// Rule-level checks beyond the worked examples (AC2–AC6).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_POLICY, addBusinessDays, boardView, businessDaysBetween, canTransition, stageAge, stageClock,
  templateSummary, summarizeComments, slaFor, type Policy,
} from '../engine/index.ts';

test('businessDaysBetween is never negative across a range of pairs (AC4)', () => {
  const days = ['2026-12-28', '2027-01-01', '2027-01-02', '2027-01-04', '2027-01-18', '2027-01-29', '2027-02-02'];
  for (const a of days) for (const b of days) assert.ok(businessDaysBetween(a, b) >= 0, `${a}..${b}`);
});

test('weekend and holiday are treated the same (AC4)', () => {
  // Fri Jan 15 → Tue Jan 19 crosses Sat, Sun and the Jan 18 holiday.
  assert.equal(businessDaysBetween('2027-01-15', '2027-01-19'), 1);
  const noHoliday = businessDaysBetween('2027-01-15', '2027-01-19', []);
  assert.equal(noHoliday, 2);
});

test('age at the due date equals the SLA for every stage and asset type', () => {
  for (const t of Object.keys(DEFAULT_POLICY.productionSla) as (keyof Policy['productionSla'])[]) {
    for (const p of ['standard', 'rush'] as const) {
      for (const s of ['brief', 'production', 'review', 'publish'] as const) {
        const entered = '2027-01-08';
        const sla = slaFor(s, p, t);
        const due = addBusinessDays(entered, sla);
        assert.equal(stageAge(entered, due), sla, `${s}/${t}/${p}`);
        assert.equal(stageClock({ stage: s, priority: p, assetType: t, enteredOn: entered, asOf: due }).status, 'due_today');
      }
    }
  }
});

test('policy is data: changing the SLA table changes the result (AC3)', () => {
  const p: Policy = { ...DEFAULT_POLICY, stageSla: { ...DEFAULT_POLICY.stageSla, brief: { standard: 5, rush: 1 } } };
  const r = stageClock({ stage: 'brief', priority: 'standard', enteredOn: '2027-01-04', asOf: '2027-01-08' }, p);
  assert.equal(r.status, 'on_track');
  const noHol: Policy = { ...DEFAULT_POLICY, holidays: [] };
  assert.equal(stageAge('2027-01-15', '2027-01-19', noHol), 2);
});

test('invalid dates are rejected', () => {
  assert.throws(() => businessDaysBetween('2027-02-30', '2027-03-01'));
  assert.throws(() => businessDaysBetween('20270101', '2027-03-01'));
  assert.throws(() => addBusinessDays('2027-01-04', -1));
});

test('production SLA needs an asset type', () => {
  assert.throws(() => slaFor('production', 'standard', undefined));
});

test('template summary wording (R13)', () => {
  assert.equal(templateSummary([]), 'No review comments.');
  assert.equal(templateSummary([{ reviewer: 'A', tag: 'brand' }]), '1 comment from 1 reviewer: brand 1.');
  assert.equal(
    templateSummary([{ reviewer: 'A', tag: 'visual' }, { reviewer: 'A', tag: 'brand' }]),
    '2 comments from 1 reviewer: brand 1, visual 1.',
  );
});

test('model returning empty text falls back; no model falls back', () => {
  const c = [{ reviewer: 'A', tag: 'copy' as const }];
  assert.equal(summarizeComments(c, { aiEnabled: true, model: { summarize: () => '  ' } }).source, 'template');
  assert.equal(summarizeComments(c, { aiEnabled: true }).source, 'template');
});

test('no bottleneck when nothing is over SLA', () => {
  const b = boardView([{ id: 'X', stage: 'brief', priority: 'standard', stageEnteredOn: '2027-01-14' }], '2027-01-14');
  assert.equal(b.topStage, null);
  assert.equal(b.topReviewer, null);
});

test('transition check order and remaining reason codes (§6.6)', () => {
  const rev = { state: 'review' as const, requesterId: 'r1', reviewerId: 'rv1' };
  assert.deepEqual(canTransition(rev, 'publish', { id: 'p1', role: 'producer' }), { allowed: false, reason: 'role_not_allowed' });
  assert.deepEqual(canTransition({ state: 'published', requesterId: 'r1' }, 'cancelled', { id: 'o', role: 'ops_lead' }), { allowed: false, reason: 'invalid_transition' });
  assert.deepEqual(canTransition({ state: 'brief', requesterId: 'r1' }, 'review', { id: 'o', role: 'ops_lead' }), { allowed: false, reason: 'invalid_transition' });
  assert.deepEqual(canTransition({ state: 'production', requesterId: 'r1' }, 'review', { id: 'p1', role: 'producer' }), { allowed: false, reason: 'no_reviewer_assigned' });
  assert.deepEqual(canTransition({ state: 'brief', requesterId: 'r1' }, 'cancelled', { id: 'r2', role: 'requester' }), { allowed: false, reason: 'not_own_item' });
  assert.deepEqual(canTransition({ state: 'brief', requesterId: 'r1' }, 'cancelled', { id: 'r1', role: 'requester' }), { allowed: true, to: 'cancelled' });
  assert.deepEqual(canTransition({ state: 'production', requesterId: 'r1' }, 'cancelled', { id: 'r1', role: 'requester' }), { allowed: false, reason: 'role_not_allowed' });
  assert.deepEqual(canTransition(rev, 'production', { id: 'rv1', role: 'reviewer' }), { allowed: true, to: 'production' });
  assert.deepEqual(canTransition({ state: 'publish', requesterId: 'r1' }, 'published', { id: 'rv1', role: 'reviewer' }), { allowed: false, reason: 'role_not_allowed' });
  assert.deepEqual(canTransition({ state: 'publish', requesterId: 'r1' }, 'published', { id: 'p1', role: 'producer' }), { allowed: true, to: 'published' });
});

test('engines are pure: no Date.now / clock reads in engine source (AC2)', async () => {
  const { readdirSync, readFileSync } = await import('node:fs');
  const dir = new URL('../engine/', import.meta.url);
  for (const f of readdirSync(dir)) {
    const src = readFileSync(new URL(f, dir), 'utf8');
    assert.ok(!/Date\.now|new Date\(\)|fetch\(|process\.env|from 'node:(fs|http|https|net)'/.test(src), f);
  }
});
