import Link from 'next/link';
import type { SlaStatus } from '@/assetline/engine';
import type { OrgCtx } from '@/core/authz/guards';
import { isIsoDate, statusWord, words } from '@/app/assetline/explain';
import type { Viewer } from '@/app/assetline/store';

// Shared pieces of the assetline pages (PHASE-3-PLAN design brief). Display only: every age, status and result comes
// from the engines through the store; nothing here computes one.

const GLYPH: Record<string, string> = { on_track: '●', due_today: '◐', breached: '▲', ok: '●', needs_rush: '◐', not_feasible: '▲' };

/** The SLA status as a word first (design rule 1); the glyph and colour only add to it. */
export function StatusWord({ status, daysOver }: { status: SlaStatus; daysOver: number }) {
  return (
    <span className={`al-status al-s-${status}`} data-status={status}>
      <span aria-hidden="true">{GLYPH[status]} </span>
      {statusWord(status, daysOver)}
    </span>
  );
}

/** How far from today's year `?asOf=` may be (D-099): the engines step day by day, so a year like 9998 ties up the server. */
const AS_OF_YEARS = 5;
const nearYear = (d: string, today: string) => Math.abs(Number(d.slice(0, 4)) - Number(today.slice(0, 4))) <= AS_OF_YEARS;

/** The as-of date the page reads at (D-049): `?asOf=` when valid and within AS_OF_YEARS, else today. Writes never use it. */
export function asOfFrom(q: Record<string, string | string[] | undefined>, today: string) {
  const v = q.asOf;
  return isIsoDate(v) && nearYear(v, today) ? { asOf: v, today, chosen: true } : { asOf: today, today, chosen: false };
}
export type AsOf = ReturnType<typeof asOfFrom>;

/** Keeps a chosen as-of date on links between assetline pages. */
export const withAsOf = (href: string, a: AsOf) => (a.chosen ? `${href}?asOf=${a.asOf}` : href);

const TABS = [['', 'Board'], ['bottlenecks', 'Bottlenecks'], ['new', 'New request']] as const;

/** The page frame: assetline tabs, the viewer's product role, the h1 and the as-of line. */
export function Frame({ ctx, viewer, current, title, asOf, children }: {
  ctx: OrgCtx; viewer: Viewer | null; current: '' | 'new' | 'item' | 'bottlenecks'; title: React.ReactNode; asOf?: AsOf; children: React.ReactNode;
}) {
  const base = `/o/${ctx.slug}/assetline`;
  return (
    <main>
      <nav aria-label="assetline" className="al-tabs">
        {TABS.map(([path, label]) => (
          <Link key={path} href={path ? `${base}/${path}` : base} aria-current={path === current ? 'page' : undefined}>{label}</Link>
        ))}
        <span className="al-chip al-role">{viewer ? `${viewer.name} · ${words(viewer.role)}` : 'no assetline role · read only'}</span>
      </nav>
      <h1>{title}</h1>
      {asOf && (
        <div className="al-asof">
          {asOf.chosen ? (
            <p className="al-pinned" data-asof={asOf.asOf}>As of <time>{asOf.asOf}</time> (chosen in the address; today is <time>{asOf.today}</time>)</p>
          ) : (
            <p className="al-note" data-asof={asOf.asOf}>As of <time>{asOf.asOf}</time> (today) · business days, company calendar</p>
          )}
          <form method="get">
            <label htmlFor="asof-input">View as of</label>
            <input id="asof-input" type="date" name="asOf" defaultValue={asOf.asOf} />
            <button type="submit">Show</button>
          </form>
        </div>
      )}
      {children}
      <p className="al-note">Synthetic data only. SLA values and the holiday calendar are illustrative defaults, not benchmarks.</p>
    </main>
  );
}
