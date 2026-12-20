import { notFound } from 'next/navigation';
import {
  briefCompleteness, canTransition, cycleTime, lateBy, leadTimeCheck, STAGES, stageAge, stageClock, summarizeRounds,
  type ReviewOutcome, type Stage, type State,
} from '@/assetline/engine';
import { requireOrg } from '@/core/authz/guards';
import { withOrg } from '@/core/db/rls';
import { ActionForm } from '@/core/ui/action-form';
import { ageLine, countedDays, dayList, leadWord, shortDate, words } from '@/app/assetline/explain';
import { briefGapFor, commentSummaryFor, SOURCE_LABEL } from '@/app/assetline/assist';
import { readItem, readPeople, readViewer, type ItemDetail, type Viewer } from '@/app/assetline/store';
import { today } from '@/app/assetline/writes';
import { moveItem, updateBrief } from '../../actions';
import { asOfFrom, Frame, StatusWord } from '../../ui';

export const metadata = { title: 'Item · assetline' };

const isStage = (s: string): s is Stage => (STAGES as readonly string[]).includes(s);
const yesNo = (b: boolean) => (b ? 'yes' : 'no');

// Item detail (PRD AC8, AC9): the current clock with every counted date, the brief, the lead time at intake, the review
// rounds, and the stage history with the business days each stage took and the dates counted (design rule 3, D-055).
// Every number is an engine's; the moves offered are the ones the engine allows the viewer, and the server asks again.
export default async function ItemPage({ params, searchParams }: { params: Promise<{ org: string; code: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ctx = await requireOrg((await params).org);
  const raw = (await params).code;
  let code: string;
  try {
    code = decodeURIComponent(raw);
  } catch {
    notFound(); // a malformed escape is just a code that does not exist
  }
  const asOf = asOfFrom(await searchParams, today());
  const [item, viewer, people] = await withOrg(ctx, (tx) => Promise.all([readItem(tx, ctx.orgId, code), readViewer(tx, ctx.orgId, ctx.session.email), readPeople(tx, ctx.orgId)]), { atomic: false });
  if (!item) notFound();

  const open = isStage(item.state);
  const clock = open ? stageClock({ stage: item.state as Stage, priority: item.stagePriority, assetType: item.assetType, enteredOn: item.stageEnteredOn, asOf: asOf.asOf }) : null;
  const counted = open ? countedDays(item.stageEnteredOn, asOf.asOf) : null;
  const brief = { title: item.title, assetType: item.assetType, channel: item.channel, neededBy: item.neededBy, requester: item.requester.name, ...item.brief };
  const complete = briefCompleteness(brief);
  const lead = leadTimeCheck(item.assetType, item.submittedOn, item.neededBy);
  const decided = item.rounds.filter((r) => r.outcome).map((r) => r.outcome as ReviewOutcome);
  const rounds = summarizeRounds(decided);
  // The assist (PHASE-4-PLAN, D-085 to D-089): a summary of every round's comments and, while the brief is incomplete, what
  // to ask the requester. The fake model's fixture text only when AI_ENABLED=1; otherwise the template. Neither sets anything.
  const summary = commentSummaryFor(ctx.slug, item.code, item.rounds.flatMap((r) => r.comments));
  const gap = complete.complete ? null : briefGapFor(ctx.slug, item.code, complete.missing);

  return (
    <Frame ctx={ctx} viewer={viewer} current="item" title={<>{item.code} · {item.title}</>} asOf={asOf}>
      <p className="al-head">
        <span className="al-chip" data-state={item.state}>{open ? `in ${words(item.state)}` : words(item.state)}</span>
        {clock && <StatusWord status={clock.status} daysOver={clock.daysOver} />}
        <span className="al-muted">{words(item.assetType)} · {item.channel} · {item.stagePriority}</span>
      </p>
      <div className="al-columns">
        <div>
          {clock && counted && (
            <section className="al-panel" aria-labelledby="clock">
              <h2 id="clock">Current clock</h2>
              <dl className="al-facts">
                <dt>Entered {words(item.state)}</dt><dd><time dateTime={item.stageEnteredOn}>{shortDate(item.stageEnteredOn, true)}</time> ({item.stageEnteredOn})</dd>
                <dt>Clock starts</dt><dd><time dateTime={counted.start}>{shortDate(counted.start, true)}</time>{counted.start !== item.stageEnteredOn ? ' (next business day)' : ''}</dd>
                <dt>SLA</dt><dd>{clock.sla} business days ({item.stagePriority}{item.state === 'production' ? `, ${words(item.assetType)}` : ''})</dd>
                <dt>Due</dt><dd><time dateTime={clock.dueDate}>{shortDate(clock.dueDate, true)}</time></dd>
                <dt>Age</dt><dd data-age={clock.age}>{clock.age} business days as of <time>{asOf.asOf}</time></dd>
                <dt>Status</dt><dd><StatusWord status={clock.status} daysOver={clock.daysOver} /></dd>
              </dl>
              <p data-ageline>{ageLine(item.stageEnteredOn, asOf.asOf)}</p>
              {counted.days.length > 0 && (
                <ul className="al-days" aria-label="Business days counted">
                  {counted.days.map((d) => <li key={d}><time dateTime={d}>{shortDate(d, true)}</time></li>)}
                </ul>
              )}
            </section>
          )}
          {!open && (
            <section className="al-panel" aria-labelledby="closed">
              <h2 id="closed">Closed</h2>
              <dl className="al-facts">
                <dt>{item.state === 'published' ? 'Published' : 'Cancelled'}</dt><dd><time>{item.stageEnteredOn}</time></dd>
                {item.publishedOn && (
                  <>
                    <dt>Cycle time</dt><dd>{cycleTime(item.submittedOn, item.publishedOn)} business days ({dayList(countedDays(item.submittedOn, item.publishedOn).days) || 'none'})</dd>
                    <dt>Late by</dt><dd>{lateBy(item.neededBy, item.publishedOn)} business days (needed by <time>{item.neededBy}</time>)</dd>
                  </>
                )}
              </dl>
            </section>
          )}

          <section aria-labelledby="history">
            <h2 id="history">Stage history</h2>
            <div className="al-scroll">
              <table className="al-rows">
                <caption>Append-only: entries are never edited or deleted. Days are business days in that stage.</caption>
                <thead><tr><th scope="col">#</th><th scope="col">Move</th><th scope="col">On</th><th scope="col">By</th><th scope="col">Priority</th><th scope="col">Days in stage</th></tr></thead>
                <tbody>
                  {item.events.map((e, i) => {
                    const next = item.events[i + 1];
                    const end = next ? next.on : isStage(e.toStage) ? asOf.asOf : null;
                    return (
                      <tr key={e.seq} data-seq={e.seq}>
                        <td>Entry {e.seq}</td>
                        <td data-label="Move">{e.fromStage ? `${words(e.fromStage)} → ${words(e.toStage)}` : `submitted → ${words(e.toStage)}`}</td>
                        <td data-label="On"><time>{e.on}</time></td>
                        <td data-label="By">{e.actor}</td>
                        <td data-label="Priority">{e.priority}</td>
                        <td data-label="Days in stage">{end ? <>{stageAge(e.on, end)} <span className="al-muted">({ageLine(e.on, end)}{next ? '' : ', so far'})</span></> : '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section aria-labelledby="rounds">
            <h2 id="rounds">Review rounds</h2>
            <p data-rounds>{rounds.reviewRounds} decided · {rounds.revisionRounds} revision {rounds.revisionRounds === 1 ? 'round' : 'rounds'} · first-pass approval {decided.length ? yesNo(rounds.firstPassApproval) : '—'}{rounds.excessRevisions ? ' · excess revisions' : ''}</p>
            {item.rounds.length > 0 && (
              <div className="al-assist" data-summary={summary.source}>
                <p><span className="al-chip" data-source-label>{summary.source === 'model' ? SOURCE_LABEL.model : SOURCE_LABEL.summary}</span> <span data-summary-text>{summary.text}</span></p>
              </div>
            )}
            {item.rounds.length === 0 ? <p className="al-note">No review rounds yet.</p> : (
              <div className="al-scroll">
                <table className="al-rows">
                  <thead><tr><th scope="col">Round</th><th scope="col">Reviewer</th><th scope="col">Entered</th><th scope="col">Outcome</th><th scope="col">Comments</th></tr></thead>
                  <tbody>
                    {item.rounds.map((r) => (
                      <tr key={r.round}>
                        <td>Round {r.round}</td>
                        <td data-label="Reviewer">{r.reviewer}</td>
                        <td data-label="Entered"><time>{r.enteredOn}</time></td>
                        <td data-label="Outcome">{r.outcome ? <>{words(r.outcome)} <time>{r.decidedOn}</time></> : 'open'}</td>
                        <td data-label="Comments">{r.comments.length === 0 ? 'none' : <ul>{r.comments.map((c, i) => <li key={i}><span className="al-chip">{c.tag}</span> {c.reviewer}: {c.body}</li>)}</ul>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        <div>
          <Moves ctx={ctx.slug} item={item} viewer={viewer} people={people} today={asOf.today} />
          <section className="al-panel" aria-labelledby="brief">
            <h2 id="brief">Brief</h2>
            <p data-completeness={complete.complete ? 'complete' : 'incomplete'}>
              <span className={`al-status al-s-${complete.complete ? 'complete' : 'incomplete'}`}>{complete.complete ? 'Complete' : 'Incomplete'}</span>, {complete.filled} of {complete.required} fields{complete.missing.length ? ` · missing ${complete.missing.map(words).join(', ')}` : ''}
            </p>
            {gap && (
              <div className="al-assist" data-suggestion={gap.source}>
                <h3>Suggestion</h3>
                <p><span className="al-chip" data-source-label>{gap.source === 'model' ? SOURCE_LABEL.model : SOURCE_LABEL.suggestion}</span> <span data-suggestion-text>{gap.text}</span></p>
                <p className="al-note">A suggestion only: it changes nothing. A person fills in the brief.</p>
              </div>
            )}
            <dl className="al-facts">
              <dt>Requester</dt><dd>{item.requester.name}</dd>
              <dt>Producer</dt><dd>{item.producer?.name ?? '—'}</dd>
              <dt>Audience</dt><dd>{item.brief.audience ?? '—'}</dd>
              <dt>Key message</dt><dd>{item.brief.keyMessage ?? '—'}</dd>
              <dt>Mandatories</dt><dd>{item.brief.mandatories ?? '—'}</dd>
              <dt>References</dt><dd>{item.brief.references ?? '—'}</dd>
              <dt>Submitted</dt><dd><time>{item.submittedOn}</time></dd>
              <dt>Needed by</dt><dd><time>{item.neededBy}</time></dd>
              <dt>Lead time at intake</dt>
              <dd data-lead={lead.result}><span className={`al-status al-s-${lead.result}`}>{leadWord(lead.result)}</span> · {lead.available} available; {lead.requiredStandard} standard, {lead.requiredRush} rush</dd>
            </dl>
            <BriefForm slug={ctx.slug} item={item} viewer={viewer} />
          </section>
        </div>
      </div>
    </Frame>
  );
}

/** The engine's answer for the viewer, for deciding which forms to show. The server asks again on submit. */
function allowed(item: ItemDetail, viewer: Viewer, to: State) {
  const brief = { title: item.title, assetType: item.assetType, channel: item.channel, neededBy: item.neededBy, requester: item.requester.id, audience: item.brief.audience, keyMessage: item.brief.keyMessage };
  // For production → review the reviewer is picked in the form, so show it whenever a reviewer could be named.
  const reviewerId = item.state === 'review' ? (item.reviewerId ?? undefined) : 'chosen-in-form';
  return canTransition({ state: item.state as State, requesterId: item.requester.id, reviewerId, brief }, to, viewer);
}

function Moves({ ctx: slug, item, viewer, people, today }: { ctx: string; item: ItemDetail; viewer: Viewer | null; people: { id: string; name: string; role: string }[]; today: string }) {
  const act = moveItem.bind(null, slug);
  const may = (to: State) => !!viewer && allowed(item, viewer, to).allowed;
  const reviewers = people.filter((p) => p.role === 'reviewer');
  const hidden = (to: string) => <><input type="hidden" name="itemId" value={item.id} /><input type="hidden" name="to" value={to} /></>;
  const forms = [
    may('production') && item.state === 'brief' && (
      <ActionForm key="accept" action={act}>
        {hidden('production')}
        <label htmlFor="priority">Priority from this stage on</label>
        <select id="priority" name="priority" defaultValue={item.priority}>
          <option value="standard">standard</option>
          <option value="rush">rush</option>
        </select>
        <button type="submit" className="al-primary">Accept into production</button>
      </ActionForm>
    ),
    may('review') && reviewers.length > 0 && (
      <ActionForm key="review" action={act}>
        {hidden('review')}
        <label htmlFor="reviewerId">Reviewer</label>
        <select id="reviewerId" name="reviewerId" required defaultValue="">
          <option value="" disabled>Choose a reviewer</option>
          {reviewers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <button type="submit" className="al-primary">Send to review</button>
      </ActionForm>
    ),
    may('publish') && <ActionForm key="approve" action={act}>{hidden('publish')}<button type="submit" className="al-primary">Approve (to publish)</button></ActionForm>,
    may('production') && item.state === 'review' && <ActionForm key="changes" action={act}>{hidden('production')}<button type="submit">Request changes</button></ActionForm>,
    may('published') && <ActionForm key="published" action={act}>{hidden('published')}<button type="submit" className="al-primary">Mark published</button></ActionForm>,
    may('cancelled') && <ActionForm key="cancel" action={act}>{hidden('cancelled')}<button type="submit">Cancel item</button></ActionForm>,
  ].filter(Boolean);

  return (
    <section className="al-panel al-moves" aria-labelledby="moves">
      <h2 id="moves">Moves</h2>
      {!viewer ? (
        <p className="al-note">You have no assetline role in this org, so you can read but not move items.</p>
      ) : forms.length === 0 ? (
        <p className="al-note">No move is open to you ({words(viewer.role)}) at this stage.</p>
      ) : (
        <>
          <p className="al-note">Moves are dated today, <time>{today}</time>.</p>
          {forms}
        </>
      )}
    </section>
  );
}

function BriefForm({ slug, item, viewer }: { slug: string; item: ItemDetail; viewer: Viewer | null }) {
  const may = item.state === 'brief' && !!viewer && (viewer.role === 'ops_lead' || (viewer.role === 'requester' && viewer.id === item.requester.id));
  if (!may) return null;
  return (
    <ActionForm action={updateBrief.bind(null, slug)}>
      <h3>Edit the brief</h3>
      <input type="hidden" name="itemId" value={item.id} />
      <label htmlFor="b-audience">Audience</label>
      <input id="b-audience" name="audience" defaultValue={item.brief.audience ?? ''} maxLength={1000} />
      <label htmlFor="b-keyMessage">Key message</label>
      <textarea id="b-keyMessage" name="keyMessage" defaultValue={item.brief.keyMessage ?? ''} maxLength={1000} />
      <label htmlFor="b-mandatories">Mandatories</label>
      <textarea id="b-mandatories" name="mandatories" defaultValue={item.brief.mandatories ?? ''} maxLength={2000} />
      <label htmlFor="b-references">References</label>
      <textarea id="b-references" name="references" defaultValue={item.brief.references ?? ''} maxLength={2000} />
      <button type="submit">Save brief</button>
    </ActionForm>
  );
}
