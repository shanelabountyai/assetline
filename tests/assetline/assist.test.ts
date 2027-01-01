import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { aiEnabled, briefGapFor, commentSummaryFor, SOURCE_LABEL } from '@/app/assetline/assist';

// PHASE-4-PLAN L2–L5 (D-085 to D-089). Inputs are the seeded demo facts (scripts/assetline/demo-data.ts): AL-107's two
// round-1 comments by Imani K. (copy, legal), AL-102's brief without a key message. Expected template texts derived by
// hand in the plan; the model texts are the fixture's, so the test reads them from the fixture file.

const FIX = JSON.parse(readFileSync('src/app/assetline/fake-model.json', 'utf8')) as { summary: Record<string, Record<string, string>>; briefGap: Record<string, Record<string, string>> };
const AL107 = [{ reviewer: 'Imani K.', tag: 'copy' }, { reviewer: 'Imani K.', tag: 'legal' }];

describe('the AI flag (D-085)', () => {
  it('is on only for AI_ENABLED=1; unset and 0 are off', () => {
    expect(aiEnabled('1')).toBe(true);
    expect(aiEnabled('0')).toBe(false);
    expect(aiEnabled(undefined)).toBe(false);
    expect(aiEnabled('')).toBe(false);
  });
});

describe('comment summary (R13 through the app)', () => {
  it('L2 AL-107 with the flag off: the template text', () => {
    expect(commentSummaryFor('acme', 'AL-107', AL107, false)).toEqual({ source: 'template', text: '2 comments from 1 reviewer: copy 1, legal 1.' });
  });
  it('L3 AL-107 with the flag on: the fake model’s fixture text, marked as fake', () => {
    const r = commentSummaryFor('acme', 'AL-107', AL107, true);
    expect(r).toEqual({ source: 'model', text: FIX.summary.acme!['AL-107'] });
    expect(r.text.startsWith('[Fake model fixture]')).toBe(true);
  });
  it('L5 AL-101 with the flag on: no fixture for it, so the template ("No review comments.")', () => {
    expect(commentSummaryFor('acme', 'AL-101', [], true)).toEqual({ source: 'template', text: 'No review comments.' });
  });
  it('refuses a tag outside the closed set instead of guessing', () => {
    expect(() => commentSummaryFor('acme', 'AL-9', [{ reviewer: 'X', tag: 'tone' }], false)).toThrow(/unexpected comment tag/);
  });
});

describe('the fixture belongs to one org (D-097)', () => {
  it('another org’s AL-107 and AL-102, flag on, get the template, never the demo org’s text', () => {
    expect(commentSummaryFor('other', 'AL-107', AL107, true)).toEqual({ source: 'template', text: '2 comments from 1 reviewer: copy 1, legal 1.' });
    expect(briefGapFor('other', 'AL-102', ['keyMessage'], true).source).toBe('template');
  });
});

describe('brief-gap suggestion through the app', () => {
  it('L4 AL-102 (key message missing) with the flag off: K1’s template text', () => {
    expect(briefGapFor('acme', 'AL-102', ['keyMessage'], false)).toEqual({ source: 'template', text: 'Missing 1 of 7 fields: key message. Ask the requester: What one thing should they take away?' });
  });
  it('AL-102 with the flag on: the fixture text, marked as fake', () => {
    expect(briefGapFor('acme', 'AL-102', ['keyMessage'], true)).toEqual({ source: 'model', text: FIX.briefGap.acme!['AL-102'] });
  });
  it('a complete brief never reaches the fake, flag on or off', () => {
    expect(briefGapFor('acme', 'AL-102', [], true)).toEqual({ source: 'template', text: 'Brief complete: nothing to ask.' });
  });
});

describe('the fixture speaks only for the facts it was written for (D-100)', () => {
  it('AL-102 missing something other than its key message gets the template, flag on', () => {
    expect(briefGapFor('acme', 'AL-102', ['audience'], true)).toEqual({ source: 'template', text: 'Missing 1 of 7 fields: audience. Ask the requester: Who is it for?' });
    expect(briefGapFor('acme', 'AL-102', ['audience', 'keyMessage'], true).source).toBe('template');
  });
  it('AL-107 with other comments than the two it describes gets the template, flag on', () => {
    expect(commentSummaryFor('acme', 'AL-107', [], true)).toEqual({ source: 'template', text: 'No review comments.' });
    expect(commentSummaryFor('acme', 'AL-107', [...AL107, { reviewer: 'Imani K.', tag: 'data' }], true).source).toBe('template');
  });
  it('comment order does not matter', () => {
    expect(commentSummaryFor('acme', 'AL-107', [...AL107].reverse(), true).source).toBe('model');
  });
});

describe('labels (PRD design rule 7)', () => {
  it('name the fake model and the template', () => {
    expect(SOURCE_LABEL).toEqual({ model: 'AI-assisted (fake model in demo)', summary: 'Template summary', suggestion: 'Template suggestion' });
  });
  it('every fixture text says it is a fake-model fixture', () => {
    for (const t of [FIX.summary, FIX.briefGap].flatMap((byOrg) => Object.values(byOrg).flatMap((m) => Object.values(m)))) expect(t.startsWith('[Fake model fixture]')).toBe(true);
  });
});
