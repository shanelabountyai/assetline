import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

// Review fix (D-067): CI's `prisma migrate diff` step (migrated DB -> prisma/schema) now fails when the printed SQL
// names an assetline table, so the hand-written migration (D-034) cannot drift from the schema while CI stays green.
const gate = (sql: string) => spawnSync('node', ['scripts/assetline/migrate-diff-gate.mjs'], { input: sql, encoding: 'utf8' });

describe('assetline migrate-diff gate', () => {
  it('passes an empty diff and the expected billing DROPs (D-019)', () => {
    expect(gate('').status).toBe(0);
    expect(gate('-- DropTable\nDROP TABLE "BillingAccount";\n\n-- DropTable\nDROP TABLE "StripeEvent";\n').status).toBe(0);
  });

  it.each(['Person', 'Item', 'Brief', 'ReviewRound', 'ReviewComment', 'StageEvent'])('fails on a change to "%s"', (t) => {
    const r = gate(`-- AlterTable\nALTER TABLE "${t}" ADD COLUMN "x" TEXT;\n`);
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(new RegExp(t));
  });

  it('does not match a table that merely starts with an assetline name', () => {
    expect(gate('ALTER TABLE "ItemizedThing" ADD COLUMN "x" TEXT;').status).toBe(0);
  });
});
