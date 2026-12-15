# NEXT — assetline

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
