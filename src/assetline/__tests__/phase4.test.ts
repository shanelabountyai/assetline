// Phase 4 engine cases (PHASE-4-PLAN "New worked examples", D-084, D-089, D-090). Expected values were derived by hand
// in the plan before the code; golden.json is not changed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BRIEF_GAP_QUESTIONS, DEFAULT_POLICY, REQUIRED_BRIEF_FIELDS, briefGapSuggestion, revisionChurn,
  type BriefField, type BriefGapModel, type ReviewOutcome,
} from '../engine/index.ts';

const cr: ReviewOutcome = 'changes_requested';
const ap: ReviewOutcome = 'approved';

// ---- J. Revision-churn list (R8)

const J1 = [
  { id: 'AL-201', outcomes: [cr, ap] },
  { id: 'AL-202', outcomes: [cr, cr, cr] },
  { id: 'AL-203', outcomes: [ap] },
  { id: 'AL-204', outcomes: [cr, cr] },
  { id: 'AL-205', outcomes: [] },
];

test('J1 churn: items with a revision round, most revisions first; excess above the limit of 2', () => {
  assert.deepEqual(revisionChurn(J1), [
    { id: 'AL-202', reviewRounds: 3, revisionRounds: 3, firstPassApproval: false, excessRevisions: true },
    { id: 'AL-204', reviewRounds: 2, revisionRounds: 2, firstPassApproval: false, excessRevisions: false },
    { id: 'AL-201', reviewRounds: 2, revisionRounds: 1, firstPassApproval: false, excessRevisions: false },
  ]);
});

test('J2 churn: a tie on revisions is broken by code A→Z, whatever the input order', () => {
  const rows = revisionChurn([{ id: 'AL-302', outcomes: [cr] }, { id: 'AL-301', outcomes: [cr, ap] }]);
  assert.deepEqual(rows.map((r) => r.id), ['AL-301', 'AL-302']);
});

test('J3 churn: no items, no rows', () => {
  assert.deepEqual(revisionChurn([]), []);
});

test('J4 churn: the revision limit comes from the policy (AC3)', () => {
  const rows = revisionChurn(J1, { ...DEFAULT_POLICY, revisionLimit: 1 });
  assert.deepEqual(rows.map((r) => [r.id, r.excessRevisions]), [['AL-202', true], ['AL-204', true], ['AL-201', false]]);
});

test('churn does not reorder or change its input', () => {
  const input = [{ id: 'AL-2', outcomes: [cr] }, { id: 'AL-1', outcomes: [cr, cr] }];
  const copy = JSON.parse(JSON.stringify(input));
  revisionChurn(input);
  assert.deepEqual(input, copy);
});

// ---- K. Brief-gap suggestion (same fallback pattern as R13)

const K1_TEXT = 'Missing 1 of 7 fields: key message. Ask the requester: What one thing should they take away?';
const K2_TEXT = 'Missing 2 of 7 fields: audience, key message. Ask the requester: Who is it for? What one thing should they take away?';

/** A model that records whether it was called. */
function spy(reply: () => string): BriefGapModel & { calls: number } {
  const m = { calls: 0, suggest: () => { m.calls++; return reply(); } };
  return m;
}

test('K1 one field missing, AI off: template text ("1 of 7 fields", as R12 reads "N of 7")', () => {
  assert.deepEqual(briefGapSuggestion(['keyMessage'], { aiEnabled: false }), { source: 'template', text: K1_TEXT });
});

test('K2 two fields missing, AI off: template, labels and questions in R12 order', () => {
  assert.deepEqual(briefGapSuggestion(['audience', 'keyMessage'], { aiEnabled: false }), { source: 'template', text: K2_TEXT });
});

test('K3 missing fields given out of order come back in R12 order', () => {
  assert.deepEqual(briefGapSuggestion(['keyMessage', 'audience'], { aiEnabled: false }), { source: 'template', text: K2_TEXT });
});

test('K4 nothing missing: "Brief complete" and the model is not called, even with AI on', () => {
  const m = spy(() => 'SHOULD NOT APPEAR');
  assert.deepEqual(briefGapSuggestion([], { aiEnabled: true, model: m }), { source: 'template', text: 'Brief complete: nothing to ask.' });
  assert.equal(m.calls, 0);
});

test('K5 AI on, the fake returns text: source model', () => {
  const m: BriefGapModel = { suggest: () => 'FAKE SUGGESTION' };
  assert.deepEqual(briefGapSuggestion(['keyMessage'], { aiEnabled: true, model: m }), { source: 'model', text: 'FAKE SUGGESTION' });
});

test('K6 AI on, the model throws: template, same as K1', () => {
  const m = spy(() => { throw new Error('model down'); });
  assert.deepEqual(briefGapSuggestion(['keyMessage'], { aiEnabled: true, model: m }), { source: 'template', text: K1_TEXT });
  assert.equal(m.calls, 1);
});

test('K7 AI on, the model returns blank: template, same as K1', () => {
  const m: BriefGapModel = { suggest: () => '   ' };
  assert.deepEqual(briefGapSuggestion(['keyMessage'], { aiEnabled: true, model: m }), { source: 'template', text: K1_TEXT });
});

test('K8 AI off with a model given: template, and the model is not called', () => {
  const m = spy(() => 'SHOULD NOT APPEAR');
  assert.deepEqual(briefGapSuggestion(['keyMessage'], { aiEnabled: false, model: m }), { source: 'template', text: K1_TEXT });
  assert.equal(m.calls, 0);
});

test('every R12 field has a question (rules are data), and all seven missing reads in R12 order', () => {
  assert.deepEqual(Object.keys(BRIEF_GAP_QUESTIONS).sort(), [...REQUIRED_BRIEF_FIELDS].sort());
  const all = briefGapSuggestion([...REQUIRED_BRIEF_FIELDS].reverse() as BriefField[], { aiEnabled: false }).text;
  assert.equal(
    all,
    'Missing 7 of 7 fields: title, asset type, channel, audience, key message, needed by, requester. Ask the requester: ' +
      'What should the asset be called? Which asset type is it? Where will it run? Who is it for? What one thing should they take away? When is it needed? Who is asking for it?',
  );
});

