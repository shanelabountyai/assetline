import { compareDates, DEFAULT_POLICY, effectiveStart, isBusinessDay, nextDay, type LeadTimeResult, type SlaStatus } from '@/assetline/engine';

// The words and the counted dates the pages show (PHASE-3-PLAN step 3.1, D-055). Pure, no I/O, no clock. It holds no
// business-day rule of its own: it walks the Phase 1 engine's effectiveStart / isBusinessDay / nextDay, and a test checks
// its count equals the engine's stageAge for every PRD §7 B and E example.

/** R2 + R4 spelled out: the clock's effective start and every business day d with start < d ≤ asOf, in order. */
export function countedDays(enteredOn: string, asOf: string, holidays: readonly string[] = DEFAULT_POLICY.holidays): { start: string; days: string[] } {
  const start = effectiveStart(enteredOn, holidays);
  const days: string[] = [];
  for (let d = nextDay(start); compareDates(d, asOf) <= 0; d = nextDay(d)) if (isBusinessDay(d, holidays)) days.push(d);
  return { start, days };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** "Jan 14", or "Thu Jan 14" with the weekday. Display only. */
export function shortDate(iso: string, weekday = false): string {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  const md = `${MONTHS[m - 1]} ${d}`;
  return weekday ? `${WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]} ${md}` : md;
}

/** "Jan 12, 13, 14" — the month is named once per run of days in the same month. */
export function dayList(days: readonly string[]): string {
  let month = '';
  return days
    .map((iso) => {
      const m = iso.slice(0, 7);
      const s = m === month ? String(Number(iso.slice(8))) : shortDate(iso);
      month = m;
      return s;
    })
    .join(', ');
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** PRD design rule 3: "entered Jan 11 → 3 business days (Jan 12, 13, 14)". */
export function ageLine(enteredOn: string, asOf: string, holidays: readonly string[] = DEFAULT_POLICY.holidays): string {
  const { start, days } = countedDays(enteredOn, asOf, holidays);
  const entered = `entered ${shortDate(enteredOn)}${start !== enteredOn ? `, clock starts ${shortDate(start)}` : ''}`;
  return `${entered} → ${plural(days.length, 'business day')}${days.length ? ` (${dayList(days)})` : ''}`;
}

/** PRD design rule 1: the status is a word first. */
export function statusWord(status: SlaStatus, daysOver: number): string {
  return status === 'on_track' ? 'On track' : status === 'due_today' ? 'Due today' : `Breached +${daysOver}`;
}

const LEAD: Record<LeadTimeResult, string> = { ok: 'Enough time', needs_rush: 'Needs rush', not_feasible: 'Not feasible' };
export const leadWord = (r: LeadTimeResult) => LEAD[r];

/** `display_banner_set` → "display banner set". */
export const words = (s: string | null | undefined) => (s ? s.replaceAll('_', ' ') : '—');

/** A real YYYY-MM-DD date (the engines throw on anything else). */
export function isIsoDate(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  try {
    compareDates(s, s);
    return true;
  } catch {
    return false;
  }
}
