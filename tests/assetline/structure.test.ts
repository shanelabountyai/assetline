import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { exportTables } from '@/app/export-hooks';

// PHASE-2-PLAN step 2.6 (D-029, D-032, D-037): assetline's tables hold facts only, and every one is inside tenancy.
// Reads prisma/schema/assetline.prisma as text; needs no database.

const schema = readFileSync('prisma/schema/assetline.prisma', 'utf8');
const models = [...schema.matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm)].map(([, name = '', body = '']) => ({
  name,
  fields: body
    .split('\n')
    .map((l) => /^\s+(\w+)\s+\S/.exec(l)?.[1])
    .filter((f): f is string => !!f),
}));
const assetlineMigrations = readdirSync('prisma/migrations').filter((d) => d.includes('assetline'));
const migrationSql = assetlineMigrations.map((d) => readFileSync(`prisma/migrations/${d}/migration.sql`, 'utf8')).join('\n');

// Anything the engines compute on read (PRD §3, §6): age, SLA, due date, status, days over, rounds/revision counts,
// first-pass approval, excess-revisions flag, lead time, cycle time, late-by, completeness, bottleneck.
const DERIVED = /^(age|sla|due|status|daysOver|over|breach|overdue|revision|roundCount|rounds$|firstPass|excess|lead|required|cycle|late|complete|bottleneck|rank)/i;

describe('assetline schema', () => {
  it('has the six tables of PHASE-2-PLAN', () => {
    expect(models.map((m) => m.name).sort()).toEqual(['Brief', 'Item', 'Person', 'ReviewComment', 'ReviewRound', 'StageEvent']);
  });

  it('stores no derived value', () => {
    const bad = models.flatMap((m) => m.fields.filter((f) => DERIVED.test(f)).map((f) => `${m.name}.${f}`));
    expect(bad).toEqual([]);
  });

  it('puts every table in an org (orgId, INV-42), with an RLS policy, an export entry and a harness row', () => {
    const harness = readFileSync('tests/fixtures/app.ts', 'utf8');
    for (const m of models) {
      expect(m.fields, m.name).toContain('orgId');
      expect(migrationSql, m.name).toContain(`ALTER TABLE "${m.name}" FORCE ROW LEVEL SECURITY;`);
      expect(exportTables.map((t) => t.name), m.name).toContain(m.name);
      const delegate = m.name[0]!.toLowerCase() + m.name.slice(1);
      expect(harness, m.name).toContain(`db.${delegate}.create(`);
    }
  });

  it('is one migration with the append-only trigger on StageEvent', () => {
    expect(assetlineMigrations).toHaveLength(1);
    expect(migrationSql).toMatch(/CREATE TRIGGER "StageEvent_append_only"\s+BEFORE UPDATE OR DELETE ON "StageEvent"/);
  });
});
