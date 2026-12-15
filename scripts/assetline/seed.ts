import { pathToFileURL } from 'node:url';
import { assertLocalDatabase } from './local-only';
import { db } from '@/core/db'; // importing it is what refuses a cloud database (INV-18, INV-27), as seed-demo.ts does
import { withOrg } from '@/core/db/rls';
import { toDbDate } from '@/app/assetline/store';
import { seedDemo } from '../seed-demo';
import { DEMO_AS_OF, DEMO_ORG, ITEMS, PEOPLE } from './demo-data';

// The assetline demo seed (PHASE-2-PLAN step 2.5, D-035). Runs the template's demo seed first (idempotent; the only
// script that sets `isDemo`), then writes the PRD §7 E board into the template's demo org. Idempotent: every row is
// created only when its unique key is absent, and existing rows are left as they are (StageEvent is append-only, so a
// re-run must never rewrite history). Everything is synthetic (CLAUDE.md honesty rules; demo-data.ts says which facts
// are the PRD's and which are illustrative).

export { DEMO_AS_OF, DEMO_ORG };

export async function seedAssetline(): Promise<string[]> {
  assertLocalDatabase(); // D-065: before any write, including the template demo seed
  const printed = await seedDemo();
  const org = await db.org.findUniqueOrThrow({ where: { slug: DEMO_ORG }, select: { id: true, name: true } });
  const orgId = org.id;

  const line = await withOrg({ orgId }, async (tx) => {
    const person = new Map<string, string>(); // demo key → row id
    for (const p of PEOPLE) {
      const email = p.email.toLowerCase();
      const row = await tx.person.upsert({
        where: { orgId_email: { orgId, email } },
        create: { orgId, email, name: p.name, role: p.role },
        update: {},
      });
      person.set(p.key, row.id);
    }
    const who = (key: string) => {
      const id = person.get(key);
      if (!id) throw new Error(`demo-data: unknown person ${key}`);
      return id;
    };

    for (const it of ITEMS) {
      const current = it.events.at(-1)!;
      const item = await tx.item.upsert({
        where: { orgId_code: { orgId, code: it.code } },
        create: {
          orgId,
          code: it.code,
          title: it.title,
          assetType: it.assetType,
          channel: it.channel,
          priority: it.priority,
          requesterId: who(it.requester),
          producerId: it.producer ? who(it.producer) : null,
          stage: current.to,
          stageEnteredOn: toDbDate(current.on),
          submittedOn: toDbDate(it.submittedOn),
          neededBy: toDbDate(it.neededBy),
        },
        update: {},
      });

      await tx.brief.upsert({ where: { itemId: item.id }, create: { orgId, itemId: item.id, ...it.brief }, update: {} });

      for (const r of it.rounds ?? []) {
        await tx.reviewRound.upsert({
          where: { itemId_round: { itemId: item.id, round: r.round } },
          create: {
            orgId,
            itemId: item.id,
            round: r.round,
            reviewerId: who(r.reviewer),
            enteredOn: toDbDate(r.enteredOn),
            outcome: r.outcome ?? null,
            decidedOn: r.decidedOn ? toDbDate(r.decidedOn) : null,
          },
          update: {},
        });
      }

      for (const c of it.comments ?? []) {
        const data = { orgId, itemId: item.id, round: c.round, reviewerId: who(c.reviewer), tag: c.tag, body: c.body };
        if (!(await tx.reviewComment.findFirst({ where: data, select: { id: true } }))) await tx.reviewComment.create({ data });
      }

      // Append-only history: add only the seqs that are not there yet.
      const have = new Set((await tx.stageEvent.findMany({ where: { itemId: item.id }, select: { seq: true } })).map((e) => e.seq));
      for (const [i, e] of it.events.entries()) {
        const seq = i + 1;
        if (have.has(seq)) continue;
        await tx.stageEvent.create({
          data: {
            orgId,
            itemId: item.id,
            seq,
            fromStage: i === 0 ? null : it.events[i - 1]!.to,
            toStage: e.to,
            on: toDbDate(e.on),
            priority: it.priority,
            actorId: who(e.by),
          },
        });
      }
    }
    return `assetline demo in ${org.name} (/o/${DEMO_ORG}): ${PEOPLE.length} people, ${ITEMS.length} items (PRD §7 board E as of ${DEMO_AS_OF})`;
  });
  return [...printed, line];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  assertLocalDatabase(); // D-065: also before the first query of this process
  const lines = await seedAssetline();
  console.log(`Seeded. Sign in at /demo (DEMO_MODE=1):\n  ${lines.join('\n  ')}`);
  await db.$disconnect();
}
