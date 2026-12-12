# assetline

A **Content Supply Chain Board** for an in-house marketing creative/content team: every request from **brief → production → review rounds → publish**, aged in **business days** against a **per-stage SLA**, with **revision-round counts**, a **bottleneck view by stage and reviewer**, and a **request intake form** that checks brief completeness and lead time.

## Scope honesty

- **Portfolio demo, synthetic data only.** Every company, person and asset name is invented and was not checked against real names.
- **No real integrations.** assetline does not connect to Adobe Workfront, Adobe GenStudio, Asana, Monday.com, Jira or any DAM. Those are named only as comparable tools; no feature parity is claimed.
- **No statistics, benchmarks or testimonials.** SLA values are illustrative defaults, not industry benchmarks.
- **AI assist is off by default** and, when on, uses a fake model with a deterministic template fallback. No live model calls.
- **Status:** PRD and pure rule engines with tests exist. The app shell (template clone), database, UI and deploy do **not** exist yet.

## Where to look

- Product: [`docs/assetline/PRD.md`](docs/assetline/PRD.md) — includes 50 hand-derived worked examples.
- Decisions: [`docs/assetline/DECISIONS.md`](docs/assetline/DECISIONS.md)
- Plan: [`docs/assetline/IMPLEMENTATION_PLAN.md`](docs/assetline/IMPLEMENTATION_PLAN.md), [`docs/assetline/PHASE-1-PLAN.md`](docs/assetline/PHASE-1-PLAN.md)
- Status: [`NEXT.md`](NEXT.md)

## Run the engine tests (phase-1 branch)

```bash
node --test 'src/assetline/__tests__/*.test.ts'   # Node >= 22.18
```

Dev port (once the template is in place): **9600**.
