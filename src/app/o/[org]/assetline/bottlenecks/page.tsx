import Link from 'next/link';
import { boardView, DEFAULT_POLICY, revisionChurn, type GroupRow } from '@/assetline/engine';
import { requireOrg } from '@/core/authz/guards';
import { withOrg } from '@/core/db/rls';
import { words } from '@/app/assetline/explain';
import { readBoard, readChurn, readViewer } from '@/app/assetline/store';
import { today } from '@/app/assetline/writes';
import { asOfFrom, Frame, withAsOf } from '../ui';

export const metadata = { title: 'Bottlenecks · assetline' };

const days = (n: number) => `${n} business ${n === 1 ? 'day' : 'days'}`;

// The bottleneck view (PHASE-4-PLAN, D-083, D-084; PRD AC8, R8, R11): where work is stuck, by stage and by reviewer, and
// which open items keep coming back from review. The tables and their order are the Phase 1 engine's boardView (R11);
// the churn list is the engine's revisionChurn (R8). This page ranks and counts nothing itself.
export default async function Bottlenecks({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ctx = await requireOrg((await params).org);
  const asOf = asOfFrom(await searchParams, today());
  const [open, churnFacts, viewer] = await withOrg(ctx, (tx) => Promise.all([readBoard(tx, ctx.orgId), readChurn(tx, ctx.orgId), readViewer(tx, ctx.orgId, ctx.session.email)]), { atomic: false });
  const view = boardView(open, asOf.asOf);
  const churn = revisionChurn(churnFacts.map((f) => ({ id: f.code, outcomes: f.outcomes })));
  const facts = new Map(churnFacts.map((f) => [f.code, f]));
  const base = `/o/${ctx.slug}/assetline`;
  const top = view.topStage ? view.stages[0]! : null;

  return (
    <Frame ctx={ctx} viewer={viewer} current="bottlenecks" title="Bottlenecks" asOf={asOf}>
      <p className="al-totals" data-top-stage={view.topStage ?? 'none'}>
        {top ? <>Top bottleneck: {words(top.key)}, {days(top.daysOver)} over SLA.</> : <>No bottleneck: no stage has an item over its SLA.</>}
      </p>

      <section aria-labelledby="by-stage">
        <h2 id="by-stage">By stage</h2>
        <GroupTable rows={view.stages} name="Stage" label={words} kind="stage" />
        <p className="al-note">Ranked by days over SLA, then breached items, then total age, then stage order. Open items only.</p>
      </section>

      <section aria-labelledby="by-reviewer">
        <h2 id="by-reviewer">By reviewer</h2>
        {view.reviewers.length === 0 ? (
          <p className="al-note">No item is waiting in review.</p>
        ) : (
          <>
            <p data-top-reviewer={view.topReviewer ?? 'none'}>
              {view.topReviewer ? <>Top reviewer bottleneck: {view.topReviewer}, {days(view.reviewers[0]!.daysOver)} over SLA.</> : <>No reviewer has an item over its SLA.</>}
            </p>
            <GroupTable rows={view.reviewers} name="Reviewer" label={(k) => k} kind="reviewer" />
          </>
        )}
        <p className="al-note">Counts only open items in review, by the reviewer of the open round. Ranked by days over SLA, then breached items, then total age, then name.</p>
      </section>

      <section aria-labelledby="churn">
        <h2 id="churn">Revision churn</h2>
        {churn.length === 0 ? (
          <p className="al-note">No open item has been sent back from review.</p>
        ) : (
          <div className="al-scroll">
            <table className="al-rows">
              <thead>
                <tr>
                  <th scope="col">Item</th>
                  <th scope="col">Stage</th>
                  <th scope="col" className="al-num">Revision rounds</th>
                  <th scope="col" className="al-num">Decided rounds</th>
                  <th scope="col">Flag</th>
                </tr>
              </thead>
              <tbody>
                {churn.map((r) => {
                  const f = facts.get(r.id)!;
                  return (
                    <tr key={r.id} data-churn={r.id}>
                      <td><Link href={withAsOf(`${base}/items/${r.id}`, asOf)}>{r.id}</Link> {f.title}</td>
                      <td data-label="Stage">{words(f.stage)}</td>
                      <td data-label="Revision rounds" className="al-num" data-revisions={r.revisionRounds}>{r.revisionRounds}</td>
                      <td data-label="Decided rounds" className="al-num">{r.reviewRounds}</td>
                      <td data-label="Flag">{r.excessRevisions ? <span className="al-status al-s-breached" data-excess><span aria-hidden="true">▲ </span>Excess revisions</span> : <span className="al-muted">—</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="al-note">Open items with at least one round that ended in changes requested, most first, then by code. More than {DEFAULT_POLICY.revisionLimit} revision rounds is flagged (revision limit, illustrative).</p>
      </section>
    </Frame>
  );
}

function GroupTable({ rows, name, label, kind }: { rows: GroupRow[]; name: string; label: (k: string) => string; kind: 'stage' | 'reviewer' }) {
  return (
    <div className="al-scroll">
      <table className="al-rows">
        <thead>
          <tr>
            <th scope="col" className="al-num">Rank</th>
            <th scope="col">{name}</th>
            <th scope="col" className="al-num">Items</th>
            <th scope="col" className="al-num">Breached</th>
            <th scope="col" className="al-num">Due today</th>
            <th scope="col" className="al-num">Days over SLA</th>
            <th scope="col" className="al-num">Total age (business days)</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.key} data-group={kind} data-key={r.key}>
              <td data-label="Rank" className="al-num" data-rank={i + 1}>{i + 1}</td>
              <td data-label={name}>{label(r.key)}</td>
              <td data-label="Items" className="al-num" data-items={r.items}>{r.items}</td>
              <td data-label="Breached" className="al-num" data-breached={r.breached}>{r.breached}</td>
              <td data-label="Due today" className="al-num" data-due-today={r.dueToday}>{r.dueToday}</td>
              <td data-label="Days over SLA" className="al-num" data-days-over={r.daysOver}>{r.daysOver}</td>
              <td data-label="Total age (business days)" className="al-num" data-total-age={r.totalAge}>{r.totalAge}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
