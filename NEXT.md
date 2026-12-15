# NEXT — assetline

## 2026-12-15 — Independent pre-merge review of PRs #3 and #4 (scheduled run, branch `phase-2`)

PR #3 (Phase 0) and #2 (Phase 1) were merged into `main` by Shane at 21:53 UTC while this review ran; PR #4 now targets `main` and is ready for review. Review comments on #3 and #4 hold the findings. Fixes are new commits on `phase-2` (D-065 to D-071; numbered after `phase-3`'s D-064):
- `seed:assetline` refuses any non-local database (D-065); `.gitignore` `.env*.local` restored (D-066); CI `migrate diff` step now fails on an assetline table (D-067); store refuses stage/event drift (D-068); org-delete cascade test (D-069); D-042 wording (D-070).
- Left for Shane (D-071): cross-org parent references not stopped by the database; D-028; seed re-run drift; derived-name regex.
- Gate (local, PG 16.15, psql migration stand-in of D-022): see PR #4 review comment.

**You:**
- You: decide D-071 (1) — composite `(orgId, id)` foreign keys or a trigger — before merging PR #4; the migration is still unmerged, so it can change in place.
- You: `phase-3` will conflict with `phase-2` on `NEXT.md` and `DECISIONS.md` (both append at the top/end); keep both sides.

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
