# assetline — Phase 3 plan: intake form, board, item detail

Written 2026-12-15 at the start of the Phase 3 run, before any Phase 3 code (unattended; nobody was asked, every
default below is in force and has a D-row in [DECISIONS.md](./DECISIONS.md), D-045 to D-062). Branch `phase-3`, cut from
`phase-2` (`9878fb1`). One draft pull request against `phase-2`. **No new migration** (D-061): everything below reads and
writes the six Phase 2 tables.

Scope (IMPLEMENTATION_PLAN Phase 3, PRD AC7–AC9): the intake form with live lead-time (R9) and completeness (R12)
results; the board grouped by stage with SLA status in words; item detail with stage history and the counted dates behind
each age (design rule 3). **Not in scope:** bottleneck tables and revision-churn list (Phase 4), the AI comment summary
(Phase 4), writing review comments (D-054), the demo script and README screenshots (Phase 5).

## Start conditions (checked 2026-12-15 20:36 UTC)

1. Branch `phase-2` exists; draft PR #4 says Phase 2 was built and its CI is green at `97e29ec` (`ci (off)`,
   `modules-removed`, `engine`); head `9878fb1` (CLAUDE.md fix) is green too. No `phase-3` branch or PR existed.
2. Base gate on `phase-2` `9878fb1` (this session; table in NEXT.md): lint 0, typecheck 0, vitest 45 files / 397 passed /
   26 skipped, build 0, `foundation:drift` clean, `node --test` 64/64.

## Who may do what (server actions and their role checks)

Every page and action first passes the template guard (`requireOrg`, membership read from the database; owners and admins
need MFA). **A template role grants nothing in assetline** (D-021). The product role comes from the org's `Person` row
whose email equals the signed-in user's email (D-047); a member with no such row reads the board and items and can do
nothing else. Each action looks up every row id it is given inside the caller's org **before** any other answer, so another
org's id is `notFound()`, the same as an id that does not exist (INV-02 to 04).

| Action (`src/app/o/[org]/assetline/actions.ts`) | Template guard | Product check | Writes (one transaction) |
|---|---|---|---|
| `submitIntake` — title, asset type, channel, audience, key message, needed-by, mandatories, references | `orgAction(null)` | viewer is `requester` or `ops_lead` (D-051); `title`, `assetType`, `channel`, a valid `neededBy` present (D-033) | `Item` (next `AL-###`, D-062), `Brief`, `StageEvent` seq 1 → `brief`, `AuditEvent` |
| `updateBrief` — `itemId: ref('item')`, the four brief fields | `orgAction(null)` | item in `brief`; viewer is `ops_lead`, or `requester` and the item's own (D-052) | `Brief`, `AuditEvent` |
| `moveItem` — `itemId: ref('item')`, `to`, optional `reviewerId: ref('person')`, optional `priority` | `orgAction(null)` | the Phase 1 engine `canTransition` (PRD §6.6, its check order and codes); reviewer must have role `reviewer` (D-053); today not before the current stage entry (D-050) | `Item` stage/date (and priority on accept, R14), `StageEvent`, `ReviewRound` (open or decide), `publishedOn`, `AuditEvent`; a refused attempt writes only `assetline.transition.refused` to the audit log |

## Routes and components

| Route | Shows |
|---|---|
| `/o/[org]/assetline` | The board: totals line in PRD E4's words, then one section per stage (brief, production, review, publish) with one row per item: code and title, asset type, priority, owner, age (counted dates on hover, D-055), SLA status as a word (`On track`, `Due today`, `Breached +N`), review rounds. Closed items listed after. `?asOf=YYYY-MM-DD` (D-049) |
| `/o/[org]/assetline/new` | The intake form. Lead-time (R9) and completeness (R12) results update as the person types, computed in the browser by the Phase 1 engines (`leadTimeCheck`, `briefCompleteness`) with the server's today; the server checks again on submit |
| `/o/[org]/assetline/items/[code]` | Item detail: facts, current clock (entry date, effective start, SLA, due date, age with every counted date, status word), brief with "N of 7 fields", lead time at intake, review rounds with R8 counts, stage history with the business days spent in each stage and the dates counted, cycle time and late-by once published (R10), and the moves the viewer may make |

Shared pieces: `src/app/o/[org]/assetline/ui.tsx` (frame with tabs and as-of line, status word), `src/app/assetline/explain.ts`
(counted dates and the "entered Jan 11 → 3 business days (Jan 12, 13, 14)" line, built only from engine primitives and
tested to agree with the engine's `stageAge`), `src/app/assetline/store.ts` (reads and writes), `src/app/assetline.css`.
The org nav gains a "Board" link; the org home page is left as the template's (D-056).

## Design brief (short)

Direction: **a dense, calm operations board** (PRD "Design", design rules 1–6), in the same family as stackline's audit
ledger: neutral surfaces, one accent, tabular numerals, colour spent only on SLA status.

- **Tokens** (`:root`, redefined under `prefers-color-scheme: dark`): `--bg #f7f7f5/#141413`, `--surface #fff/#1d1d1b`,
  `--ink #1c1c1a/#ecebe6`, `--muted #5f5e59/#a3a29b`, `--line #e3e2dc/#33332f`, `--accent #1f5f8b/#7db4dc`,
  `--ok #2f6b3a/#8fcf98`, `--warn #8a5a00/#e5b45c`, `--bad #a4262c/#f08a8f` (stackline's values; the axe scan decides).
- **Status is a word first:** `On track` (●, `--ok`), `Due today` (◐, `--warn`), `Breached +N` (▲, `--bad`); the glyph is
  `aria-hidden`, the word is always in the DOM. Lead-time results: `Enough time`, `Needs rush`, `Not feasible`, each with
  the numbers behind it.
- **Numbers:** business days as integers, right-aligned, `tabular-nums`; completeness as "5 of 7 fields", never a percent.
- **Phone (390 px):** no sideways page scroll; tables stack into labelled rows below 640 px; inputs ≥ 44 px on touch.
- **Accessibility:** one `main`, one `h1`; navs labelled; every control labelled; visible 2 px focus ring; live intake
  results in an `aria-live="polite"` region. No inline `style=`, no web font, no CSS framework, no icons carrying meaning.
- Component classes use an `al-` prefix; element styles apply app-wide (template pages match; no template file edited).

## Order of work (failing test first, one commit per step)

| Step | What | Tests first |
|---|---|---|
| 3.0 | This plan, D-045 to D-062 | — |
| 3.1 | `explain.ts`: counted dates, age line, status words | `tests/assetline/explain.test.ts`: every PRD §7 E item's counted dates have the golden age; design rule 3's AL-101 line; weekend and holiday starts (A5, B6) |
| 3.2 | Store reads: viewer `Person`, board rows, closed items, one item | `tests/integration/assetline-store.test.ts`: board rows reproduce golden E through `boardView`; viewer by email; another org's code is not found |
| 3.3 | Actions and store writes (intake, brief, move) | `tests/integration/assetline-actions.test.ts`: each action's allowed path, its refusals with codes, and a cross-org refusal for each; INV-01..04 harness picks them up unchanged |
| 3.4 | Styles, frame, board page, org nav link | e2e (3.7) |
| 3.5 | Intake page and live client form | e2e (3.7) |
| 3.6 | Item detail page and move forms | e2e (3.7) |
| 3.7 | Demo seed links three people to the demo sign-ins (D-048); Playwright: the three screens on seeded data at 390 px, light and dark, axe scan; board values from `golden.json` E | `e2e/assetline.spec.ts` |
| 3.8 | `structure.test.ts` gains: no business-day arithmetic in the assetline pages (D-055) | itself |
| 3.9 | NEXT.md, README status, PR; stop | — |

## Exit criteria

1. Lint, typecheck, vitest, build, `foundation:drift`, `node --test` 64/64 green (locally where they can run; CI is the gate).
2. Each of the three actions has integration tests for its allowed path, its refusals and a cross-org refusal; the template's
   INV-01..04/22 harness passes over them.
3. The board read through the Phase 3 store and the engines reproduces `golden.json` E (9 items, E4 totals) in an
   integration test and on the page in Playwright.
4. Every displayed age has its counted dates (hover on the board, visible on item detail), and a test checks the dates
   agree with the engine's age for every E item.
5. Playwright: board, intake and item detail at 390 px in light and dark with no sideways scroll, and an axe scan reporting
   0 violations (or each listed).
6. Phase 1 engines and `golden.json` unchanged (`git diff phase-2 -- src/assetline` empty); no new migration.

## Open questions (defaults in force)

1. **As-of date for the demo board.** (a) `?asOf=` in the address, default today, shown in a banner (D-049). (b) A pinned
   date stored per org (needs a column, so a migration). **Default (a).**
2. **Moves dated before the current entry.** (a) Refused (D-050), so the seeded January 2027 board cannot be moved in real
   time before 2027-01-14. (b) Allowed, with history out of order. **Default (a).**
3. **Who submits intake.** (a) `requester` and `ops_lead` (D-051). (b) Any person. **Default (a).**
4. **Demo sign-ins.** (a) Rosa M. (ops lead) = `owner@acme.demo.test`, Imani K. (reviewer) = `admin@acme.demo.test`,
   Dev P. (producer) = `member@acme.demo.test` (D-048). (b) Keep `example.com` only (demo is read-only). **Default (a).**
5. **Rush request at intake.** (a) Not stored; the form shows the lead-time result and the ops lead chooses priority on
   accept (D-051). (b) A `rushRequested` column (migration). **Default (a).**
