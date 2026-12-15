'use client';
import { useState } from 'react';
import { briefCompleteness, leadTimeCheck, type AssetType } from '@/assetline/engine';
import { isIsoDate, leadWord } from '@/app/assetline/explain';

// The intake form's fields and its live results (PRD AC7): brief completeness (R12) and the lead-time check (R9), both
// from the Phase 1 engines, recomputed as the person types. `today` is the server's (D-060), so the result here is the one
// the server stores against. The server checks everything again on submit.

const ASSET_TYPES: [AssetType, string][] = [
  ['social_post', 'Social post'], ['email', 'Email'], ['display_banner_set', 'Display banner set'], ['landing_page', 'Landing page'], ['video_short', 'Video short'],
];
const LABEL: Record<string, string> = { title: 'title', assetType: 'asset type', channel: 'channel', audience: 'audience', keyMessage: 'key message', neededBy: 'needed-by date', requester: 'requester' };

export function IntakeFields({ today, requester }: { today: string; requester: string | null }) {
  const [f, setF] = useState({ title: '', assetType: '', channel: '', audience: '', keyMessage: '', neededBy: '' });
  const on = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  const c = briefCompleteness({ ...f, requester: requester ?? '' });
  const lead = f.assetType && isIsoDate(f.neededBy) ? leadTimeCheck(f.assetType as AssetType, today, f.neededBy) : null;

  return (
    <>
      <label htmlFor="title">Title</label>
      <input id="title" name="title" maxLength={200} value={f.title} onChange={on('title')} required />
      <label htmlFor="assetType">Asset type</label>
      <select id="assetType" name="assetType" value={f.assetType} onChange={on('assetType')} required>
        <option value="">Choose an asset type</option>
        {ASSET_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
      <label htmlFor="channel">Channel</label>
      <input id="channel" name="channel" maxLength={80} value={f.channel} onChange={on('channel')} required />
      <label htmlFor="audience">Audience</label>
      <input id="audience" name="audience" maxLength={1000} value={f.audience} onChange={on('audience')} />
      <label htmlFor="keyMessage">Key message</label>
      <textarea id="keyMessage" name="keyMessage" maxLength={1000} value={f.keyMessage} onChange={on('keyMessage')} />
      <label htmlFor="neededBy">Needed by</label>
      <input id="neededBy" name="neededBy" type="date" value={f.neededBy} onChange={on('neededBy')} required />
      <label htmlFor="mandatories">Mandatories (optional)</label>
      <textarea id="mandatories" name="mandatories" maxLength={2000} />
      <label htmlFor="references">References (optional)</label>
      <textarea id="references" name="references" maxLength={2000} />

      <div className="al-live" aria-live="polite" data-live>
        <p data-completeness={c.complete ? 'complete' : 'incomplete'}>
          <strong>Brief: </strong>
          <span className={`al-status al-s-${c.complete ? 'complete' : 'incomplete'}`}>{c.complete ? 'Complete' : 'Incomplete'}</span>, {c.filled} of {c.required} fields
          {c.missing.length > 0 && <> · missing {c.missing.map((m) => LABEL[m]).join(', ')}</>}
        </p>
        {lead ? (
          <p data-lead={lead.result}>
            <strong>Lead time: </strong>
            <span className={`al-status al-s-${lead.result}`}>{leadWord(lead.result)}</span> · {lead.available} business days available from <time>{today}</time>; {lead.requiredStandard} needed at standard, {lead.requiredRush} at rush
          </p>
        ) : (
          <p data-lead="none"><strong>Lead time: </strong>choose an asset type and a needed-by date to check it.</p>
        )}
        <p className="al-note">A brief can be submitted incomplete; it waits in brief until the missing fields are filled in. Only the ops lead sets rush priority, when accepting the request.</p>
      </div>
    </>
  );
}
