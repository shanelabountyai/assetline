# CLAUDE.md — assetline

assetline is a **Content Supply Chain Board** (brief → production → review rounds → publish) for an in-house marketing creative/content team. Portfolio build for Shane LaBounty. Synthetic data only.

## Read first
1. `NEXT.md` — where things stand and what is next.
2. `docs/assetline/PRD.md` — scope, rules (§6), worked examples (§7), Decisions for Shane (§14).
3. `docs/assetline/DECISIONS.md` — every call made so far (D-001…).
4. `docs/assetline/IMPLEMENTATION_PLAN.md`, `docs/assetline/PHASE-1-PLAN.md` and, from Phase 2, `docs/assetline/PHASE-2-PLAN.md`.

## Facts
- Port: **9600** (applied by `npm run new-project -- assetline 9600` in Phase 0, D-017).
- Template: `shanelabountyai/saas-foundation` tag v1.7.0 (commit 4938406), tree copy via `git archive`, no shared history. Remove `billing`; keep `notifications`, `sso`, `apikeys` unwired.
- Engines: `src/assetline/engine/` — pure, zero runtime deps, as-of date always passed in.
- Tests: `node --test 'src/assetline/__tests__/*.test.ts'` (engines); template gate: `npm ci`, `npm run lint`, `typecheck`, `test`, `build`, `foundation:drift`.
- Template-owned paths (`src/core/**`, `src/modules/**`, `prisma/schema/core.prisma` and the module schema files `prisma/schema/{notifications,sso,apikeys}.prisma` except back-relation lines ending `// app`, template migrations, `tests/invariants/**`, `scripts/foundation-*.ts`, `FOUNDATION_VERSION`, the template's security routes: login, demo, onboarding, account, settings, share (`src/app/s/[token]`), health (`src/app/api/health`), cron (`src/app/api/cron`), `src/proxy.ts`) are never edited; `npm run foundation:drift` must pass (D-044).

## Hard rules
- Never commit to or push `main`. Never force-push. Never merge. Draft PRs only.
- No deploys, hosting projects, env vars or secrets. `.env` and `.env*.local` stay ignored.
- No live external writes; no live model calls (fake model + template fallback only).
- Never delete, skip or weaken a test. Golden fixtures are derived by hand from the PRD.
- Honesty: no invented statistics, benchmarks or testimonials. Comparable tools (Adobe Workfront, Adobe GenStudio, Asana, Monday.com, Jira) are named only as comparable tools — no parity claims, no integrations.
- Every judgment call gets a numbered D-row in `docs/assetline/DECISIONS.md`.
