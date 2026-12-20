import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import { dbSystem as db } from '@/core/db/system'; // fixtures run as the owner role (RLS enforce leg)
import { DEMO_ORG, seedAssetline } from '../../scripts/assetline/seed';
import { resetAuthTables, signInAs } from '../helpers/auth';
import { NavSignal } from '../helpers/next';
import { addMember, makeOrg } from '../helpers/org';

// PHASE-4-PLAN step 4.5 (D-090, D-092): every assetline page refuses a member of another org with notFound() before
// anything is read (INV-01), and item detail refuses a code that exists only in another org. Positive controls render the
// bottleneck page and item detail for a member of the demo org; their expected values are golden E (PRD §7, by hand) and
// PHASE-4-PLAN L2 / L4. The AI flag is unset here, so the template texts show (D-085).

const { default: Board } = await import('@/app/o/[org]/assetline/page');
const { default: NewRequest } = await import('@/app/o/[org]/assetline/new/page');
const { default: ItemPage } = await import('@/app/o/[org]/assetline/items/[code]/page');
const { default: Bottlenecks } = await import('@/app/o/[org]/assetline/bottlenecks/page');

const G = JSON.parse(readFileSync('src/assetline/fixtures/golden.json', 'utf8')) as { asOfBoard: string; E: { E2_order: string[] } };

beforeEach(resetAuthTables);

async function outcome(p: Promise<unknown>): Promise<'notFound' | 'ok' | string> {
  try {
    await p;
    return 'ok';
  } catch (e) {
    if (e instanceof NavSignal) return e.kind === 'notFound' ? 'notFound' : `redirect ${e.to}`;
    throw e;
  }
}

const q = (o: Record<string, string> = {}) => Promise.resolve(o);
const pages = (slug: string, code = 'AL-101') => ({
  board: () => Board({ params: Promise.resolve({ org: slug }), searchParams: q() }),
  new: () => NewRequest({ params: Promise.resolve({ org: slug }) }),
  item: () => ItemPage({ params: Promise.resolve({ org: slug, code }), searchParams: q() }),
  bottlenecks: () => Bottlenecks({ params: Promise.resolve({ org: slug }), searchParams: q() }),
});

/** The demo org (board E) and a second org with one member and no assetline data. */
async function world() {
  await seedAssetline();
  const demo = await db.org.findUniqueOrThrow({ where: { slug: DEMO_ORG }, select: { id: true } });
  const other = await makeOrg('other');
  const insider = await addMember(demo.id, 'member', 'insider@example.test');
  const outsider = await addMember(other.id, 'member', 'outsider@example.test');
  return { demo, other, insider, outsider };
}

describe('assetline pages refuse another org (INV-01)', () => {
  it('each of the four pages is notFound for a member of another org', async () => {
    const w = await world();
    await signInAs(w.outsider.id, { mfa: true });
    const got = Object.fromEntries(await Promise.all(Object.entries(pages(DEMO_ORG)).map(async ([k, f]) => [k, await outcome(f())])));
    expect(got).toEqual({ board: 'notFound', new: 'notFound', item: 'notFound', bottlenecks: 'notFound' });
  });

  it('item detail is notFound for a code that exists only in another org, though the viewer’s own org has items', async () => {
    const w = await world();
    // The other org gets assetline data of its own (one item, AL-001), so the miss is about the code, not an empty org.
    const p = await db.person.create({ data: { orgId: w.other.id, name: 'O Req', email: 'o-req@example.test', role: 'requester' } });
    const d = (s: string) => new Date(`${s}T00:00:00Z`);
    await db.item.create({ data: { orgId: w.other.id, code: 'AL-001', title: 'Other item', assetType: 'email', channel: 'email', priority: 'standard', requesterId: p.id, stage: 'brief', stageEnteredOn: d('2027-01-04'), submittedOn: d('2027-01-04'), neededBy: d('2027-01-29') } });
    await signInAs(w.outsider.id, { mfa: true });
    expect(await outcome(pages('other', 'AL-001').item())).toBe('ok'); // control: its own code opens
    expect(await outcome(pages('other', 'AL-107').item())).toBe('notFound'); // AL-107 exists only in the demo org
  });

  it('control: the same four pages open for a member of the org', async () => {
    const w = await world();
    await signInAs(w.insider.id, { mfa: true });
    const got = Object.fromEntries(await Promise.all(Object.entries(pages(DEMO_ORG)).map(async ([k, f]) => [k, await outcome(f())])));
    expect(got).toEqual({ board: 'ok', new: 'ok', item: 'ok', bottlenecks: 'ok' });
  });
});

describe('what the Phase 4 views show (flag off)', () => {
  it('the bottleneck page at 2027-01-14: top bottleneck review, stages in golden E2 order, Imani K. first, AL-107 churning', async () => {
    const w = await world();
    await signInAs(w.insider.id, { mfa: true });
    const html = renderToStaticMarkup((await Bottlenecks({ params: Promise.resolve({ org: DEMO_ORG }), searchParams: q({ asOf: G.asOfBoard }) })) as React.ReactElement);
    expect(html).toContain('Top bottleneck: review, 3 business days over SLA.');
    const stageOrder = [...html.matchAll(/data-group="stage" data-key="(\w+)"/g)].map((m) => m[1]);
    expect(stageOrder).toEqual(G.E.E2_order);
    expect([...html.matchAll(/data-group="reviewer" data-key="([^"]+)"/g)].map((m) => m[1])).toEqual(['Imani K.', 'Theo B.']);
    expect([...html.matchAll(/data-churn="([^"]+)"/g)].map((m) => m[1])).toEqual(['AL-107']);
  });

  it('item detail: AL-107 shows the template comment summary (L2); AL-102 the template brief-gap suggestion (L4)', async () => {
    const w = await world();
    await signInAs(w.insider.id, { mfa: true });
    const render = async (code: string) => renderToStaticMarkup((await ItemPage({ params: Promise.resolve({ org: DEMO_ORG, code }), searchParams: q({ asOf: G.asOfBoard }) })) as React.ReactElement);
    const h107 = await render('AL-107');
    expect(h107).toContain('data-summary="template"');
    expect(h107).toContain('Template summary');
    expect(h107).toContain('2 comments from 1 reviewer: copy 1, legal 1.');
    expect(h107).not.toContain('data-suggestion='); // complete brief: no suggestion
    const h102 = await render('AL-102');
    expect(h102).toContain('data-suggestion="template"');
    expect(h102).toContain('Template suggestion');
    expect(h102).toContain('Missing 1 of 7 fields: key message. Ask the requester: What one thing should they take away?');
    expect(h102).not.toContain('Fake model fixture');
  });
});
