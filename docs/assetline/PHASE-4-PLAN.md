# assetline — Phase 4 plan: bottleneck views and AI assist

Written 2026-12-20 at the start of the Phase 4 run, before any Phase 4 code (unattended; nobody was asked, every default
below is in force and has a D-row in [DECISIONS.md](./DECISIONS.md), D-081 to D-095). Branch `phase-4`, cut from `main`
(`5675679`, the merge of PR #7). One draft pull request against `main`. **No new migration and no Prisma schema change**
(D-093): open draft PR #8 (`d073-composite-fks`) owns the schema right now; everything below reads the six Phase 2 tables.

Scope (IMPLEMENTATION_PLAN Phase 4, PRD AC8, §6.5 R8 / R11 / R13, §11): the stage and reviewer bottleneck tables (R11);
the revision-churn list (R8); the review-comment summary wired to the template's AI flag with the fake model (R13); a
brief-gap suggestion with the same fallback pattern. **Not in scope:** writing review comments (D-091), the my-queue view
(PRD AC8; Phase 5 or later, D-094), the accessibility pass, empty-state polish, the demo script and README screenshots
(Phase 5).

## Start conditions (checked 2026-12-20, 14:2x UTC)

1. `main` at `5675679` (merge of PR #7), as the run's preflight said. One open pull request: #8 draft
   `d073-composite-fks` head `52991cf` (migration; Shane merges it). Remote branches: `d073-composite-fks`,
   `decision/d-071`, `kickoff`, `main`, `phase-0` to `phase-3`. **No `phase-4` branch and no PHASE-4-PLAN.md existed.**
2. PR #8's files (read through the REST API): `NEXT.md`, `docs/assetline/DECISIONS.md` (rows D-074 to D-080), one new
   migration, `prisma/schema/assetline.prisma`, `tests/assetline/structure.test.ts`,
   `tests/integration/assetline-composite-fks.test.ts`. Phase 4 touches none of the schema, migration or test files, so
   the only files both pull requests change are `NEXT.md` and `DECISIONS.md` (both append-only logs).
3. Base gate on `main` `5675679`: see NEXT.md (this session's table, before and after).

## Who may do what

Phase 4 adds **no server action and no write**. Every new view is a read. Every page first passes the template guard
(`requireOrg`, membership read from the database); a member of another org gets `notFound()` before anything is read
(INV-01). An item code that does not exist in the caller's org is `notFound()` (Phase 3, unchanged). Any member of the
org may read the bottleneck view, with or without an assetline `Person` (D-047: a template role grants nothing in
assetline, and reading needs no product role, as for the board).

The assist **never writes**: no field, status, stage, priority, date or comment is set from its text, and there is no
"apply" button (D-089). A person reads the suggestion and types what they choose into the brief form.

## Routes and components

| Route | Shows |
|---|---|
| `/o/[org]/assetline/bottlenecks` (new, tab "Bottlenecks") | The top-bottleneck sentence; the **stage table** (rank, stage, items, breached, due today, days over SLA, total age), all four stages in R11 order; the **reviewer table** (same columns, reviewers with an open item in `review`, R11 order); the **revision-churn list** (open items with at least one revision round: code and title, stage, revision rounds, decided rounds, the `excess revisions` flag above the limit of 2). `?asOf=YYYY-MM-DD` as on the board (D-049) |
| `/o/[org]/assetline/items/[code]` (existing) | Gains, in "Review rounds", the **comment summary** for all the item's comments with its source label; and, in "Brief", the **brief-gap suggestion** when the brief is incomplete, with its source label |

Data path (pages compute nothing): `src/app/assetline/store.ts` gains `readChurn` (open items' code, title, stage and the
decided outcomes in round order). The tables come from the existing engine `boardView` (R11, unchanged); the churn list
from a new pure engine function `revisionChurn`; the suggestion from a new pure engine function `briefGapSuggestion`; the
summary from the existing engine `summarizeComments`. `src/app/assetline/assist.ts` reads the AI flag and picks the fake
model's fixture reply (D-085, D-086).

### The AI flag and the fake model

- **On only when `AI_ENABLED=1`** (D-085). Unset or `0` is off, so the assist is off by default, as PRD design rule 7 and
  §11 say. No new environment variable: INV-14 ties `.env.example` to the template-owned `src/core/env.ts`.
- **The only model is a fake** (D-086): `src/app/assetline/fake-model.json` holds fixture text per item code, each text
  starting `[Fake model fixture]`. No provider, SDK, key or network. With the flag on and a fixture for the item, the text
  is shown with the label **"AI-assisted (fake model in demo)"**; with the flag off, no fixture, a blank reply or a
  throwing model, the deterministic template is shown with the label **"Template summary"** / **"Template suggestion"**.
- The fake is not routed through the template's `withBudget` (D-087): nothing is billed, and a ledger row for a fake call
  would record a cost that was never spent.

### New worked examples (derived by hand; written before the code)

`golden.json` is not changed. These cases live in `src/assetline/__tests__/phase4.test.ts` with the working below.

**J. Revision-churn list** — `revisionChurn(items, policy)`: rows are the items with at least one revision round
(`changes_requested`), ordered by revision rounds (most first), then code A→Z; each row carries the R8 summary.

| # | Input (open items, decided outcomes in round order) | Working | Result |
|---|---|---|---|
| J1 | AL-201 [cr, approved], AL-202 [cr, cr, cr], AL-203 [approved], AL-204 [cr, cr], AL-205 [] | revisions 1, 3, 0, 2, 0; drop the zeros; 3 > 2 > 1 | AL-202 (3 of 3 rounds, **excess**), AL-204 (2 of 2, no flag: 2 is not > 2), AL-201 (2 rounds, 1 revision, no flag) |
| J2 | AL-302 [cr], AL-301 [cr, approved] | both 1 revision; tie by code | AL-301, AL-302 |
| J3 | no items | — | empty list |
| J4 | J1 with the revision limit set to 1 in the policy | AL-204: 2 > 1 | AL-202 excess, AL-204 **excess**, AL-201 no flag (AC3: a value in the policy changes the result) |
| J5 | seeded board E at 2027-01-14 (store) | AL-107 round 1 `changes_requested`, round 2 open (an open round has no outcome and does not count) | one row: AL-107, 1 revision, 1 decided round, no flag |

**K. Brief-gap suggestion** — `briefGapSuggestion(missing, { aiEnabled, model })`. Template text:
`Missing N of 7 fields: <labels>. Ask the requester: <questions>` with the labels and questions in R12 field order.
Questions (data, `BRIEF_GAP_QUESTIONS`): title "What should the asset be called?", asset type "Which asset type is it?",
channel "Where will it run?", audience "Who is it for?", key message "What one thing should they take away?", needed by
"When is it needed?", requester "Who is asking for it?". With nothing missing: `Brief complete: nothing to ask.` and the
model is not called.

| # | Missing / flag / model | Result |
|---|---|---|
| K1 | `keyMessage` / off | template: "Missing 1 of 7 fields: key message. Ask the requester: What one thing should they take away?" |
| K2 | `audience`, `keyMessage` / off | template: "Missing 2 of 7 fields: audience, key message. Ask the requester: Who is it for? What one thing should they take away?" |
| K3 | `keyMessage`, `audience` (out of order) / off | same as K2 (R12 order) |
| K4 | none / on, model would answer | template: "Brief complete: nothing to ask."; model not called |
| K5 | `keyMessage` / on, fake returns "FAKE SUGGESTION" | model: "FAKE SUGGESTION" |
| K6 | `keyMessage` / on, model throws | template, same text as K1 |
| K7 | `keyMessage` / on, model returns "   " | template, same text as K1 |
| K8 | `keyMessage` / off, model given | template, same text as K1; model not called |

Note on "N of 7 fields": the 7 is `REQUIRED_BRIEF_FIELDS.length`; "fields" stays plural for N = 1, as in K1 and the Phase 3 "N of 7 fields" line (corrected in this run, D-096: the first draft of this note said singular and contradicted K1).

**L. Seeded data through the app (store + assist)**

| # | Case | Working | Result |
|---|---|---|---|
| L1 | Bottleneck tables at 2027-01-14 | golden E1 to E3 through `readBoard` and `boardView` | stages review, production, brief, publish; top **review**; reviewers Imani K. then Theo B. |
| L2 | AL-107 summary, flag off | 2 comments, 1 distinct reviewer (Imani K.), copy 1 and legal 1 tie on count, A→Z | template: "2 comments from 1 reviewer: copy 1, legal 1." |
| L3 | AL-107 summary, flag on | fixture for AL-107 exists | model: the fixture text, label "AI-assisted (fake model in demo)" |
| L4 | AL-102 suggestion, flag off | brief missing `keyMessage` (seeded, D-036) | K1's text |
| L5 | AL-101 summary, flag on | no comments, no fixture for AL-101 | template: "No review comments." |

## Design brief (short)

Same tokens, classes and rules as PHASE-3-PLAN's design brief (`src/app/assetline.css`, `al-` prefix, status as a word
first, integers right-aligned in `tabular-nums`, tables stack into labelled rows below 640 px). Additions:

- **Rank first.** Each bottleneck table starts with a "Rank" column (1, 2, …) and states the rule under it in one line:
  "Ranked by days over SLA, then breached items, then total age, then stage order" (reviewer table: "… then name").
- **The top bottleneck is a sentence, not a colour:** "Top bottleneck: review, 3 business days over SLA." or
  "No bottleneck: no stage has an item over its SLA." (R11's "none").
- **AI is labelled** (design rule 7): a chip with the source word sits before the text; the fake model's text keeps its
  `[Fake model fixture]` prefix. The section says once that a suggestion sets nothing.
- No new colour; the excess-revisions flag is the word "Excess revisions" with the `--bad` token and a ▲ glyph,
  `aria-hidden`.

## Order of work (failing test first, one commit per step)

| Step | What | Tests first |
|---|---|---|
| 4.0 | This plan, D-081 to D-095 | — |
| 4.1 | Engine `revisionChurn` (`src/assetline/engine/churn.ts`) | `src/assetline/__tests__/phase4.test.ts` J1–J4 |
| 4.2 | Engine `briefGapSuggestion` and `BRIEF_GAP_QUESTIONS` (`src/assetline/engine/briefgap.ts`) | same file, K1–K8 |
| 4.3 | `assist.ts` (flag, fake fixture) | `tests/assetline/assist.test.ts`: flag values, L2–L5 shapes with the fixture |
| 4.4 | Store `readChurn` | `tests/integration/assetline-store.test.ts` gains J5 and L1 |
| 4.5 | Bottlenecks page, tab, styles | `tests/integration/assetline-pages.test.ts`: every assetline page refuses a member of another org; item detail refuses another org's code; e2e (4.7) |
| 4.6 | Item detail: summary and suggestion | e2e (4.7) |
| 4.7 | Playwright: bottlenecks at 2027-01-14 (E2, E3 order, top sentence, churn row AL-107), item detail labels with the flag off, 390 px light and dark, axe | `e2e/assetline.spec.ts` |
| 4.8 | Fresh review agent; fixes | — |
| 4.9 | NEXT.md, README status, PR; stop at the gate | — |

## Exit criteria

1. Lint, typecheck, vitest, build, `foundation:drift`, `node --test 'src/assetline/__tests__/*.test.ts'` green (locally
   where they can run; CI is the gate of record).
2. J1–J4 and K1–K8 pass as engine tests; the 64 Phase 1 tests still pass and `golden.json` is unchanged.
3. The bottleneck tables read through the store reproduce golden E1–E3 (L1) in an integration test and on the page.
4. Each assetline page (board, new, item detail, bottlenecks) refuses a member of another org with `notFound()` in an
   integration test; item detail refuses another org's code.
5. The comment summary and the brief-gap suggestion show their source label; with the flag off (the default, and in
   Playwright) the pages render the template text; the flag-on path is tested with the fake model only.
6. Playwright at 390 px in light and dark: no sideways scroll, axe 0 violations (or each listed) on the new page.
7. No migration, no Prisma schema change, no new dependency; engine behaviour of the Phase 1 functions unchanged
   (`git diff main -- src/assetline/engine` shows only the two new files and two export lines).

## Open questions (defaults in force)

1. **AI flag value.** (a) On only when `AI_ENABLED=1` (D-085). (b) On unless `AI_ENABLED=0`, the template's kill-switch
   reading (stackline D-062 plus a per-org switch). **Default (a)**: PRD design rule 7 says off unless the flag is on.
2. **Churn list scope.** (a) Open items only (D-084): the Monday question is what is churning now. (b) Open and closed,
   closed marked. **Default (a).**
3. **Comment summary scope.** (a) One summary per item over all rounds (D-088), as PRD §7 H mixes two reviewers. (b) One
   per round. **Default (a).**
4. **Brief-gap suggestion place.** (a) Item detail only, while the brief is incomplete (D-089). (b) Also live on the intake
   form (template only there; the browser never sees the flag). **Default (a).**
5. **Writing review comments.** (a) Still not built (D-091, continuing D-054); the summary reads stored comments, two on
   AL-107 in the demo. (b) An `addComment` action for the assigned reviewer (a new write with its tests). **Default (a).**
6. **Fake calls and the AI budget.** (a) Not routed through `withBudget` (D-087). (b) Routed, with a zero-cost price row
   (edits template-owned `prices.ts`, so a `FOUNDATION_PATCHES.md` entry). **Default (a).**
