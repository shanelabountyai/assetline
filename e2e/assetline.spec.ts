import AxeBuilder from '@axe-core/playwright';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

// PHASE-3-PLAN step 3.7 (D-048, D-057, D-059): the board, intake and item detail on the seeded demo org, as a production
// build. Expected board numbers come only from golden.json E (PRD §7, derived by hand) at its as-of date 2027-01-14.
// The axe scan is a scan, not an audit: it checks what axe's default rules check.

type Golden = {
  asOfBoard: string;
  E: {
    items: { id: string }[]; itemExpect: Record<string, { age: number; status: string; daysOver: number }>; E4_totals: { open: number; breached: number; dueToday: number; onTrack: number };
    E1_stages: Record<string, { items: number; breached: number; dueToday: number; daysOver: number; totalAge: number }>; E2_order: string[]; E3_reviewers: { key: string; daysOver: number }[];
  };
};
const G = JSON.parse(readFileSync('src/assetline/fixtures/golden.json', 'utf8')) as Golden;
const BOARD = `/o/acme/assetline?asOf=${G.asOfBoard}`;

// Seeded as a child process, as e2e/demo.spec.ts does (F-08). Idempotent.
test.beforeAll(() => { execSync('npm run seed:assetline:test'); });

async function signIn(page: Page, email: string) {
  await page.goto('/demo');
  await page.getByRole('button', { name: email }).click();
  await expect(page.getByRole('heading', { name: 'Your orgs' })).toBeVisible();
}

test('the board shows PRD §7 board E at 2027-01-14: totals, and each item’s age and SLA word', async ({ page }) => {
  await signIn(page, 'member@acme.demo.test'); // Dev P., producer (D-048)
  await page.goto(BOARD);
  const t = G.E.E4_totals;
  await expect(page.locator('[data-totals]')).toHaveText(`${t.open} open: ${t.breached} breached, ${t.dueToday} due today, ${t.onTrack} on track`);
  for (const { id } of G.E.items) {
    const e = G.E.itemExpect[id]!;
    const row = page.locator(`tr[data-item="${id}"]`);
    await expect(row.locator('[data-age]')).toHaveText(String(e.age));
    await expect(row.locator('[data-status]')).toHaveAttribute('data-status', e.status);
    const word = e.status === 'on_track' ? 'On track' : e.status === 'due_today' ? 'Due today' : `Breached +${e.daysOver}`;
    await expect(row.locator('[data-status]')).toContainText(word);
  }
  // Design rule 3, on hover: the counted dates behind AL-101's age.
  await expect(page.locator('tr[data-item="AL-101"] [data-age]')).toHaveAttribute('title', 'entered Jan 11 → 3 business days (Jan 12, 13, 14)');
  await expect(page.locator('section[data-stage="review"] tbody tr')).toHaveCount(3);
});

test('item detail shows the counted dates, the stage history and the rounds', async ({ page }) => {
  await signIn(page, 'member@acme.demo.test');
  await page.goto(`/o/acme/assetline/items/AL-101?asOf=${G.asOfBoard}`);
  await expect(page.locator('[data-ageline]')).toHaveText('entered Jan 11 → 3 business days (Jan 12, 13, 14)');
  await expect(page.getByRole('list', { name: 'Business days counted' }).getByRole('listitem')).toHaveCount(G.E.itemExpect['AL-101']!.age);

  await page.goto(`/o/acme/assetline/items/AL-107?asOf=${G.asOfBoard}`);
  await expect(page.locator('tr[data-seq]')).toHaveCount(5);
  await expect(page.locator('[data-rounds]')).toHaveText('1 decided · 1 revision round · first-pass approval no');
  await expect(page.locator('[data-age]').first()).toHaveText(`${G.E.itemExpect['AL-107']!.age} business days as of ${G.asOfBoard}`);
});

test('intake: live completeness and lead time, submit as the ops lead, then cancel', async ({ page }) => {
  await signIn(page, 'owner@acme.demo.test'); // Rosa M., ops lead (D-048)
  await page.goto('/o/acme/assetline/new');
  const done = page.locator('[data-completeness]');
  const lead = page.locator('[data-lead]');
  await expect(done).toContainText('Incomplete, 1 of 7 fields'); // the requester is the viewer
  await expect(lead).toHaveAttribute('data-lead', 'none');

  await page.getByLabel('Title').fill('E2E check: partner email');
  await page.getByLabel('Asset type').selectOption('email');
  await page.getByLabel('Channel').fill('email');
  await page.getByLabel('Needed by').fill('2020-01-02'); // before today: nothing is available (R9, C7)
  await expect(lead).toHaveAttribute('data-lead', 'not_feasible');
  await expect(lead).toContainText('Not feasible · 0 business days available');
  await page.getByLabel('Needed by').fill('2030-01-31'); // years away: enough for any asset type
  await expect(lead).toHaveAttribute('data-lead', 'ok');
  await expect(lead).toContainText('Enough time');
  await expect(done).toContainText('Incomplete, 5 of 7 fields · missing audience, key message');
  await page.getByLabel('Audience').fill('Partners');
  await page.getByLabel('Key message').fill('Join the partner program');
  await expect(done).toHaveText('Brief: Complete, 7 of 7 fields');

  await page.getByRole('button', { name: 'Submit request' }).click();
  await expect(page).toHaveURL(/\/o\/acme\/assetline\/items\/AL-\d+$/);
  await expect(page.locator('[data-state]')).toHaveAttribute('data-state', 'brief');
  await page.getByRole('button', { name: 'Cancel item' }).click();
  // The move forms unmount once no move is left, so the page itself is the evidence: the state and the history row.
  await expect(page.locator('[data-state]')).toHaveAttribute('data-state', 'cancelled');
  await expect(page.locator('tr[data-seq="2"]')).toContainText('brief → cancelled');
  await expect(page.getByRole('region', { name: 'Moves' })).toContainText('No move is open to you');
});

// PHASE-4-PLAN step 4.7 (D-083 to D-089). Table values are golden E1–E3; the texts are the plan's L2 and L4, derived by hand.
// The e2e server runs with AI_ENABLED unset, so the assist is off and the template texts show (D-085).
test('bottlenecks at 2027-01-14: the top sentence, golden E1–E3 in R11 order, and the churn list', async ({ page }) => {
  await signIn(page, 'member@acme.demo.test');
  await page.goto(`/o/acme/assetline/bottlenecks?asOf=${G.asOfBoard}`);
  await expect(page.locator('[data-top-stage]')).toHaveText('Top bottleneck: review, 3 business days over SLA.');
  const stages = page.locator('tr[data-group="stage"]');
  await expect(stages).toHaveCount(4);
  for (const [i, key] of G.E.E2_order.entries()) {
    const row = stages.nth(i);
    await expect(row).toHaveAttribute('data-key', key);
    const e = G.E.E1_stages[key]!;
    await expect(row.locator('[data-rank]')).toHaveText(String(i + 1));
    await expect(row.locator('[data-days-over]')).toHaveText(String(e.daysOver));
    await expect(row.locator('[data-breached]')).toHaveText(String(e.breached));
    await expect(row.locator('[data-total-age]')).toHaveText(String(e.totalAge));
  }
  const reviewers = page.locator('tr[data-group="reviewer"]');
  await expect(reviewers).toHaveCount(G.E.E3_reviewers.length);
  await expect(reviewers.first()).toHaveAttribute('data-key', G.E.E3_reviewers[0]!.key);
  await expect(page.locator('[data-top-reviewer]')).toHaveText(`Top reviewer bottleneck: ${G.E.E3_reviewers[0]!.key}, ${G.E.E3_reviewers[0]!.daysOver} business days over SLA.`);
  await expect(page.locator('tr[data-churn]')).toHaveCount(1);
  await expect(page.locator('tr[data-churn="AL-107"] [data-revisions]')).toHaveText('1');
  await page.getByRole('link', { name: 'AL-107' }).click();
  await expect(page).toHaveURL(/\/items\/AL-107\?asOf=2027-01-14$/);
});

test('item detail labels the assist: template summary on AL-107, template suggestion on AL-102 (flag off)', async ({ page }) => {
  await signIn(page, 'member@acme.demo.test');
  await page.goto(`/o/acme/assetline/items/AL-107?asOf=${G.asOfBoard}`);
  await expect(page.locator('[data-summary]')).toHaveAttribute('data-summary', 'template');
  await expect(page.locator('[data-summary] [data-source-label]')).toHaveText('Template summary');
  await expect(page.locator('[data-summary-text]')).toHaveText('2 comments from 1 reviewer: copy 1, legal 1.');
  await expect(page.locator('[data-suggestion]')).toHaveCount(0);
  await page.goto(`/o/acme/assetline/items/AL-102?asOf=${G.asOfBoard}`);
  await expect(page.locator('[data-suggestion] [data-source-label]')).toHaveText('Template suggestion');
  await expect(page.locator('[data-suggestion-text]')).toHaveText('Missing 1 of 7 fields: key message. Ask the requester: What one thing should they take away?');
});

test.describe('390 px', () => {
  test.use({ viewport: { width: 390, height: 844 } });
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`board, intake, item detail and bottlenecks at 390 px, ${colorScheme}: no sideways scroll, axe scan`, async ({ page }, info) => {
      await signIn(page, 'owner@acme.demo.test');
      await page.emulateMedia({ colorScheme });
      for (const [name, path] of [
        ['board', BOARD], ['intake', '/o/acme/assetline/new'], ['item', `/o/acme/assetline/items/AL-107?asOf=${G.asOfBoard}`],
        ['bottlenecks', `/o/acme/assetline/bottlenecks?asOf=${G.asOfBoard}`], ['item-gap', `/o/acme/assetline/items/AL-102?asOf=${G.asOfBoard}`],
      ] as const) {
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth), `${name}: page width`).toBeLessThanOrEqual(390);
        await page.screenshot({ path: info.outputPath(`${name}-${colorScheme}.png`), fullPage: true });
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect.soft(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`), `${name} ${colorScheme}`).toEqual([]);
      }
    });
  }
});
