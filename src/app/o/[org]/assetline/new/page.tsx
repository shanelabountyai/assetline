import { requireOrg } from '@/core/authz/guards';
import { withOrg } from '@/core/db/rls';
import { ActionForm } from '@/core/ui/action-form';
import { words } from '@/app/assetline/explain';
import { readViewer } from '@/app/assetline/store';
import { today } from '@/app/assetline/writes';
import { submitIntake } from '../actions';
import { Frame } from '../ui';
import { IntakeFields } from './intake-fields';

export const metadata = { title: 'New request · assetline' };

// The intake form (PRD AC7, D-051). Anyone in the org can open it and see the live checks; requesters and the ops lead
// can submit, and the server decides that again.
export default async function NewRequest({ params }: { params: Promise<{ org: string }> }) {
  const ctx = await requireOrg((await params).org);
  const viewer = await withOrg(ctx, (tx) => readViewer(tx, ctx.orgId, ctx.session.email), { atomic: false });
  const day = today();
  const canSubmit = viewer?.role === 'requester' || viewer?.role === 'ops_lead';

  return (
    <Frame ctx={ctx} viewer={viewer} current="new" title="New request">
      <p className="al-note">Submitted today, <time>{day}</time>. Lead time counts business days from today to the needed-by date (company calendar).</p>
      {!canSubmit && (
        <p className="al-pinned">
          {viewer ? `Your assetline role (${words(viewer.role)}) cannot submit requests; requesters and the ops lead can.` : 'You have no assetline role in this org, so you can try the checks but not submit.'}
        </p>
      )}
      <div className="al-form">
        <ActionForm action={submitIntake.bind(null, ctx.slug)}>
          <IntakeFields today={day} requester={viewer?.name ?? null} />
          <button type="submit">Submit request</button>
        </ActionForm>
      </div>
    </Frame>
  );
}
