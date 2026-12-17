import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { boardView, type OpenItem } from '@/assetline/engine';
import { civil, loadBoard } from '@/app/assetline/store';
import { dbSystem as db } from '@/core/db/system'; // fixtures run as the owner role (RLS enforce leg)
import { DEMO_AS_OF, DEMO_ORG, seedAssetline } from '../../scripts/assetline/seed';
import { ITEMS, PEOPLE } from '../../scripts/assetline/demo-data';
import { resetAuthTables } from '../helpers/auth';

// PHASE-2-PLAN step 2.6, exit criterion 3 (D-035, D-037). Expected board values come only from the Phase 1 golden
// fixture (PRD §7 E, derived by hand); the row counts are the seed's own inputs (demo-data.ts).

type GroupRow = { key: string; items: number; breached: number; dueToday: number; daysOver: number; totalAge: number };
const G = JSON.parse(readFileSync('src/assetline/fixtures/golden.json', 'utf8')) as {
  asOfBoard: string;
  E: {
    items: OpenItem[];
    itemExpect: Record<string, { age: number; status: string; daysOver: number }>;
    E1_stages: Record<string, Omit<GroupRow, 'key'>>;
    E2_order: string[];
    E2_top: string;
    E3_reviewers: GroupRow[];
    E4_totals: { open: number; breached: number; dueToday: number; onTrack: number };
  };
};

beforeEach(resetAuthTables);

const orgIdOf = async () => (await db.org.findUniqueOrThrow({ where: { slug: DEMO_ORG }, select: { id: true } })).id;
const counts = async (orgId: string) => ({
  people: await db.person.count({ where: { orgId } }),
  items: await db.item.count({ where: { orgId } }),
  briefs: await db.brief.count({ where: { orgId } }),
  reviewRounds: await db.reviewRound.count({ where: { orgId } }),
  reviewComments: await db.reviewComment.count({ where: { orgId } }),
  stageEvents: await db.stageEvent.count({ where: { orgId } }),
  demoUsers: await db.user.count({ where: { isDemo: true } }),
});
// The seed's inputs, counted from demo-data.ts rather than typed in.
const inputs = {
  people: PEOPLE.length,
  items: ITEMS.length,
  briefs: ITEMS.length,
  reviewRounds: ITEMS.reduce((n, i) => n + (i.rounds?.length ?? 0), 0),
  reviewComments: ITEMS.reduce((n, i) => n + (i.comments?.length ?? 0), 0),
  stageEvents: ITEMS.reduce((n, i) => n + i.events.length, 0),
};

describe('seed:assetline', () => {
  it('writes the demo board once and adds nothing when run again', async () => {
    await seedAssetline();
    const orgId = await orgIdOf();
    const first = await counts(orgId);
    expect({ ...first, demoUsers: undefined }).toEqual({ ...inputs, demoUsers: undefined });
    expect(first.demoUsers).toBeGreaterThan(0);
    await seedAssetline();
    expect(await counts(orgId)).toEqual(first);
  });

  it('reads back, through the store, as PRD §7 board E on its as-of date (golden.json E)', async () => {
    await seedAssetline();
    expect(DEMO_AS_OF).toBe(G.asOfBoard);
    const items = await loadBoard(await orgIdOf());

    // The facts board E fixes: code, stage, priority, stage-entry date, reviewer, and the production asset types.
    expect(items.map(({ id, stage, priority, stageEnteredOn, reviewer }) => ({ id, stage, priority, stageEnteredOn, ...(reviewer ? { reviewer } : {}) }))).toEqual(
      G.E.items.map(({ id, stage, priority, stageEnteredOn, reviewer }) => ({ id, stage, priority, stageEnteredOn, ...(reviewer ? { reviewer } : {}) })),
    );
    for (const g of G.E.items.filter((i) => i.assetType)) expect(items.find((i) => i.id === g.id)?.assetType, g.id).toBe(g.assetType);

    const board = boardView(items, G.asOfBoard);
    for (const c of board.items) expect({ age: c.age, status: c.status, daysOver: c.daysOver }, c.id).toEqual(G.E.itemExpect[c.id]);
    for (const { key, ...rest } of board.stages) expect(rest, key).toEqual(G.E.E1_stages[key]);
    expect(board.stages.map((r) => r.key)).toEqual(G.E.E2_order);
    expect(board.topStage).toBe(G.E.E2_top);
    expect(board.reviewers).toEqual(G.E.E3_reviewers);
    expect(board.totals).toEqual(G.E.E4_totals);
  });

  it("keeps each item's stage and entry date equal to its latest stage event, with an unbroken history", async () => {
    await seedAssetline();
    const rows = await db.item.findMany({
      where: { orgId: await orgIdOf() },
      orderBy: { code: 'asc' },
      select: { code: true, stage: true, stageEnteredOn: true, stageEvents: { orderBy: { seq: 'asc' }, select: { seq: true, fromStage: true, toStage: true, on: true } } },
    });
    expect(rows).toHaveLength(ITEMS.length);
    for (const r of rows) {
      const ev = r.stageEvents;
      expect(ev.map((e) => e.seq), r.code).toEqual(ev.map((_, i) => i + 1));
      expect(ev[0]!.fromStage, r.code).toBeNull();
      for (let i = 1; i < ev.length; i++) {
        expect(ev[i]!.fromStage, r.code).toBe(ev[i - 1]!.toStage);
        expect(civil(ev[i]!.on) >= civil(ev[i - 1]!.on), r.code).toBe(true);
      }
      expect([ev.at(-1)!.toStage, civil(ev.at(-1)!.on)], r.code).toEqual([r.stage, civil(r.stageEnteredOn)]);
    }
  });

  it('refuses to update or delete a stage event (append-only)', async () => {
    await seedAssetline();
    const e = await db.stageEvent.findFirstOrThrow({ where: { orgId: await orgIdOf() } });
    await expect(db.stageEvent.update({ where: { id: e.id }, data: { toStage: 'cancelled' } })).rejects.toThrow(/append-only/);
    await expect(db.stageEvent.delete({ where: { id: e.id } })).rejects.toThrow(/append-only/);
  });

  it('refuses TRUNCATE of stage events when the guard is strict (D-043)', async () => {
    await seedAssetline();
    await expect(
      db.$transaction(async (tx) => {
        await tx.$executeRawUnsafe(`SET LOCAL app.truncate_guard = 'strict'`);
        await tx.$executeRawUnsafe('TRUNCATE "StageEvent"');
      }),
    ).rejects.toThrow(/TRUNCATE refused/);
    expect(await db.stageEvent.count()).toBe(inputs.stageEvents);
  });

  it("takes an open item's SLA priority from its latest stage event, not Item.priority (R14, D-032)", async () => {
    await seedAssetline();
    const orgId = await orgIdOf();
    const before = (await loadBoard(orgId)).find((i) => i.id === 'AL-101')!;
    const flipped = before.priority === 'standard' ? 'rush' : 'standard';
    await db.item.update({ where: { orgId_code: { orgId, code: 'AL-101' } }, data: { priority: flipped } }); // a change after entry
    expect((await loadBoard(orgId)).find((i) => i.id === 'AL-101')!.priority).toBe(before.priority);
  });

  it('keeps seed dates on or before the as-of date and review rounds in step with the review events', () => {
    for (const it of ITEMS) {
      const dates = [it.submittedOn, ...it.events.map((e) => e.on), ...(it.rounds ?? []).flatMap((r) => [r.enteredOn, ...(r.decidedOn ? [r.decidedOn] : [])])];
      for (const d of dates) expect(d <= DEMO_AS_OF, `${it.code} ${d}`).toBe(true);
      const reviews = it.events.map((e, i) => ({ e, next: it.events[i + 1] })).filter(({ e }) => e.to === 'review');
      expect((it.rounds ?? []).map((r) => r.round), it.code).toEqual(reviews.map((_, i) => i + 1));
      reviews.forEach(({ e, next }, i) => {
        const r = it.rounds![i]!;
        expect(r.enteredOn, it.code).toBe(e.on);
        if (!next) return expect(r.outcome, it.code).toBeUndefined();
        expect([r.outcome, r.decidedOn], it.code).toEqual([next.to === 'publish' ? 'approved' : 'changes_requested', next.on]);
      });
    }
  });

  it('refuses a cloud database, as the template seed does', () => {
    const rest = Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== 'VERCEL_ENV' && k !== 'ALLOW_CLOUD_DB')) as NodeJS.ProcessEnv;
    const r = spawnSync('npx', ['tsx', 'scripts/assetline/seed.ts'], {
      encoding: 'utf8',
      env: { ...rest, DATABASE_URL: 'postgresql://u:p@ep-x.neon.tech/db', DIRECT_URL: 'postgresql://u:p@ep-x.neon.tech/db' },
    });
    expect(r.status).not.toBe(0);
    expect(r.stderr).toMatch(/Refusing a cloud database/);
  });

  // Review fixes (D-065, D-068, D-069).
  it('refuses a non-local database that is not one of the three named cloud hosts, and writes nothing (D-065)', async () => {
    await seedAssetline();
    const orgId = await orgIdOf();
    const before = await counts(orgId);
    const rest = Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== 'VERCEL_ENV' && k !== 'ALLOW_CLOUD_DB')) as NodeJS.ProcessEnv;
    const r = spawnSync('npx', ['tsx', 'scripts/assetline/seed.ts'], {
      encoding: 'utf8',
      env: { ...rest, DATABASE_URL: 'postgresql://u:p@db.internal:5432/db', DIRECT_URL: 'postgresql://u:p@db.internal:5432/db', VERCEL_ENV: 'preview' },
    });
    expect(r.status).not.toBe(0);
    expect(r.stderr).toMatch(/Refusing a non-local database/);
    expect(await counts(orgId)).toEqual(before);
  });

  it('the store refuses an item whose stage disagrees with its latest stage event, instead of guessing R14 (D-068)', async () => {
    await seedAssetline();
    const orgId = await orgIdOf();
    const it0 = ITEMS.find((i) => i.events.at(-1)!.to === 'brief')!;
    await db.item.update({ where: { orgId_code: { orgId, code: it0.code } }, data: { stage: 'production', priority: it0.priority === 'rush' ? 'standard' : 'rush' } });
    await expect(loadBoard(orgId)).rejects.toThrow(new RegExp(`${it0.code}: stage production does not match its latest stage event \\(brief\\)`));
  });

  it('deleting the org removes every assetline row; StageEvent stays append-only while its org exists (D-069)', async () => {
    await seedAssetline();
    const orgId = await orgIdOf();
    await expect(db.stageEvent.deleteMany({ where: { orgId } })).rejects.toThrow();
    await db.org.delete({ where: { id: orgId } });
    expect(await counts(orgId)).toMatchObject({ people: 0, items: 0, briefs: 0, reviewRounds: 0, reviewComments: 0, stageEvents: 0 });
  });
});
