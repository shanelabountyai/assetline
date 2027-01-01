# NEXT — assetline

## 2026-12-30 — Independent pre-merge review of PR #9 (scheduled run, branch `phase-4`). **Needs Shane: `main` must be merged into `phase-4` first (two docs conflict).**

PR #8 merged on 2026-12-30 (`1293e22`), so the "merge #8 first" steps below are done. `main` now conflicts with this branch in `NEXT.md` and `docs/assetline/DECISIONS.md` only (both sides added text at the same place). The review run was told to merge `main` in only if it was conflict-free, so it did not. **While the conflict stands, GitHub runs no CI on this pull request.**

Reviewed `5ca67d2` with a fresh agent (diff, PR body, `CLAUDE.md`, PHASE-4-PLAN): **0 must-fix, 3 should-fix (2 fixed, 1 is the conflict), 5 nice.** Its own script gave the PRD's E1–E3 and churn J1 values. The assist has no provider SDK, key or network call.

- **Fixed:** `?asOf=` more than 5 years from today reads as today; `9998-01-01` hung the page for over 120 s (D-099, `tests/assetline/as-of.test.ts`). The fake model's text is used only for the facts it was written for (D-100, 3 tests in `assist.test.ts`). The churn note reads the limit from the policy.
- **Open, with options:** D-101 (reviewers grouped by name; the intake form's needed-by date has the same slow path on `main`; one sentence that inconsistent data could make false).
- **Gate, `phase-4` with the fixes / trial merge with `main` in a throwaway clone, not pushed** (client from the D-022 stub, PostgreSQL 16): `lint` 0 / 0 · `typecheck` 0 / 0 · `npm test` 487 / 500 passed, 26 skipped in each · `build` 0 / 0 · engine tests 78 / 78 · Playwright 20 / 20 passed · `foundation:drift` clean / not run. `npm ci` exits 1 at `prisma generate` (403, D-022).
- **Seen:** bottlenecks and item detail at 390 and 1280 px, before the fixes: no sideways scroll, axe 0 violations with the assist off.
- **Not verified:** CI on this head (it cannot run, above); Postgres 17; the RLS enforce leg; a screen reader.
- **You:** merge `main` into `phase-4`, keeping both sides of both files. These commands do it (tried on a clone):
  `git fetch origin && git switch phase-4 && git pull`, then
  `printf 'NEXT.md merge=union\ndocs/assetline/DECISIONS.md merge=union\n' >> .git/info/attributes`, then
  `git merge --no-edit origin/main && git push`. Afterwards delete those two lines from `.git/info/attributes`.
- **You:** when CI is green on that merge commit, merge PR #9 (it adds no migration).

## 2026-12-20 — Phase 4: bottleneck views and AI assist (unattended run, branch `phase-4`, draft PR → `main`)

**No migration, no Prisma schema change, no new dependency** (D-093). Plan: `docs/assetline/PHASE-4-PLAN.md`; decisions
**D-081 to D-097** (D-074 to D-080 live on open PR #8 and are skipped here, D-081). Ran on `claude-opus-5-5` (D-082).

**Built (4 of 4 Phase 4 items)**
- **Stage and reviewer bottleneck tables (R11)**: new page `/o/[org]/assetline/bottlenecks` (tab "Bottlenecks"), rank, items, breached, due today, days over SLA, total age; top-bottleneck sentence ("No bottleneck: …" when none). From the Phase 1 `boardView`, unchanged.
- **Revision-churn list (R8)**: same page; new pure engine function `revisionChurn` (`src/assetline/engine/churn.ts`); open items with ≥ 1 revision round, most first, then code; `Excess revisions` above the limit of 2.
- **Review-comment summary (R13)** on item detail, over all rounds, labelled "AI-assisted (fake model in demo)" or "Template summary". **AI on only when `AI_ENABLED=1`** (D-085); the only model is a fake returning fixture text (`src/app/assetline/fake-model.json`, keyed by org slug and item code, D-097); not routed through `withBudget` (D-087).
- **Brief-gap suggestion** on item detail while the brief is incomplete: new pure engine function `briefGapSuggestion` with the questions as data (`src/assetline/engine/briefgap.ts`), same fallback; labelled; sets nothing, no apply button (D-089).
- Store read `readChurn`; `src/app/assetline/assist.ts`; 3 CSS rules. Reading needs no product role (D-092).

**Exit criteria (PHASE-4-PLAN) — evidence**
| # | Criterion | Evidence |
|---|---|---|
| 1 | Gate green | table below; CI on the PR |
| 2 | J1–J4, K1–K8 engine tests; 64 Phase 1 tests still pass; `golden.json` unchanged | `node --test` 78/78 (64 + 14); `git diff origin/main -- src/assetline/fixtures` empty |
| 3 | Tables through the store reproduce golden E1–E3 | `assetline-store.test.ts` L1; on the page: `assetline-pages.test.ts` (rendered) and `e2e/assetline.spec.ts` |
| 4 | Every page's cross-org refusal | `tests/integration/assetline-pages.test.ts`: board, new, item, bottlenecks → `notFound()` for another org's member; item → `notFound()` for a code only in another org (mutation check: dropping `orgId` from `readItem` fails it) |
| 5 | Labels; flag off renders template; flag on tested with the fake only | `tests/assetline/assist.test.ts` (11), pages test, Playwright (server runs with `AI_ENABLED` unset) |
| 6 | 390 px light/dark, no sideways scroll, axe | Playwright now also covers bottlenecks and AL-102 item detail: axe **0 violations** (local) |
| 7 | No migration/schema/dependency; engine changes additive | `git diff origin/main --stat -- src/assetline/engine prisma package.json package-lock.json src/core src/modules tests/invariants`: only `briefgap.ts`, `churn.ts` (new) and 2 export lines in `index.ts` |

**Gate (local, Node 22.23.5, PostgreSQL 16.15 via the psql stand-in of D-022/D-095)** — before = `main` `5675679`, after = this branch's head before the NEXT.md commit (`eb69f33`)
| Command | Before | After |
|---|---|---|
| `npm ci` | exit 1: `prisma generate` 403 (`binaries.prisma.sh`); client generated with the local stub (D-022, not committed) | same |
| `npm run lint` | 0 (0 errors, 1 template warning) | 0 (same warning) |
| `npm run typecheck` | 0 | 0 |
| `npx vitest run` (what `npm test` runs, CI env names, RLS off) | 0: 51 files, 462 passed, 26 skipped | 0: 53 files, 481 passed, 26 skipped |
| `npm run build` | 0 | 0 |
| `npm run foundation:drift` | clean (modules removed: billing) | clean (modules removed: billing) |
| `node --test 'src/assetline/__tests__/*.test.ts'` | 64/64 | 78/78 |
| engine `tsc -p src/assetline/tsconfig.json` | — | 0 |
| `npx playwright test` (session Chromium, Playwright 1.63.0) | not run at base | 0: 20 passed (13 template + 7 assetline) |

Note: the first base vitest run failed 4 INV-34 export tests because the hand-built test database had no `_prisma_migrations` table; after adding it (as D-022 describes) base passed. Environment only, no code change.

**CI on draft PR #9:** Head `68f22c6`: `ci (off)` success (`prisma migrate deploy` on Postgres 17; gated `migrate diff` printed only the expected billing `DROP`s; vitest 53 files / 481 passed / 26 skipped; Playwright 20 passed), `modules-removed` success, `engine` success. A later head with only this NEXT.md/PR text update: see the checks tab.

**Reviewer:** fresh agent (diff + plan only): **0 MUST-FIX**, 2 SHOULD-FIX (both fixed), 4 NIT (2 fixed; `<th scope="row">` left for Phase 5; "Template suggestion" label extension recorded) — D-097.

**Not verified**
- Postgres 17 locally (16.15 here; CI uses 17). The RLS enforce leg was not run locally this time and is not in CI (repo variable `RLS_ENFORCE` unset).
- The `AI_ENABLED=1` path in a running app (unit and integration tests only; Playwright runs with the flag unset).
- A screen reader or a manual keyboard walk-through: the axe scan is a scan, not an audit.

**Open (defaults in force; PHASE-4-PLAN open questions 1–6)**
- Flag = `AI_ENABLED=1` only; churn = open items only; one summary per item; suggestion on item detail only; no comment writing; fake not through `withBudget`.

**Merge order with PR #8:** PR #8 (`d073-composite-fks`, migration) first, by Shane. Then merge `main` into `phase-4`: the two share only `NEXT.md` and `docs/assetline/DECISIONS.md` (both append-only; keep both sides, rows D-074–D-080 then D-081–D-097). Phase 4 adds no write, so PR #8's composite keys do not change any Phase 4 code; CI on the merged head is the check. Merging this PR first also works; then PR #8 takes the same two-file merge.

**You:**
- You: merge PR #8 first, then this PR after `main` is merged into `phase-4` and CI is green (no migration here, so merge-if-green may take it once PR #8 is in).
- You: try it: `npm run db:setup && npm run seed:assetline && npm run dev`, sign in at `/demo` as `owner@acme.demo.test`, open `/o/acme/assetline/bottlenecks?asOf=2027-01-14`; then `AI_ENABLED=1 npm run dev` and open `/o/acme/assetline/items/AL-107?asOf=2027-01-14` to see the fake model's labelled text.
- You: decide PHASE-4-PLAN open questions 1–6 (defaults stand otherwise), and say whether Phase 5 should include the my-queue view (D-094).
- You: set the repo variable `RLS_ENFORCE=1` if CI should run the RLS enforce leg.
## 2026-12-18 — D-073: composite (orgId, id) foreign keys (unattended run, branch `d073-composite-fks`, draft PR → `main`)

**Built** (decisions D-074 to D-080; no engine, fixture, SLA rule or score touched)
- `prisma/schema/assetline.prisma`: `Person` and `Item` are unique on `(orgId, id)`; all 9 relations to them (Item.requesterId, Item.producerId, Brief.itemId, ReviewRound.itemId, ReviewRound.reviewerId, ReviewComment.itemId, ReviewComment.reviewerId, StageEvent.itemId, StageEvent.actorId) are on `(orgId, <ref>)` → `(orgId, id)`, each with its old `onDelete`. `Brief` also gets `@@unique([orgId, itemId])` because Prisma's one-to-one rule asks for it (D-074). `Item.producer` validated as an optional composite relation, so no fallback was needed (D-077). `ReviewComment`'s `(itemId, round)` key is unchanged (D-075).
- `prisma/migrations/20261218000000_assetline_composite_fks/migration.sql` (new, by hand; the init migration is untouched): 3 unique indexes, 9 single-column keys dropped, 9 composite keys added.
- `tests/integration/assetline-composite-fks.test.ts` (new, written first): 9 cross-org cases (one per relation, each naming the constraint that must refuse it), 1 cross-org UPDATE of `Item.producerId`, 2 same-org cases. Before the schema change: 10 failed, 2 passed. After: 12 passed.
- `tests/assetline/structure.test.ts`: "is one migration" now pins the exact list of two and adds a 9-relation check (D-076). **This is the one existing test whose expectation changed.**
- `writes.ts`, `store.ts` and `seed.ts`: no change needed (D-078).

**Gate (cloud session, PostgreSQL 16.15, migrations applied with `psql`, D-080)**

| Command | Exit | Result |
|---|---|---|
| `npm ci` | 1 | `postinstall` `prisma generate`: `binaries.prisma.sh` 403; `node_modules/` installed; client generated with a local stub (not committed) |
| `npm run lint` | 0 | 0 errors, 1 warning (`src/app/org-hooks.ts` 8:39, same on `main`) |
| `npm run typecheck` | 0 | |
| `npx vitest run` (RLS off) | 0 | 52 files; 475 passed, 26 skipped (`main` before this branch: 51 files; 462 passed, 26 skipped) |
| `npx vitest run` (RLS enforce, `app_rw`) | 0 | 52 files; 500 passed, 1 skipped |
| `npm run build` | 0 | |
| `npm run foundation:drift` | 0 | `clean against v1.7.0 (modules removed: billing)` |
| `node --test 'src/assetline/__tests__/*.test.ts'` | 0 | 64 passed, 0 failed |
| `npx prisma validate` | 0 | `The schemas at prisma/schema are valid` |
| `npx prisma migrate deploy`, gated `prisma migrate diff` (D-067) | not run | no schema engine here; CI is the check |

Migration on existing data, locally: old schema + `seed:assetline` (5 people, 9 items, 9 briefs, 5 rounds, 2 comments, 23 stage events), then the new migration applied with no error and the seed re-ran. With one cross-org `producerId` planted first, it stopped with `23503` and rolled back (D-079).

**CI on the draft PR:** head `0a61c6e`: `ci (off)` success, `modules-removed` success, `engine` success. In `ci (off)` on Postgres 17: `prisma migrate deploy` applied `20261218000000_assetline_composite_fks` ("All migrations have been successfully applied"); the gated `migrate diff` printed only the billing `DROP`s and "assetline: no difference for the six assetline tables."; vitest 52 files / 475 passed / 26 skipped; Playwright 18 passed. This entry's own commit comes after that head: see the PR for its run.

**2026-12-24, review fix (D-098):** the independent review of PR #8 found the migration validated nothing when run by a table owner without `BYPASSRLS` (reproduced here: bad row kept, key marked valid). The migration now starts with `SET LOCAL row_security = off;`, pinned by `structure.test.ts`. Local re-run: lint 0 errors, typecheck 0, vitest 52 files / 475 passed / 26 skipped. CI on the new head: see the PR.

**Not verified**
- Locally, whether the hand-written SQL equals what Prisma derives from the schema (no schema engine here). CI's gated `migrate diff` step answered it: no difference (see CI above).
- Postgres 17 behaviour locally (16.15 here; CI runs 17).
- Playwright was not run locally (CI runs it).
- No hosted database exists for assetline as far as any run knows, so nothing was migrated anywhere but the local and CI test databases.

**You:**
- You: review `prisma/migrations/20261218000000_assetline_composite_fks/migration.sql` and the changed assertion in `tests/assetline/structure.test.ts` (D-076).
- You: merge the draft PR if you agree (it touches a migration, so no run merges it). assetline is not deployed anywhere; merging deploys nothing.
- You: before merging, on each local database as the owner or superuser, run the cross-org check query from the 2026-12-24 review comment on PR #8 and expect 0 rows.
- You: on your laptop after merging, `npm run db:migrate:test` and `npx prisma migrate deploy` for the dev database. Run them as the owner role (superuser or `BYPASSRLS`): a role without it is refused with "query would be affected by row-level security policy" (D-098).
- You: if a deploy stops with `23503`, a local row points across orgs (D-079): fix the row, run `npx prisma migrate resolve --rolled-back 20261218000000_assetline_composite_fks` (the next deploy stops with P3009 until you do), then deploy again.
- You: D-080 records that this run fetched the public `v1.7.0` tag of `saas-foundation` for `foundation:drift` although that repository is not attached to the task; attach it if you want that to be in scope.

## 2026-12-15 — Independent pre-merge review of PRs #3 and #4 (scheduled run, branch `phase-2`)

**State changed while this ran:** Shane merged #2 and #3 at 21:53 UTC, #4 (at `418d8bb`) and #5 shortly after. The review fixes below were pushed to `phase-2` after #4 merged, so **they are in no open PR**; `origin/main` is merged into `phase-2` (conflicts only in this file and DECISIONS.md, both sides kept). Review comments on #3 and #4 hold the findings (D-065 to D-072; numbered after Phase 3's D-064).
- Fixed on `phase-2`: `seed:assetline` refuses any non-local database (D-065); `.gitignore` `.env*.local` restored (D-066); CI `migrate diff` step fails on an assetline table (D-067); store refuses stage/event drift (D-068); org-delete cascade test (D-069); D-042 wording (D-070).
- Left for Shane (D-071, D-072): the database does not stop a child row pointing at another org's `Item`/`Person` (now needs a new migration); D-028; seed re-run drift; derived-name regex.
- `main` was red on `c89fc57` (after #2 + #3, before #4): `npm run typecheck` TS5097/TS2532 in `src/assetline/**`, and `foundation:check-modules`. Green again from `4424280` (#4 brings D-027/D-028).
- Local gate on `phase-2` with main merged: see the PR #4 review comment.

**You:**
- You: open a pull request `phase-2` → `main` for the review fixes (this run opens no PR). CI runs only on pull requests and `main`, so the fixes have not run in CI.
- You: decide D-071 (1): composite `(orgId, id)` foreign keys (new migration) or a trigger, or accept the template's app-layer `ref()` check.

## 2026-12-15 — Phase 3: intake form, board, item detail (unattended run, branch `phase-3`, draft PR #5 → `phase-2`)

**No new migration** (D-061). Plan: `docs/assetline/PHASE-3-PLAN.md` (with the design brief); decisions D-045 to D-064.

**Built**
- Routes under `/o/[org]/assetline`: the **board** (grouped by stage; age in business days with the counted dates on hover and for screen readers; SLA status as a word, `On track` / `Due today` / `Breached +N`; decided review rounds; closed items), **New request** (intake with live R12 completeness and R9 lead time from the Phase 1 engines, using the server's today), and **item detail** (current clock with every counted date, due date and status; brief with "N of 7 fields"; lead time at intake; review rounds with R8 counts; append-only stage history with the business days each stage took; cycle time and late-by once published; the moves the engine allows the viewer). `?asOf=YYYY-MM-DD` views any date; writes are always dated today (D-049, D-050).
- Server actions `submitIntake`, `updateBrief`, `moveItem` (template `orgAction`; product role from the org's `Person` with the signed-in email, D-047; every row id found in the caller's org first; the engine's `canTransition` decides each move, D-053; audit events in the same transaction).
- `src/app/assetline/explain.ts` (counted dates and words from engine primitives), store reads and writes, `src/app/assetline.css`, org nav "Board" link. Demo seed: Rosa M. / Imani K. / Dev P. are the `owner` / `admin` / `member` demo sign-ins (D-048).
- Dev dependency `@axe-core/playwright` 4.14.1 (D-057).

**Exit criteria (PHASE-3-PLAN) — evidence**
| # | Criterion | Evidence |
|---|---|---|
| 1 | Gate green | local table below; CI on PR #5 |
| 2 | Each action: allowed path, refusals, cross-org refusal; INV harness | `tests/integration/assetline-actions.test.ts` 14 tests (3 cross-org: one per action); `inv-01-04-22-actions` passes over the 3 new actions |
| 3 | Board reproduces golden E | `assetline-store.test.ts` (through `boardView`) and `e2e/assetline.spec.ts` (totals + each item's age and status word on the page) |
| 4 | Counted dates behind every age, tied to the engine | `tests/assetline/explain.test.ts` (count = golden age for all 9 E and 9 B examples) |
| 5 | 390 px light + dark, no sideways scroll, axe | `e2e/assetline.spec.ts`: 3 pages × 2 schemes, axe **0 violations** (local and CI) |
| 6 | Engines, goldens, migrations unchanged | `git diff origin/phase-2 -- src/assetline prisma` empty |

**Gate (local, Node 22.23.5, PostgreSQL 16.15 via the psql stand-in of D-022)** — before = `phase-2` `9878fb1`, after = `0d7d76c`
| Command | Before | After |
|---|---|---|
| `npm ci` | exit 1: `prisma generate` 403 (`binaries.prisma.sh`); client generated with the local stub (D-022) | same |
| `npm run lint` | 0 (0 errors, 1 template warning) | 0 (same warning) |
| `npm run typecheck` | 0 | 0 |
| `npx vitest run` (RLS off) | 0: 45 files, 397 passed, 26 skipped | 0: 48 files, 426 passed, 26 skipped |
| `npx vitest run` (RLS enforce, `app_rw`) | not re-run (Phase 2: 422 passed, 1 skipped) | 0: 48 files, 451 passed, 1 skipped |
| `npm run build` | 0 | 0 |
| `npm run foundation:drift` | clean | clean (modules removed: billing) |
| `node --test 'src/assetline/__tests__/*.test.ts'` | 64/64 | 64/64 |
| `npx playwright test` (Chromium 158 from the session) | not run at base | 0: 18 passed (13 template + 5 assetline) |

CI on PR #5 head `86ffdaf`: `ci (off)` success (vitest 48 files / 421 passed / 26 skipped; Playwright 18 passed; `migrate diff` prints only the expected billing DROPs), `modules-removed` success, `engine` success. Later heads: see the PR.

**Reviewer:** fresh agent, tenancy first: **0 MUST-FIX**, 7 SHOULD-FIX (6 fixed in D-064 with 5 tests; #7 was this NEXT.md), 13 NITs (5 fixed, the rest listed in the PR).

**Not verified**
- Postgres 17 locally (16.15 here; CI uses 17). The RLS enforce leg is not in this repo's CI (repo variable `RLS_ENFORCE` unset); it passed locally.
- A screen reader or a manual keyboard walk-through: the axe scan is a scan, not an audit.

**Open (defaults in force; PHASE-3-PLAN open questions 1–5)**
- As-of in the address vs a stored per-org date; moves before the stage entry refused (so the seeded January 2027 items can't be moved before 2027-01-14); who submits; demo sign-ins as people; rush request not stored.

**You:**
- You: merge order is #2 → #3 (Phase 0) → #4 (Phase 2, migrations: yours) → #5 (this, after #4).
- You: try it on a laptop: `npm run db:setup && npm run seed:assetline && npm run dev`, sign in at `/demo` as `owner@acme.demo.test` (Rosa M., ops lead), open `/o/acme/assetline?asOf=2027-01-14`.
- You: decide PHASE-3-PLAN open questions 1–5 (defaults stand otherwise) and the Phase 2 ones still open (D-028).
- You: set the repo variable `RLS_ENFORCE=1` if CI should run the RLS enforce leg.

## 2026-12-15 — Phase 2: schema and seed (unattended run, branch `phase-2`)

**Built** (plan: `docs/assetline/PHASE-2-PLAN.md`; decisions D-026 to D-040)
- `phase-2` cut from `phase-0`; `origin/phase-1` merged (normal merge, 0 conflicts, D-026). Root `tsconfig.json` allows `.ts` import specifiers (D-027); one type-only `!` in `engine/bottleneck.ts:78` for the template's `noUncheckedIndexedAccess` — emitted JavaScript unchanged (D-028, Shane may prefer another option).
- `prisma/schema/assetline.prisma`: `Person`, `Item`, `Brief`, `ReviewRound`, `ReviewComment`, `StageEvent`; every table has `orgId`; no derived column. `core.prisma`: 6 `// app` back-relation lines.
- One migration `20261215000000_assetline_init` (hand-written in Prisma's format, D-034): 6 tables, 14 `CHECK`s, append-only trigger on `StageEvent`, RLS for the 6 tables (template `policySql()` output). CI now prints `prisma migrate diff` after `migrate deploy`.
- Export entries and harness rows for the 6 tables. Store `src/app/assetline/store.ts` (`loadBoard`, read only).
- Seed `npm run seed:assetline` (`scripts/assetline/seed.ts`, data in `demo-data.ts`): template demo seed, then PRD §7 board E in demo org `acme`; idempotent; refuses a cloud database. Illustrative facts are labelled (D-036).
- Tests: `tests/assetline/structure.test.ts` (4), `tests/integration/assetline-seed.test.ts` (8). Expected board values read from `golden.json` E. `StageEvent` also refuses TRUNCATE outside test databases (D-043).

**Exit criteria — evidence (local, PostgreSQL 16.15, migrations via the psql stand-in of D-022)**
| Command | Exit | Result |
|---|---|---|
| `npm run lint` | 0 | 0 errors, 1 template warning |
| `npm run typecheck` | 0 | (19 × TS5097 + 2 × TS2532 before D-027/D-028) |
| `npx vitest run` (RLS off) | 0 | 45 files; 397 passed, 26 skipped (the RLS enforce-leg cases) |
| `npx vitest run` (RLS enforce, `app_rw` role as CI's template leg) | 0 | 45 files; 422 passed, 1 skipped |
| `npm run build` | 0 | |
| `npm run foundation:drift` | 0 | `clean against v1.7.0 (modules removed: billing)` |
| `node --test 'src/assetline/__tests__/*.test.ts'` | 0 | 64 tests, 64 pass |
| engine `tsc -p src/assetline/tsconfig.json` (TS 5.8.3) | 0 | |
| `tsx scripts/assetline/seed.ts` twice on a fresh local DB | 0, 0 | rows Person 5, Item 9, StageEvent 23, ReviewRound 5, ReviewComment 2 after both runs |
| Mutation checks: AL-106 review entry Jan 7 → Jan 8; store reading `Item.priority` | — | board-E test and R14 test each fail as they should (both restored) |
| `prisma migrate deploy` / `migrate diff` | not run | schema engine blocked here (D-022); CI runs both on Postgres 17 |

CI on draft PR #4, head `97e29ec`: `ci (off)` success — `prisma migrate deploy` applied `20261215000000_assetline_init` on Postgres 17; the printed `migrate diff` (migrated DB → schema) lists only `DROP` of `BillingAccount` and `StripeEvent` (expected, D-019) and nothing for the six assetline tables; vitest 45 files / 397 passed / 26 skipped; Playwright 13 passed. `modules-removed` success. `engine` (node --test + engine tsc) success.

**Reviewer findings:** fresh agent, 0 MUST-FIX; SHOULD-FIX 1, 2, 4, 5 fixed (D-043), 3 (placeholders) filled; NITs listed in PR #4.

**Not verified**
- That the hand-written migration matches what `prisma migrate dev` would generate — CI's printed `migrate diff` is the check; regenerate locally if it shows anything (You step).
- Postgres 17 locally (16.15 here). Playwright e2e (no browsers here; CI runs it).

**You:**
- You: retarget PR #2 to `main`; merge order #2 → #3 (Phase 0) → the Phase 2 PR. The Phase 2 PR touches migrations: you merge it.
- You: on a laptop, `npx prisma migrate diff --from-migrations prisma/migrations --to-schema prisma/schema --shadow-database-url <local>` should print nothing for the assetline tables (D-034).
- You: decide D-028 (keep the type-only `!`, or another option) and the Phase 2 Decisions for Shane in PHASE-2-PLAN.md (defaults in force).
- You: add port 9600 to `~/.claude/CLAUDE.md` if not done.

## 2026-12-15 — Phase 0: saas-foundation v1.7.0 clone (unattended run, branch `phase-0`)

**Built**
- `phase-0` cut from `main` `317b0a9`. Commits: v1.7.0 tree as copied (tag → `4938406`, 314 files, blob-identical, no shared history); `npm run new-project -- assetline 9600` (4 files); `billing` removed by `removeModule` (13 files, 607 deletions, same as stackline); kit README / NEXT / .gitignore restored (D-018); D-017 to D-025.
- `notifications`, `sso`, `apikeys` kept, unwired. Roles: template `owner/admin/member/scorekeeper` unchanged; assetline product role stays its own field (D-021).

**Exit criteria (IMPLEMENTATION_PLAN Phase 0 step 7) — evidence**
| Command | Exit | Result |
|---|---|---|
| `npm ci` | 1 | `prisma generate`: `binaries.prisma.sh` 403 from the agent proxy; `node_modules/` installed (D-022) |
| `prisma generate` with a local stub `PRISMA_SCHEMA_ENGINE_BINARY` | 0 | client generated locally, nothing committed (D-022) |
| `npm run lint` | 0 | 0 errors, 1 warning (template's `src/app/org-hooks.ts` unused `orgId`) |
| `npm run typecheck` | 0 | — |
| `prisma migrate deploy` | 1 | `Schema engine error` (stub engine); stand-in: 21 migrations applied with `psql` on PostgreSQL 16.15 |
| `npx vitest run` (what `npm test` runs, with CI's env names instead of `.env.test`; local PG 16) | 0 | 43 files passed; 385 tests passed, 20 skipped (the template's RLS enforce-leg cases, which skip unless `RLS_MODE=enforce`) |
| `npm run build` | 0 | Next.js production build |
| `npm run foundation:drift` | 0 | `clean against v1.7.0 (modules removed: billing)` |
| `git ls-files \| grep -iE "\.env\|secret\|credential\|\.pem$\|\.key$"` | — | `.env.example`, `src/core/auth/secret-box.ts`, `tests/invariants/inv-10-11-16-cron-secrets.test.ts` (template source only) |
| `npm run foundation:check-modules` | not run | no `rsync` in this session; CI job `modules-removed` runs it |
| Playwright e2e | not run | browsers not installed here; CI job `ci (off)` runs it |

CI on draft PR #3: heads `306ab32` and `01338a0` (review fixes) both green — `ci (off)` success (lint, typecheck, `prisma migrate deploy` on Postgres 17, vitest 43 files / 385 passed / 20 skipped, Playwright 13 passed), `modules-removed` success.

**Not verified**
- `prisma migrate deploy` on Postgres 17 and Playwright e2e locally (CI runs both).
- The port table in `~/.claude/CLAUDE.md` (not readable from the cloud).

**You:**
- You: retarget PR #2 (`phase-1`; its base `kickoff` was already merged into `main` by PR #1) to `main`.
- You: review the Phase 0 PR; merge order is #2 (phase-1) → Phase 0 → Phase 2.
- You: add `assetline → 9600` to the port table in `~/.claude/CLAUDE.md`.
- You: add assetline's row to the template's `CLONES.md` (in saas-foundation, not here; D-023).

## 2026-12-12 — Kickoff + Phase 1 (unattended run)

**Done**
- `main`: one empty base commit `79ab71e` (D-001).
- `kickoff`: PRD (50 hand-derived worked examples, 12 Decisions for Shane), CLAUDE.md, NEXT.md, DECISIONS (D-001–D-016), IMPLEMENTATION_PLAN, PHASE-1-PLAN, README with scope-honesty block, `.gitignore`.
- Independent recompute by a fresh sub-agent (PRD only): 50/50 match, 0 must-fixes, 8 should-fixes applied (D-011).
- `phase-1`: pure engines in `src/assetline/engine/`, golden fixtures, 64 tests, CI workflow `assetline-engine`.

**Gate results (this run)**
- `node --test 'src/assetline/__tests__/*.test.ts'` (Node v22.23.5): 64 tests, 64 pass, 0 fail.
- `tsc -p src/assetline/tsconfig.json` (TypeScript 5.8.3, strict, noEmit): exit 0.
- `npm ci`, `lint`, `build`, `foundation:drift`: **not run** — no template tree yet (Phase 0 blocked, D-002). CI on PR #2 is the gate of record.

**Blocked**
- Phase 0: `shanelabountyai/saas-foundation` (and `stackline` for reference) are not attached to this scheduled task (D-002).

**Next (in order)**
1. Shane: add port 9600 to `~/.claude/CLAUDE.md`.
2. Shane: read PRD §14 "Decisions for Shane" (12 items, defaults in force).
3. Shane: re-create the task with `saas-foundation` and `stackline` attached, then run Phase 0 per IMPLEMENTATION_PLAN.
4. Phase 2 (schema + seed) only after Phase 0 is green.
