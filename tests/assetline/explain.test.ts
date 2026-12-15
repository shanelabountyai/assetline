import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { stageAge, type OpenItem } from '@/assetline/engine';
import { ageLine, countedDays, leadWord, shortDate, statusWord } from '@/app/assetline/explain';

// PHASE-3-PLAN step 3.1 (D-055): the counted dates behind each age (PRD design rule 3, AC9). Expected ages come from the
// Phase 1 golden fixture (PRD §7, derived by hand); the strings are PRD design rules 1 and 3 as written.

const G = JSON.parse(readFileSync('src/assetline/fixtures/golden.json', 'utf8')) as {
  asOfBoard: string;
  B: { id: string; enteredOn: string; asOf: string; age: number }[];
  E: { items: OpenItem[]; itemExpect: Record<string, { age: number }> };
};

describe('countedDays', () => {
  it('counts exactly the golden age for every board-E item (PRD §7 E) and agrees with the engine', () => {
    for (const it of G.E.items) {
      const c = countedDays(it.stageEnteredOn, G.asOfBoard);
      expect(c.days.length, it.id).toBe(G.E.itemExpect[it.id]!.age);
      expect(c.days.length, it.id).toBe(stageAge(it.stageEnteredOn, G.asOfBoard));
    }
  });

  it('counts exactly the golden age for every SLA example (PRD §7 B)', () => {
    for (const b of G.B) expect(countedDays(b.enteredOn, b.asOf).days.length, b.id).toBe(b.age);
  });

  it('lists AL-106 as PRD §7 E works it: {8, 11, 12, 13, 14}', () => {
    expect(countedDays('2027-01-07', '2027-01-14').days).toEqual(['2027-01-08', '2027-01-11', '2027-01-12', '2027-01-13', '2027-01-14']);
  });

  it('starts a weekend or holiday entry on the next business day (A5, B6)', () => {
    expect(countedDays('2027-01-16', '2027-01-19')).toEqual({ start: '2027-01-19', days: [] });
    expect(countedDays('2027-01-16', '2027-01-21')).toEqual({ start: '2027-01-19', days: ['2027-01-20', '2027-01-21'] });
  });

  it('is empty, never negative, when the as-of date is before the entry (R3)', () => {
    expect(countedDays('2027-01-20', '2027-01-15').days).toEqual([]);
  });
});

describe('ageLine', () => {
  it('reads as design rule 3', () => {
    expect(ageLine('2027-01-11', '2027-01-14')).toBe('entered Jan 11 → 3 business days (Jan 12, 13, 14)');
  });

  it('names a later clock start, crosses months, and says singular and none', () => {
    expect(ageLine('2027-01-16', '2027-01-21')).toBe('entered Jan 16, clock starts Jan 19 → 2 business days (Jan 20, 21)');
    expect(ageLine('2027-01-28', '2027-02-02')).toBe('entered Jan 28 → 3 business days (Jan 29, Feb 1, 2)');
    expect(ageLine('2027-01-13', '2027-01-14')).toBe('entered Jan 13 → 1 business day (Jan 14)');
    expect(ageLine('2027-01-14', '2027-01-14')).toBe('entered Jan 14 → 0 business days');
  });
});

describe('words', () => {
  it('states SLA status as a word first (design rule 1)', () => {
    expect(statusWord('on_track', 0)).toBe('On track');
    expect(statusWord('due_today', 0)).toBe('Due today');
    expect(statusWord('breached', 3)).toBe('Breached +3');
  });

  it('names lead-time results in words', () => {
    expect(leadWord('ok')).toBe('Enough time');
    expect(leadWord('needs_rush')).toBe('Needs rush');
    expect(leadWord('not_feasible')).toBe('Not feasible');
  });

  it('formats a short date with the weekday', () => {
    expect(shortDate('2027-01-14', true)).toBe('Thu Jan 14');
    expect(shortDate('2026-12-31')).toBe('Dec 31');
  });
});
