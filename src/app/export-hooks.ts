import { moduleExportTables } from '@/app/modules';
import type { ExportTable } from '@/core/tenancy/export';

// Clone-owned (v1.6.0), like org-hooks.ts: which tables a data export holds beyond the template's core ones
// (addendum §5). Add one entry per org-owned table, selecting only columns that are safe to hand over: never a
// sealed column, token hash or recovery code (INV-34 scans the output). Every query runs inside withOrg.
//   { name: 'Booking', rows: (tx, orgId) => tx.booking.findMany({ where: { orgId }, select: { id: true, startsAt: true } }) },
export const exportTables: readonly ExportTable[] = [
  ...moduleExportTables,
  // assetline (Phase 2, D-029). None holds a sealed column, token hash or recovery code.
  { name: 'Person', rows: (tx, orgId) => tx.person.findMany({ where: { orgId }, orderBy: { email: 'asc' } }) },
  { name: 'Item', rows: (tx, orgId) => tx.item.findMany({ where: { orgId }, orderBy: { code: 'asc' } }) },
  { name: 'Brief', rows: (tx, orgId) => tx.brief.findMany({ where: { orgId }, orderBy: { itemId: 'asc' } }) },
  { name: 'ReviewRound', rows: (tx, orgId) => tx.reviewRound.findMany({ where: { orgId }, orderBy: [{ itemId: 'asc' }, { round: 'asc' }] }) },
  { name: 'ReviewComment', rows: (tx, orgId) => tx.reviewComment.findMany({ where: { orgId }, orderBy: [{ itemId: 'asc' }, { round: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }] }) },
  { name: 'StageEvent', rows: (tx, orgId) => tx.stageEvent.findMany({ where: { orgId }, orderBy: [{ itemId: 'asc' }, { seq: 'asc' }] }) },
];

// An org-owned table left out on purpose, with the reason. INV-34 fails on any model with an orgId column that is in
// neither list, so a new table cannot silently drop out of every export.
export const exportSkipped: Readonly<Record<string, string>> = {};
