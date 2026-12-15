import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { boardView, type OpenItem } from '@/assetline/engine';
import { readBoard, readBoardPage, readItem, readPeople, readViewer } from '@/app/assetline/store';
import { withOrg } from '@/core/db/rls';
import { dbSystem as db } from '@/core/db/system'; // fixtures run as the owner role (RLS enforce leg)
import { DEMO_ORG, seedAssetline } from '../../scripts/assetline/seed';
import { resetAuthTables } from '../helpers/auth';

// PHASE-3-PLAN step 3.2 (D-047). Expected board values come only from golden.json E (PRD §7, derived by hand).
const G = JSON.parse(readFileSync('src/assetline/fixtures/golden.json', 'utf8')) as {
  asOfBoard: string;
  E: { items: OpenItem[]; itemExpect: Record<string, { age: number; status: string; daysOver: number }>; E4_totals: object };
};

beforeEach(resetAuthTables);
const orgIdOf = async (slug: string) => (await db.org.findUniqueOrThrow({ where: { slug }, select: { id: true } })).id;

describe('assetline store reads (Phase 3)', () => {
  it('board rows carry the engine inputs of loadBoard and reproduce golden E through boardView', async () => {
    await seedAssetline();
    const orgId = await orgIdOf(DEMO_ORG);
    const page = await withOrg({ orgId }, (tx) => readBoardPage(tx, orgId));
    expect(page.rows.map((r) => r.open)).toEqual(await withOrg({ orgId }, (tx) => readBoard(tx, orgId)));
    expect(page.rows.map((r) => r.open)).toMatchObject(G.E.items); // golden E names asset types only where the SLA needs one
    const view = boardView(page.rows.map((r) => r.open), G.asOfBoard);
    expect(view.totals).toEqual(G.E.E4_totals);
    for (const c of view.items) expect({ age: c.age, status: c.status, daysOver: c.daysOver }, c.id).toEqual(G.E.itemExpect[c.id]);
    const r107 = page.rows.find((r) => r.code === 'AL-107')!;
    expect(r107).toMatchObject({ title: 'Feature highlight carousel', rounds: 1, owner: 'Dev P.' }); // decided rounds only (R8): round 2 is open
    expect(page.closed).toEqual([]);
  });

  it('reads one item by code with its stage history in order and its rounds; another org cannot see it', async () => {
    await seedAssetline();
    const orgId = await orgIdOf(DEMO_ORG);
    const it107 = await withOrg({ orgId }, (tx) => readItem(tx, orgId, 'AL-107'));
    expect(it107?.events.map((e) => [e.seq, e.fromStage, e.toStage, e.on, e.actor])).toEqual([
      [1, null, 'brief', '2027-01-05', 'Lena S.'],
      [2, 'brief', 'production', '2027-01-06', 'Rosa M.'],
      [3, 'production', 'review', '2027-01-08', 'Dev P.'],
      [4, 'review', 'production', '2027-01-11', 'Imani K.'],
      [5, 'production', 'review', '2027-01-12', 'Dev P.'],
    ]);
    expect(it107?.rounds.map((r) => [r.round, r.reviewer, r.outcome, r.comments.length])).toEqual([[1, 'Imani K.', 'changes_requested', 2], [2, 'Imani K.', null, 0]]);
    expect(it107?.brief).toMatchObject({ audience: 'Active users', keyMessage: 'One feature, three slides' });

    const other = await db.org.create({ data: { slug: 'other', name: 'Other' } });
    expect(await withOrg({ orgId: other.id }, (tx) => readItem(tx, other.id, 'AL-107'))).toBeNull();
  });

  it('finds the viewer by email in the org only, ignoring case (D-047)', async () => {
    const a = await db.org.create({ data: { slug: 'a', name: 'A' } });
    const b = await db.org.create({ data: { slug: 'b', name: 'B' } });
    await db.person.create({ data: { orgId: a.id, name: 'Ana', email: 'ana@example.test', role: 'ops_lead' } });
    await db.person.create({ data: { orgId: b.id, name: 'Bo', email: 'bo@example.test', role: 'reviewer' } });
    expect(await withOrg({ orgId: a.id }, (tx) => readViewer(tx, a.id, 'ANA@example.test'))).toMatchObject({ name: 'Ana', role: 'ops_lead' });
    expect(await withOrg({ orgId: a.id }, (tx) => readViewer(tx, a.id, 'bo@example.test'))).toBeNull();
    expect((await withOrg({ orgId: b.id }, (tx) => readPeople(tx, b.id))).map((p) => p.name)).toEqual(['Bo']);
  });
});
