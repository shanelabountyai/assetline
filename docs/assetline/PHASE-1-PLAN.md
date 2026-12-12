# assetline — Phase 1 plan: pure engines

**Goal:** every rule in PRD §6 as a pure function, every worked example in PRD §7 as a golden test. No database, no migrations, no UI, no network, no clock reads.

## Layout (template-independent, D-005)

| Path | Contents | PRD |
|---|---|---|
| `src/assetline/engine/policy.ts` | Stage/asset/priority types; SLA tables; demo holidays; revision limit; `slaFor`, `requiredLead` | §6.1–6.4 |
| `src/assetline/engine/calendar.ts` | `isBusinessDay`, `effectiveStart`, `businessDaysBetween`, `addBusinessDays` | R1–R3, R5 |
| `src/assetline/engine/sla.ts` | `stageAge`, `slaStatus`, `stageClock` | R4–R7, R14 |
| `src/assetline/engine/intake.ts` | `leadTimeCheck`, `briefCompleteness`, `cycleTime`, `lateBy` | R9, R10, R12 |
| `src/assetline/engine/review.ts` | `summarizeRounds` | R8 |
| `src/assetline/engine/bottleneck.ts` | `boardView` (totals, stage rows, reviewer rows, top bottleneck) | R11 |
| `src/assetline/engine/summary.ts` | `templateSummary`, `summarizeComments`, `fakeModel` | R13, §11 |
| `src/assetline/engine/transitions.ts` | `canTransition` with ordered reason codes | §6.6 |
| `src/assetline/fixtures/golden.json` | Hand-derived values for all 50 examples + §6.3 | §7 |
| `src/assetline/__tests__/golden.test.ts` | One test per worked example | AC1 |
| `src/assetline/__tests__/properties.test.ts` | Purity, non-negative days, data-driven policy, wording, transition order | AC2–AC6 |

## Rules for this phase

- Golden values come from the PRD, never from running the code. If code and fixture disagree, re-derive by hand; fix whichever is wrong and record it. Never edit a fixture to make a test pass without a D-row.
- Never delete, skip or weaken a test.
- No dependencies at runtime. Dev-only tools (TypeScript, @types/node) are installed in CI, not committed.

## Commands

```bash
node --test 'src/assetline/__tests__/*.test.ts'          # Node ≥ 22.18
npm i --no-save --prefix src/assetline typescript@5.8.3 @types/node@22.15.3
src/assetline/node_modules/.bin/tsc -p src/assetline/tsconfig.json
```

## Gate

`node --test` green, `tsc --noEmit` green, CI workflow `assetline-engine` green on PR #2. Template gate steps (`npm ci`, `lint`, `build`, `foundation:drift`) start in Phase 0.

## Stop

Stop at the Phase 1 gate. Phase 2 starts only after Shane reads the Decisions for Shane and Phase 0 is done.
