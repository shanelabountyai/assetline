# assetline

> Cloned from saas-foundation v1.7.0. Port 9600. Upgrade with `npm run foundation:status`; template-owned paths are listed in the template's plan §3.2.

A **Content Supply Chain Board** for an in-house marketing creative/content team: every request from **brief → production → review rounds → publish**, aged in **business days** against a **per-stage SLA**, with **revision-round counts**, a **bottleneck view by stage and reviewer**, and a **request intake form** that checks brief completeness and lead time.

## Scope honesty

- **Portfolio demo, synthetic data only.** Every company, person and asset name is invented and was not checked against real names.
- **No real integrations.** assetline does not connect to Adobe Workfront, Adobe GenStudio, Asana, Monday.com, Jira or any DAM. Those are named only as comparable tools; no feature parity is claimed.
- **No statistics, benchmarks or testimonials.** SLA values are illustrative defaults, not industry benchmarks.
- **AI assist is off by default** and, when on, uses a fake model with a deterministic template fallback. No live model calls.
- **Not deployed.** No hosting project, domain, environment values or secrets exist for assetline.
- **Status:** PRD, pure rule engines with tests, the saas-foundation v1.7.0 app shell (`billing` removed), assetline's database schema with a synthetic demo seed (branch `phase-2`), the intake form, board and item detail (branch `phase-3`), and the bottleneck views with a fake-model assist that is off by default (branch `phase-4`) exist. Polish and the accessibility pass are Phase 5.

## Where to look

- Product: [`docs/assetline/PRD.md`](docs/assetline/PRD.md) — includes 50 hand-derived worked examples.
- Decisions: [`docs/assetline/DECISIONS.md`](docs/assetline/DECISIONS.md)
- Plan: [`docs/assetline/IMPLEMENTATION_PLAN.md`](docs/assetline/IMPLEMENTATION_PLAN.md), [`docs/assetline/PHASE-1-PLAN.md`](docs/assetline/PHASE-1-PLAN.md)
- Status: [`NEXT.md`](NEXT.md)

## Run the engine tests (phase-1 branch)

```bash
node --test 'src/assetline/__tests__/*.test.ts'   # Node >= 22.18
```

## Template commands (from saas-foundation v1.7.0)

```bash
npm ci
npm run lint && npm run typecheck && npm test && npm run build
npm run foundation:drift          # template-owned paths unchanged except the billing removal
npm run db:setup && npm run seed:assetline && npm run dev   # local Postgres 17; http://localhost:9600/demo, then /o/acme/assetline?asOf=2027-01-14
                                                            # seed:assetline runs seed:demo first, then PRD §7 board E
```

The template's own documentation (spec, changelog, clone registry) is kept as copied: `FOUNDATION_SPEC.md`, `CHANGELOG.md`, `CLONES.md`, `IMPLEMENTATION_PLAN.md` (the template's plan; assetline's is under `docs/assetline/`).

Dev port: **9600**.
