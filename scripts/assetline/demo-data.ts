// assetline demo data (PHASE-2-PLAN step 2.5, D-035, D-036). Synthetic only: every name, title and email is invented
// and was not searched. The facts PRD §7 board E fixes are: each item's code, stage, priority, the asset type of the three
// production items, the stage-entry date, and the reviewer of the three review items. Everything else here (titles,
// channels, the other asset types, submitted and needed-by dates, earlier stage history, requesters, producers, the
// three extra people and two comments) is ILLUSTRATIVE and enters no board-E number: brief, review and publish SLAs do
// not depend on asset type (PRD §6.1) and ages depend only on the stage-entry dates.

export const DEMO_ORG = 'acme'; // the template's demo org, "Acme Studio" (scripts/seed-demo.ts)

/** PRD §7 E: the board is shown "as of Thursday 2027-01-14". A constant, never stored (D-035). */
export const DEMO_AS_OF = '2027-01-14';

export type Role = 'requester' | 'producer' | 'reviewer' | 'ops_lead';
export type Stage = 'brief' | 'production' | 'review' | 'publish';

export const PEOPLE: readonly { key: string; name: string; email: string; role: Role }[] = [
  { key: 'rosa', name: 'Rosa M.', email: 'owner@acme.demo.test', role: 'ops_lead' }, // illustrative; the demo owner sign-in (D-048)
  { key: 'dev', name: 'Dev P.', email: 'member@acme.demo.test', role: 'producer' }, // illustrative; the demo member sign-in (D-048)
  { key: 'lena', name: 'Lena S.', email: 'lena.s@example.com', role: 'requester' }, // illustrative
  { key: 'imani', name: 'Imani K.', email: 'admin@acme.demo.test', role: 'reviewer' }, // PRD §7 E; the demo admin sign-in (D-048)
  { key: 'theo', name: 'Theo B.', email: 'theo.b@example.com', role: 'reviewer' }, // PRD §7 E
];

export interface DemoEvent { to: Stage; on: string; by: string }
export interface DemoRound { round: number; reviewer: string; enteredOn: string; outcome?: 'approved' | 'changes_requested'; decidedOn?: string }
export interface DemoItem {
  code: string;
  title: string;
  assetType: 'social_post' | 'email' | 'display_banner_set' | 'landing_page' | 'video_short';
  channel: string;
  priority: 'standard' | 'rush';
  requester: string;
  producer?: string;
  submittedOn: string;
  neededBy: string;
  brief: { audience?: string; keyMessage?: string; mandatories?: string; references?: string };
  /** Stage history, oldest first. The last entry is the current stage and its date is the PRD's "Entered". */
  events: DemoEvent[];
  rounds?: DemoRound[];
  comments?: { round: number; reviewer: string; tag: 'copy' | 'brand' | 'legal' | 'visual' | 'data'; body: string }[];
}

const brief = (audience: string, keyMessage?: string) => ({ audience, ...(keyMessage ? { keyMessage } : {}) });

// Board E (PRD §7). Priorities are fixed for the item's whole history here, so R14 gives the same priority either way.
export const ITEMS: readonly DemoItem[] = [
  {
    code: 'AL-101', title: 'Winter webinar invite email', assetType: 'email', channel: 'email', priority: 'standard',
    requester: 'lena', submittedOn: '2027-01-11', neededBy: '2027-01-29',
    brief: brief('Existing subscribers', 'Save a seat for the winter webinar'),
    events: [{ to: 'brief', on: '2027-01-11', by: 'lena' }],
  },
  {
    code: 'AL-102', title: 'Product tips social post', assetType: 'social_post', channel: 'social', priority: 'standard',
    requester: 'lena', submittedOn: '2027-01-13', neededBy: '2027-01-27',
    brief: brief('New sign-ups'), // key message not given yet: an incomplete brief (R12), illustrative
    events: [{ to: 'brief', on: '2027-01-13', by: 'lena' }],
  },
  {
    code: 'AL-103', title: 'Customer story teaser', assetType: 'social_post', channel: 'social', priority: 'standard',
    requester: 'lena', producer: 'dev', submittedOn: '2027-01-06', neededBy: '2027-01-22',
    brief: brief('Prospects in trial', 'A short story with one clear outcome'),
    events: [{ to: 'brief', on: '2027-01-06', by: 'lena' }, { to: 'production', on: '2027-01-08', by: 'rosa' }],
  },
  {
    code: 'AL-104', title: 'Spring launch landing page', assetType: 'landing_page', channel: 'web', priority: 'standard',
    requester: 'lena', producer: 'dev', submittedOn: '2027-01-04', neededBy: '2027-01-29',
    brief: brief('Evaluators comparing plans', 'What is new this spring'),
    events: [{ to: 'brief', on: '2027-01-04', by: 'lena' }, { to: 'production', on: '2027-01-05', by: 'rosa' }],
  },
  {
    code: 'AL-105', title: 'Service notice email', assetType: 'email', channel: 'email', priority: 'rush',
    requester: 'lena', producer: 'dev', submittedOn: '2027-01-11', neededBy: '2027-01-19',
    brief: brief('All customers', 'Planned maintenance window'),
    events: [{ to: 'brief', on: '2027-01-11', by: 'lena' }, { to: 'production', on: '2027-01-12', by: 'rosa' }],
  },
  {
    code: 'AL-106', title: 'Partner event banner set', assetType: 'display_banner_set', channel: 'display', priority: 'standard',
    requester: 'lena', producer: 'dev', submittedOn: '2027-01-04', neededBy: '2027-01-22',
    brief: brief('Partner audiences', 'Meet us at the partner event'),
    events: [
      { to: 'brief', on: '2027-01-04', by: 'lena' },
      { to: 'production', on: '2027-01-05', by: 'rosa' },
      { to: 'review', on: '2027-01-07', by: 'dev' },
    ],
    rounds: [{ round: 1, reviewer: 'imani', enteredOn: '2027-01-07' }],
  },
  {
    code: 'AL-107', title: 'Feature highlight carousel', assetType: 'social_post', channel: 'social', priority: 'standard',
    requester: 'lena', producer: 'dev', submittedOn: '2027-01-05', neededBy: '2027-01-21',
    brief: brief('Active users', 'One feature, three slides'),
    // Second review round: the review clock restarted at the new entry date, Jan 12 (R7).
    events: [
      { to: 'brief', on: '2027-01-05', by: 'lena' },
      { to: 'production', on: '2027-01-06', by: 'rosa' },
      { to: 'review', on: '2027-01-08', by: 'dev' },
      { to: 'production', on: '2027-01-11', by: 'imani' },
      { to: 'review', on: '2027-01-12', by: 'dev' },
    ],
    rounds: [
      { round: 1, reviewer: 'imani', enteredOn: '2027-01-08', outcome: 'changes_requested', decidedOn: '2027-01-11' },
      { round: 2, reviewer: 'imani', enteredOn: '2027-01-12' },
    ],
    comments: [
      { round: 1, reviewer: 'imani', tag: 'copy', body: 'Shorten the second slide headline.' },
      { round: 1, reviewer: 'imani', tag: 'legal', body: 'Add the trademark notice on the last slide.' },
    ],
  },
  {
    code: 'AL-108', title: 'Monthly newsletter', assetType: 'email', channel: 'email', priority: 'standard',
    requester: 'lena', producer: 'dev', submittedOn: '2027-01-07', neededBy: '2027-01-26',
    brief: brief('Newsletter subscribers', 'Three updates from this month'),
    events: [
      { to: 'brief', on: '2027-01-07', by: 'lena' },
      { to: 'production', on: '2027-01-08', by: 'rosa' },
      { to: 'review', on: '2027-01-13', by: 'dev' },
    ],
    rounds: [{ round: 1, reviewer: 'theo', enteredOn: '2027-01-13' }],
  },
  {
    code: 'AL-109', title: 'Holiday hours post', assetType: 'social_post', channel: 'social', priority: 'standard',
    requester: 'lena', producer: 'dev', submittedOn: '2027-01-04', neededBy: '2027-01-15',
    brief: brief('Local customers', 'Opening hours over the holiday'),
    events: [
      { to: 'brief', on: '2027-01-04', by: 'lena' },
      { to: 'production', on: '2027-01-05', by: 'rosa' },
      { to: 'review', on: '2027-01-12', by: 'dev' },
      { to: 'publish', on: '2027-01-14', by: 'theo' },
    ],
    rounds: [{ round: 1, reviewer: 'theo', enteredOn: '2027-01-12', outcome: 'approved', decidedOn: '2027-01-14' }],
  },
];
