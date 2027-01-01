# assetline — Implementation plan

Source of truth for scope: [PRD.md](./PRD.md). Decisions: [DECISIONS.md](./DECISIONS.md). Phase gate = every step green or explicitly recorded as unable to run, with CI as the gate of record.

## Branches

- `main` — one empty base commit only (D-001). Never commit or push here.
- `kickoff` — PRD + kickoff kit (+ Phase 0 once unblocked). PR #1 → `main`, draft.
- `phase-1` — cut from `kickoff`; pure engines + golden fixtures + tests. PR #2 → `kickoff`, draft.
- Later phases: `phase-N` cut from the previous phase branch; one draft PR each. Never force-push, never merge from an agent run.

## Phase 0 — Template clone (done 2026-12-15 on `phase-0`, D-017 to D-025; was blocked in the kickoff run, D-002)

Recipe to run once `shanelabountyai/saas-foundation` is in the task's repositories:

1. Tree copy, no shared history: `git -C <saas-foundation clone> archive v1.7.0 | tar -x -C <assetline>`; confirm the tag resolves to `4938406`.
2. `npm ci` then `npm run new-project -- assetline 9600`.
3. Remove `billing` with the template's documented removeModule recipe (read it from the template; do not improvise).
4. Leave `notifications`, `sso`, `apikeys` in the tree, unwired.
5. Keep `src/assetline/**`, `docs/assetline/**`, `.github/workflows/assetline-engine.yml` from this repo; on any path conflict, template wins and the assetline file moves (record a D-row).
6. Map template roles → assetline roles (Decision for Shane #10); record.
7. Gate: `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run foundation:drift`.
8. Compare this recipe with stackline's PR #1 / IMPLEMENTATION_PLAN / DECISIONS D-001–D-013 and record any difference.

## Phase 1 — Pure engines (this run)

See [PHASE-1-PLAN.md](./PHASE-1-PLAN.md). No database writes, no migrations, no UI.

## Phase 2 — Schema and seed (built 2026-12-15 on `phase-2`; plan [PHASE-2-PLAN.md](./PHASE-2-PLAN.md), D-026 to D-040)

Prisma models from PRD §5 (`Item`, `Brief`, `ReviewRound`, `ReviewComment`, `StageEvent`), synthetic seed reproducing the PRD §7 E board, migrations reviewed by Shane before any deploy.

## Phase 3 — Intake form, board, item detail (built 2026-12-15 on `phase-3`; plan [PHASE-3-PLAN.md](./PHASE-3-PLAN.md), D-045 to D-064)

Intake form with live lead-time (R9) and completeness (R12) results; board grouped by stage with SLA status words; item detail with stage history and the counted dates behind each age (design rule 3).

## Phase 4 — Bottleneck views and AI assist (built 2026-12-20 on `phase-4`; plan [PHASE-4-PLAN.md](./PHASE-4-PLAN.md), D-081 to D-097)

Stage and reviewer bottleneck tables (R11); revision-churn list (R8); review-comment summary wired to the template's AI flag with the fake model; brief-gap suggestion with the same fallback pattern.

## Phase 5 — Polish

Accessibility pass (WCAG 2.1 AA), empty states, demo script, README screenshots, scope-honesty review.
