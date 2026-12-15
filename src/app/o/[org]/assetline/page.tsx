import Link from 'next/link';
import { boardView, STAGES } from '@/assetline/engine';
import { requireOrg } from '@/core/authz/guards';
import { withOrg } from '@/core/db/rls';
import { ageLine, words } from '@/app/assetline/explain';
import { readBoardPage, readViewer } from '@/app/assetline/store';
import { today } from '@/app/assetline/writes';
import { asOfFrom, Frame, StatusWord, withAsOf } from './ui';

export const metadata = { title: 'Board · assetline' };

// The board (PHASE-3-PLAN, PRD AC8): open items grouped by stage, each with its age in business days, its SLA status as
// a word and its review rounds. Ages, statuses and totals come from the Phase 1 engine (boardView); the counted dates
// behind each age are on hover and in screen-reader text (design rule 3, D-055).
export default async function Board({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ctx = await requireOrg((await params).org);
  const asOf = asOfFrom(await searchParams, today());
  const [page, viewer] = await withOrg(ctx, (tx) => Promise.all([readBoardPage(tx, ctx.orgId), readViewer(tx, ctx.orgId, ctx.session.email)]), { atomic: false });
  const view = boardView(page.rows.map((r) => r.open), asOf.asOf);
  const clock = new Map(view.items.map((c) => [c.id, c]));
  const base = `/o/${ctx.slug}/assetline`;
  const t = view.totals;

  return (
    <Frame ctx={ctx} viewer={viewer} current="" title="Board" asOf={asOf}>
      <p className="al-totals" data-totals>
        {t.open} open: {t.breached} breached, {t.dueToday} due today, {t.onTrack} on track
      </p>
      {STAGES.map((stage) => {
        const rows = page.rows.filter((r) => r.open.stage === stage);
        const breached = view.stages.find((g) => g.key === stage)?.breached ?? 0; // the engine's stage table (E1)
        return (
          <section key={stage} aria-labelledby={`stage-${stage}`} data-stage={stage}>
            <h2 id={`stage-${stage}`}>
              {words(stage)[0]!.toUpperCase() + words(stage).slice(1)} <span className="al-muted">· {rows.length} {rows.length === 1 ? 'item' : 'items'}{breached ? ` · ${breached} breached` : ''}</span>
            </h2>
            {rows.length === 0 ? (
              <p className="al-note">No items in {words(stage)}.</p>
            ) : (
              <div className="al-scroll">
                <table className="al-rows">
                  <thead>
                    <tr>
                      <th scope="col">Item</th>
                      <th scope="col">Asset type</th>
                      <th scope="col">Priority</th>
                      <th scope="col">Owner</th>
                      <th scope="col" className="al-num">Age (business days)</th>
                      <th scope="col">SLA</th>
                      <th scope="col" className="al-num">Review rounds</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => {
                      const c = clock.get(r.code)!;
                      const line = ageLine(r.open.stageEnteredOn, asOf.asOf);
                      return (
                        <tr key={r.code} data-item={r.code}>
                          <td><Link href={withAsOf(`${base}/items/${r.code}`, asOf)}>{r.code}</Link> {r.title}</td>
                          <td data-label="Asset type">{words(r.open.assetType)}</td>
                          <td data-label="Priority">{r.open.priority}</td>
                          <td data-label="Owner">{r.owner}{r.open.reviewer ? <span className="al-muted"> · reviewer {r.open.reviewer}</span> : null}</td>
                          <td data-label="Age (business days)" className="al-num"><span className="al-age" title={line} data-age={c.age} tabIndex={0}>{c.age}</span><span className="al-sr"> ({line})</span></td>
                          <td data-label="SLA"><StatusWord status={c.status} daysOver={c.daysOver} /> <span className="al-muted">of {c.sla}</span></td>
                          <td data-label="Review rounds" className="al-num">{r.rounds}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        );
      })}
      <section aria-labelledby="closed">
        <h2 id="closed">Closed <span className="al-muted">· {page.closed.length}</span></h2>
        {page.closed.length === 0 ? (
          <p className="al-note">No published or cancelled items yet.</p>
        ) : (
          <ul>
            {page.closed.map((c) => (
              <li key={c.code}><Link href={withAsOf(`${base}/items/${c.code}`, asOf)}>{c.code}</Link> {c.title} · {c.state} <time>{c.on}</time></li>
            ))}
          </ul>
        )}
      </section>
    </Frame>
  );
}
