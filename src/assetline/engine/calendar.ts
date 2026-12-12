// Business-day arithmetic (PRD R1–R3, R5). Dates are date-only ISO strings.
import { DEFAULT_POLICY } from './policy.ts';

const DAY_MS = 86_400_000;

function toMs(iso: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) throw new Error(`invalid ISO date: ${iso}`);
  const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (toIso(ms) !== iso) throw new Error(`invalid ISO date: ${iso}`);
  return ms;
}

function toIso(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function nextDay(iso: string): string {
  return toIso(toMs(iso) + DAY_MS);
}

export function compareDates(a: string, b: string): number {
  return toMs(a) - toMs(b);
}

/** R1: Monday–Friday and not on the holiday calendar. */
export function isBusinessDay(iso: string, holidays: readonly string[] = DEFAULT_POLICY.holidays): boolean {
  const dow = new Date(toMs(iso)).getUTCDay();
  return dow !== 0 && dow !== 6 && !holidays.includes(iso);
}

/** R2: the date itself if a business day, otherwise the next business day. */
export function effectiveStart(iso: string, holidays: readonly string[] = DEFAULT_POLICY.holidays): string {
  let d = iso;
  while (!isBusinessDay(d, holidays)) d = nextDay(d);
  return d;
}

/** R3: count of business days d with a < d ≤ b; 0 when b ≤ a. */
export function businessDaysBetween(
  a: string,
  b: string,
  holidays: readonly string[] = DEFAULT_POLICY.holidays,
): number {
  if (compareDates(b, a) <= 0) return 0;
  let count = 0;
  for (let d = nextDay(a); compareDates(d, b) <= 0; d = nextDay(d)) {
    if (isBusinessDay(d, holidays)) count++;
  }
  return count;
}

/** R5: from the effective start, step forward n business days. */
export function addBusinessDays(
  iso: string,
  n: number,
  holidays: readonly string[] = DEFAULT_POLICY.holidays,
): string {
  if (!Number.isInteger(n) || n < 0) throw new Error('n must be a non-negative integer');
  let d = effectiveStart(iso, holidays);
  let left = n;
  while (left > 0) {
    d = nextDay(d);
    if (isBusinessDay(d, holidays)) left--;
  }
  return d;
}
