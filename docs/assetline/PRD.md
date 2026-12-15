# assetline — Product Requirements Document

**Product:** assetline, a Content Supply Chain Board
**Owner:** Shane LaBounty
**Status:** Kickoff draft, 2026-12-12 (written unattended; every judgment call is a D-row in [DECISIONS.md](./DECISIONS.md) or a "Decision for Shane" in §14)
**Data:** synthetic only. Every company, person and asset name in this document is invented. Names were not searched, so they are **not verified** to be free of real-world matches (see §13).

---

## At a glance

| | |
|---|---|
| **Who it's for** | An in-house marketing creative/content team: the people who ask for assets (requesters), make them (producers), sign them off (reviewers/approvers) and run the queue (the ops lead). The portfolio audience is hiring managers for Creative Ops / Content Ops / marketing-ops leadership roles, and Lab Intelligence prospects. |
| **What it does** | One board that tracks every content request from **brief → production → review (rounds) → publish**, ages each item in **business days** against a **per-stage SLA**, counts **revision rounds**, and shows **where work is stuck** — by stage and by reviewer. |
| **What was decided** | Four working stages plus two end states; SLAs, asset types, holidays and the revision limit are **data**, not code; one reviewer per review round; weekend/holiday submissions start the clock on the next business day; bottlenecks rank by business days over SLA. |
| **What was left out** | Real integrations (no Adobe Workfront, Adobe GenStudio, Asana, Jira or DAM connection), file storage/proofing, multi-approver parallel review, time tracking, capacity planning, billing. Comparable tools are named only as comparable tools; no parity is claimed. |
| **The complete journey** | A requester fills the **intake form** → the form checks brief completeness and **lead time** against the SLAs (ok / needs rush / not feasible) → the ops lead accepts the brief into **production** → the producer sends it to **review** with a named reviewer → the reviewer **approves** or **requests changes** (a revision round; the review clock restarts on resubmission) → approved items go to **publish** → marked **published**, and the item's **cycle time** and on-time result are recorded. |
| **Why someone comes back in week three** | By week three the board has history. The ops lead opens the **bottleneck view** on Monday and sees which stage and which reviewer hold the most business days over SLA, which items are on their third revision round, and which incoming requests cannot make their dates — the questions a weekly content-ops stand-up actually asks. |
| **Design** | A dense, calm operations board: one row per item, stage columns, SLA status as a word plus a colour (never colour alone), numbers right-aligned, business-day ages shown as integers. Built on the saas-foundation template's UI kit (Phase 0, pending — see D-002). |

---

## 1. Problem

Content teams take requests from many places, produce assets in several formats, and route them through review rounds that are hard to see from the outside. When a launch slips, the usual questions are: *where is it, how long has it been there, who is it waiting on, and how many rounds has it been through?* assetline answers those four questions from one board, with rules that are written down as data so anyone can check the arithmetic.

This is a portfolio build. It backs up a content-supply-chain interview story; it does not claim results for any real team. No statistics, benchmarks or customer outcomes appear in this document.

## 2. Personas

| Persona | Product role | What they need from assetline |
|---|---|---|
| **Requester** (e.g. a field or product marketer) | `requester` | Submit a request through one form; see at once whether the date is realistic; see where their item is without chasing anyone. |
| **Producer** (designer, writer, video editor) | `producer` | A clear queue of what to make next and what is due; send work to a named reviewer. |
| **Reviewer / approver** (brand, legal, product owner) | `reviewer` | Only the items waiting on them; a fast way to approve or request changes; a summary of comments when a round has many. |
| **Ops lead** (content ops / creative ops manager) | `ops_lead` | Triage intake; see bottlenecks by stage and reviewer; see revision churn; hold the team to SLAs that everyone can read. |

Template role mapping is **not verified** (the template could not be read in this run — D-002). Default in force: product roles live in an assetline-owned role field; mapping to the template's roles is Decision for Shane #10.

## 3. Vocabulary

| Term | Meaning |
|---|---|
| **Item** | One content request and the asset it produces. ID format `AL-###`. |
| **Stage** | Where an item is: `brief`, `production`, `review`, `publish`. |
| **End state** | `published` or `cancelled`. Items in an end state are **closed**; all others are **open**. |
| **Asset type** | `social_post`, `email`, `display_banner_set`, `landing_page`, `video_short`. |
| **Priority** | `standard` or `rush`. Rush uses the shorter SLA table. |
| **Business day** | Monday–Friday, excluding dates on the company holiday calendar. |
| **Effective start** | The date a clock starts: the entry date if it is a business day, otherwise the next business day. |
| **Age** | Business days an item has spent in its current stage, counted from its effective start to the as-of date. |
| **SLA** | The number of business days a stage is allowed to take, from the SLA table (§6). |
| **Due date** | The business day on which age equals the SLA. |
| **SLA status** | `on_track` (age < SLA), `due_today` (age = SLA), `breached` (age > SLA). |
| **Days over** | For a breached item, age − SLA. Zero otherwise. |
| **Review round** | One pass through `review` that ends in `approved` or `changes_requested`. |
| **Revision round** | A review round that ended in `changes_requested`. |
| **Lead time** | Business days between a request's effective submission date and its needed-by date. |
| **Required lead** | Brief SLA + production SLA (for the asset type) + one review round SLA + publish SLA. |
| **Cycle time** | Business days from effective submission to the published date. |
| **Bottleneck** | The stage (or reviewer) with the most total days over SLA among open items. |

## 4. Design rules

1. **Status is a word first.** Every SLA status shows its label (`On track`, `Due today`, `Breached +N`); colour is secondary and never the only signal.
2. **Integers only for business days.** No fractional days anywhere in the UI or engines.
3. **Show the rule next to the number.** Hovering an age shows "entered Jan 11 → 3 business days (Jan 12, 13, 14)".
4. **No invented precision.** No percentages that the data cannot support; completeness is shown as "5 of 7 fields".
5. **Dense, not cramped.** One row per item; stage, asset type, priority, owner, age, SLA status, rounds.
6. **Accessible by default.** WCAG 2.1 AA contrast, keyboard-reachable actions, visible focus.
7. **AI is labelled.** Any AI-assisted text shows "AI-assisted (fake model in demo)" or "Template summary"; AI is off unless the template's AI flag is on.

## 5. Data model (Phase 2+; Phase 1 has no database)

| Entity | Key fields |
|---|---|
| `Item` | `id` (AL-###), `title`, `assetType`, `channel`, `priority`, `requesterId`, `producerId?`, `stage` or end state, `stageEnteredOn` (date), `submittedOn` (date), `neededBy` (date), `publishedOn?` (date) |
| `Brief` | `itemId`, `audience`, `keyMessage`, `mandatories?`, `references?` |
| `ReviewRound` | `itemId`, `round` (1..n), `reviewerId`, `enteredOn`, `outcome?` (`approved` / `changes_requested`), `decidedOn?` |
| `ReviewComment` | `itemId`, `round`, `reviewerId`, `tag` (`copy`, `brand`, `legal`, `visual`, `data`), `body` |
| `StageEvent` | `itemId`, `fromStage`, `toStage`, `on` (date), `actorId` — append-only history |
| `SlaPolicy` | data file (§6), versioned with the code |
| `HolidayCalendar` | list of ISO dates, company-defined |

All dates are **date-only ISO strings** (`YYYY-MM-DD`) in one company time zone (Decision for Shane #11). Engines never read the clock; the as-of date is always passed in.

## 6. SLA and business-day rules (as data)

### 6.1 Stage SLAs (business days)

| Stage | Standard | Rush |
|---|---|---|
| `brief` | 2 | 1 |
| `production` | by asset type (6.2) | by asset type (6.2) |
| `review` (per round) | 2 | 1 |
| `publish` | 1 | 1 |

### 6.2 Production SLA by asset type (business days)

| Asset type | Standard | Rush |
|---|---|---|
| `social_post` | 3 | 2 |
| `email` | 4 | 2 |
| `display_banner_set` | 5 | 3 |
| `landing_page` | 8 | 5 |
| `video_short` | 10 | 6 |

These values are **illustrative defaults chosen for the demo**, not industry benchmarks (Decision for Shane #2).

### 6.3 Required lead (brief + production + one review round + publish)

| Asset type | Standard | Rush |
|---|---|---|
| `social_post` | 2+3+2+1 = **8** | 1+2+1+1 = **5** |
| `email` | 2+4+2+1 = **9** | 1+2+1+1 = **5** |
| `display_banner_set` | 2+5+2+1 = **10** | 1+3+1+1 = **6** |
| `landing_page` | 2+8+2+1 = **13** | 1+5+1+1 = **8** |
| `video_short` | 2+10+2+1 = **15** | 1+6+1+1 = **9** |

### 6.4 Holiday calendar (demo data)

`2027-01-01` (Friday) and `2027-01-18` (Monday). Company-defined demo dates; no claim is made about any jurisdiction's public holidays.

### 6.5 Rules

- **R1 Business day:** weekday Monday–Friday and not on the holiday calendar.
- **R2 Effective start:** the date itself if a business day, otherwise the next business day.
- **R3 Business days between (a, b):** the count of business days *d* with a < d ≤ b. If b ≤ a the result is 0 (never negative).
- **R4 Age:** business days between (effective start of the stage entry date, as-of date).
- **R5 Due date:** start at the effective start and step forward *SLA* business days.
- **R6 SLA status:** age < SLA → `on_track`; age = SLA → `due_today`; age > SLA → `breached`, days over = age − SLA.
- **R7 Review clock:** each review round has its own clock; re-entering `review` restarts age at the new entry date.
- **R8 Revision rounds:** count of review rounds with outcome `changes_requested`. **Revision limit = 2**; more than 2 sets the `excess_revisions` flag. **First-pass approval** = round 1's outcome is `approved`.
- **R9 Lead-time check:** available = business days between (effective submission date, needed-by). The needed-by date is used as entered (R2 is not applied to it; R3 already ignores non-business days). available ≥ standard required lead → `ok`; else available ≥ rush required lead → `needs_rush`; else `not_feasible`.
- **R10 Cycle time:** business days between (effective submission date, published date). **Late by** = business days between (needed-by, published date); 0 means on time.
- **R11 Bottleneck rank (stages and reviewers):** sort by total days over desc, then breached count desc, then total age desc, then stage order (`brief`, `production`, `review`, `publish`) or reviewer name A→Z. A reviewer's row counts only open items **currently in `review`** assigned to that reviewer. The **top bottleneck** is the first row if its total days over is > 0; otherwise there is **no bottleneck** (none).
- **R12 Brief completeness:** required fields `title`, `assetType`, `channel`, `audience`, `keyMessage`, `neededBy`, `requester`. A field that is missing, empty, or whitespace only is missing. Complete = all 7 present. Missing fields are listed in that order.
- **R13 Comment summary fallback:** "`N` comment(s) from `M` reviewer(s): `tag` `count`, `tag` `count`." — `M` is the number of distinct reviewers; "comment"/"reviewer" are singular when the count is 1 and plural otherwise; tags sorted by count desc, then tag A→Z, joined by ", "; the text ends with a period. With zero comments the text is "No review comments.". Used whenever AI is off or the model call fails.
- **R14 Priority is fixed per stage entry:** the SLA for a stage uses the item's priority at the moment it entered that stage; a priority change applies from the next stage entry.

### 6.6 Transitions and who may make them

| From → To | Allowed roles | Guard |
|---|---|---|
| `brief` → `production` | `ops_lead` | brief complete (R12) |
| `production` → `review` | `producer`, `ops_lead` | reviewer assigned |
| `review` → `production` (changes requested) | the assigned `reviewer` | — |
| `review` → `publish` (approved) | the assigned `reviewer` | — |
| `publish` → `published` | `producer`, `ops_lead` | — |
| any open → `cancelled` | `ops_lead`; or the item's own `requester` while in `brief` | — |

Anything else is denied with a reason code: `role_not_allowed`, `not_assigned_reviewer`, `brief_incomplete`, `no_reviewer_assigned`, `invalid_transition`, `not_own_item`.

**Check order (first failure wins):** (1) `invalid_transition` — the from → to pair is not in the table (from an end state, every move is invalid); (2) `role_not_allowed` — the actor's role is not listed for that row (for the two `review` rows the only listed role is `reviewer`; for cancel, a `requester` outside `brief` is `role_not_allowed`); (3) `not_assigned_reviewer` / `not_own_item` — the actor has the role but is not the assigned reviewer / not the item's requester; (4) guards — `brief_incomplete`, `no_reviewer_assigned`.

## 7. Worked examples (derived by hand)

Calendar used throughout (January 2027): Jan 1 is a Friday and a company holiday; Jan 18 (Monday) is a company holiday. Business days in January 2027: 4–8, 11–15, 19–22, 25–29. February 2027 starts Monday Feb 1. December 31 2026 is a Thursday.

### A. Business-day arithmetic

| # | Input | Working | Result |
|---|---|---|---|
| A1 | Is 2027-01-01 a business day? | Friday, but on holiday calendar | **No** |
| A2 | Is 2027-01-09 a business day? | Saturday | **No** |
| A3 | Effective start of 2027-01-09 (Sat) | Sat → Sun 10 → Mon 11 (business) | **2027-01-11** |
| A4 | Effective start of 2027-01-15 (Fri) | Already a business day | **2027-01-15** |
| A5 | Effective start of 2027-01-17 (Sun) | Sun → Mon 18 (holiday) → Tue 19 | **2027-01-19** |
| A6 | Business days between (Jan 8, Jan 11) | candidates 9 Sat, 10 Sun, 11 Mon → only 11 | **1** |
| A7 | Business days between (Jan 15, Jan 19) | 16 Sat, 17 Sun, 18 holiday, 19 Tue → only 19 | **1** |
| A8 | Business days between (Jan 4, Jan 29) | 5–8 (4) + 11–15 (5) + 19–22 (4) + 25–29 (5) | **18** |
| A9 | Add 3 business days to Jan 14 (Thu) | 15 (1), [16, 17, 18 skipped], 19 (2), 20 (3) | **2027-01-20** |
| A10 | Add 2 business days to Jan 2 (Sat) | effective start Jan 4; 5 (1), 6 (2) | **2027-01-06** |
| A11 | Business days between (Jan 20, Jan 20) and (Jan 20, Jan 15) | b ≤ a in both | **0** and **0** |

### B. SLA status

| # | Stage / SLA | Entered | As of | Working | Age | Status |
|---|---|---|---|---|---|---|
| B1 | brief, standard (2) | Mon Jan 4 | Jan 5 | (4, 5] = {5}; due = Jan 6 | 1 | **on_track**, due 2027-01-06 |
| B2 | brief, standard (2) | Mon Jan 4 | Jan 6 | {5, 6} | 2 | **due_today** |
| B3 | brief, standard (2) | Mon Jan 4 | Jan 8 | {5, 6, 7, 8} | 4 | **breached**, +2 |
| B4 | production, display_banner_set standard (5) | Wed Jan 13 | Jan 19 | {14, 15, 19}; due = 14,15,19,20,21 → Jan 21 | 3 | **on_track**, due 2027-01-21 |
| B5 | production, video_short rush (6) | Fri Jan 22 | Tue Feb 2 | {25, 26, 27, 28, 29, Feb 1, Feb 2}; due = Feb 1 | 7 | **breached**, +1, due 2027-02-01 |
| B6 | review, standard (2) | Sat Jan 16 | Jan 19 | effective start Tue Jan 19 (Sat→Sun→holiday→Tue); (19, 19] empty | 0 | **on_track**, due 2027-01-21 |
| B7 | review, standard (2) | Sat Jan 16 | Jan 21 | effective start Jan 19; {20, 21} | 2 | **due_today** |
| B8 | publish (1) | Thu Dec 31 2026 | Mon Jan 4 | {Jan 1 holiday ✗, 2 ✗, 3 ✗, 4 ✓} | 1 | **due_today** |
| B9 | review, rush (1) | Thu Jan 7 | Mon Jan 11 | {8, 11} | 2 | **breached**, +1 |

### C. Intake lead-time check (R9)

| # | Asset / submitted / needed by | Available | Std / rush required | Result |
|---|---|---|---|---|
| C1 | social_post / Mon Jan 4 / Fri Jan 15 | (4, 15] = 5–8 (4) + 11–15 (5) = 9 | 8 / 5 | **ok** (9 ≥ 8) |
| C2 | landing_page / Jan 4 / Jan 15 | 9 | 13 / 8 | **needs_rush** (9 < 13, 9 ≥ 8) |
| C3 | video_short / Jan 4 / Jan 15 | 9 | 15 / 9 | **needs_rush** (9 ≥ 9) |
| C4 | video_short / Jan 4 / Thu Jan 14 | 4 + 4 = 8 | 15 / 9 | **not_feasible** (8 < 9) |
| C5 | email / Sat Jan 16 / Fri Jan 29 | effective start Jan 19; (19, 29] = 20–22 (3) + 25–29 (5) = 8 | 9 / 5 | **needs_rush** |
| C6 | display_banner_set / Wed Jan 6 / Wed Jan 20 | {7, 8} + 11–15 (5) + {19, 20} = 9 | 10 / 6 | **needs_rush** |
| C7 | social_post / Jan 20 / Jan 19 | needed-by before submission → 0 | 8 / 5 | **not_feasible** |

### D. Review and revision rounds

| # | Review outcomes so far | Working | Result |
|---|---|---|---|
| D1 | changes_requested, approved | 1 revision; 2 rounds | revisions **1**, rounds **2**, no flag, first-pass approval **no** |
| D2 | changes_requested ×3 | 3 > limit 2 | revisions **3**, rounds **3**, flag **excess_revisions** |
| D3 | approved | no revisions | revisions **0**, rounds **1**, first-pass approval **yes** |
| D4 | changes_requested, changes_requested, approved | 2 is not > 2 | revisions **2**, rounds **3**, **no flag** |
| D5 | Round 1 entered review Tue Jan 5, changes requested Jan 6; round 2 re-entered review Mon Jan 11; as of Wed Jan 13 (standard, SLA 2) | clock restarts at Jan 11 (R7); {12, 13} | age **2**, **due_today** |

### E. Bottleneck view — demo board as of Thursday 2027-01-14

All items standard unless marked rush. Reviewers are invented names.

| Item | Stage | Asset / SLA | Entered | Age working | Age | Status |
|---|---|---|---|---|---|---|
| AL-101 | brief | — / 2 | Mon Jan 11 | {12, 13, 14} | 3 | breached +1 |
| AL-102 | brief | — / 2 | Wed Jan 13 | {14} | 1 | on_track |
| AL-103 | production | social_post / 3 | Fri Jan 8 | {11, 12, 13, 14} | 4 | breached +1 |
| AL-104 | production | landing_page / 8 | Tue Jan 5 | {6, 7, 8, 11, 12, 13, 14} | 7 | on_track |
| AL-105 | production | email **rush** / 2 | Tue Jan 12 | {13, 14} | 2 | due_today |
| AL-106 | review (Imani K.) | — / 2 | Thu Jan 7 | {8, 11, 12, 13, 14} | 5 | breached +3 |
| AL-107 | review (Imani K.) | — / 2 | Tue Jan 12 | {13, 14} | 2 | due_today |
| AL-108 | review (Theo B.) | — / 2 | Wed Jan 13 | {14} | 1 | on_track |
| AL-109 | publish | — / 1 | Thu Jan 14 | none | 0 | on_track |

| # | Question | Working | Result |
|---|---|---|---|
| E1 | Stage table | brief: 2 items, 1 breached, days over 1, total age 3+1=4 · production: 3 items, 1 breached, days over 1, total age 4+7+2=13, 1 due today · review: 3 items, 1 breached, days over 3, total age 5+2+1=8, 1 due today · publish: 1 item, 0 breached, 0, 0 | as worked |
| E2 | Stage ranking (R11) | days over: review 3 > brief 1 = production 1 > publish 0; tie brief/production on breached (1 = 1), broken by total age 13 > 4 | **review, production, brief, publish**; top bottleneck **review** |
| E3 | Reviewer table | Imani K.: 2 items (AL-106, AL-107), 1 breached, days over 3, total age 7 · Theo B.: 1 item, 0 breached, 0, total age 1 | **Imani K.** ranks first |
| E4 | Board totals | breached {101, 103, 106} = 3; due today {105, 107} = 2; on track {102, 104, 108, 109} = 4; 3 + 2 + 4 = 9 | **9 open: 3 breached, 2 due today, 4 on track** |

### F. Cycle time and on-time

| # | Dates | Working | Result |
|---|---|---|---|
| F1 | submitted Mon Jan 4, published Fri Jan 15 | 5–8 (4) + 11–15 (5) | cycle **9** |
| F2 | submitted Sat Jan 2, published Fri Jan 8 | effective start Jan 4; {5, 6, 7, 8} | cycle **4** |
| F3 | submitted Thu Jan 14, published Fri Jan 22 | {15, 19, 20, 21, 22} (18 is a holiday) | cycle **5** |
| F4 | published Fri Jan 15, needed by Thu Jan 14 | business days between (14, 15] = {15} | late by **1** |

### G. Brief completeness (R12)

| # | Brief | Result |
|---|---|---|
| G1 | all 7 required fields filled | **complete**, 7 of 7 |
| G2 | `audience` and `keyMessage` missing | **incomplete**, 5 of 7, missing `audience`, `keyMessage` |
| G3 | `keyMessage` = "   " (spaces only), others filled | **incomplete**, 6 of 7, missing `keyMessage` |

### H. Review comment summary (R13)

Comments: 3 comments — Imani K. tagged `copy`, Imani K. tagged `legal`, Theo B. tagged `copy`.

| # | AI flag / model | Result |
|---|---|---|
| H1 | AI off | source **template**: "3 comments from 2 reviewers: copy 2, legal 1." (distinct reviewers Imani K., Theo B. = 2; copy 2 before legal 1) |
| H2 | AI on, fake model returns "FAKE SUMMARY" | source **model**: "FAKE SUMMARY" |
| H3 | AI on, model throws | source **template**, same text as H1 |

### I. Transition guards (§6.6)

| # | Actor / attempt | Result |
|---|---|---|
| I1 | requester moves own item `brief` → `production` | **denied**, `role_not_allowed` |
| I2 | ops_lead moves `brief` → `production`, brief missing `audience` | **denied**, `brief_incomplete` |
| I3 | reviewer Theo B. approves an item assigned to Imani K. | **denied**, `not_assigned_reviewer` |
| I4 | reviewer Imani K. approves her assigned item | **allowed**, to `publish` |

**Count:** A 11 + B 9 + C 7 + D 5 + E 4 + F 4 + G 3 + H 3 + I 4 = **50 worked examples**.

### Independent recompute

A fresh sub-agent that saw only this PRD recomputed all 50 examples and the §6.3 table: **50/50 match, no must-fixes**. Its eight should-fixes (first-pass rule, R13 wording, denial precedence, reviewer scope, priority changes, F header, needed-by normalisation, no-bottleneck case) were applied as R8, R9, R11, R13, R14, §6.6 check order and the F header (D-011).

## 8. Acceptance criteria

**Phase 1 (pure engines — this run):**
- AC1 Every worked example in §7 exists as a golden fixture and passes as a test.
- AC2 Engines are pure: no clock reads, no I/O, no database, no network; the as-of date is an argument.
- AC3 SLA table, asset types, holiday calendar and revision limit are loaded from one data module; changing a value changes results without code edits.
- AC4 Business-day functions never return negative numbers and treat weekends and holidays identically.
- AC5 The AI summary path uses an injected model interface; tests use only a fake model; any model failure falls back to the template summary.
- AC6 Transition guard returns a reason code for every denial.

**Later phases (not in this run):**
- AC7 Intake form shows lead-time result and missing brief fields before submit.
- AC8 Board, item detail, bottleneck (stage + reviewer) and my-queue views render from seeded synthetic data.
- AC9 Every displayed age can be explained on hover with the counted dates.
- AC10 Demo seed uses invented names only; README carries the scope-honesty block.

## 9. Phases

| Phase | Scope | Status |
|---|---|---|
| 0 | Tree copy of saas-foundation v1.7.0, `new-project assetline 9600`, remove `billing`, keep notifications/sso/apikeys unwired | **Blocked in the kickoff run** (D-002); done 2026-12-15 on branch `phase-0` (D-017 to D-025) |
| 1 | Pure engines + golden fixtures + tests | **This run** (template-independent — D-005) |
| 2 | Schema + migrations + seed (synthetic) | Not started |
| 3 | Intake form, board, item detail | Not started |
| 4 | Bottleneck views, review summary behind AI flag | Not started |
| 5 | Polish, accessibility pass, demo script | Not started |

## 10. Comparable tools

Adobe Workfront and Adobe GenStudio for Performance Marketing, and general work-management tools such as Asana, Monday.com and Jira, are **comparable tools** in the content-supply-chain space. assetline does not integrate with any of them and makes no claim of feature parity.

## 11. AI assist

- Off by default; only on behind the template's AI flag (flag name not verified — D-002).
- Phase 1 supports one assist: **review comment summary** (§7 H). A brief-gap suggestion is planned for Phase 4 and uses the same pattern.
- No live model calls anywhere: the demo uses a **fake model**; every path has a deterministic template fallback.

## 12. Non-goals

- No real integrations or imports (Workfront, GenStudio, DAMs, Slack, email).
- No file upload, proofing or annotation.
- No parallel or multi-approver review in v1 (one reviewer per round).
- No time tracking, capacity or utilisation planning.
- No billing (the template's billing module is removed in Phase 0).
- No statistics, benchmarks or testimonials.
- No production deploy in the kickoff.

## 13. Not verified

- **saas-foundation v1.7.0 contents** — module layout, role names, AI flag name, `new-project` and `removeModule` behaviour: not read in this run (D-002).
- **stackline reference docs** (PR #1, CLAUDE.md, IMPLEMENTATION_PLAN, DECISIONS D-001–D-013): not read; this PRD's structure follows the task brief's description of stackline's PRD, not the file itself (D-004).
- **Invented names** (AL-### items, Imani K., Theo B., demo company names to come): not searched; may coincide with real names.
- **SLA values**: demo defaults, not benchmarks.
- **Holiday dates**: demo calendar, not any jurisdiction's official calendar.
- **Comparable tool names**: named from general knowledge; their current product names and features were not checked.

## 14. Decisions for Shane (each has a default in force)

| # | Decision | Default in force |
|---|---|---|
| 1 | Stage list | `brief`, `production`, `review`, `publish` + `published`, `cancelled` |
| 2 | SLA values | §6.1–6.2 tables (illustrative) |
| 3 | Revision limit | 2; the 3rd changes-requested sets `excess_revisions` |
| 4 | Weekend/holiday submissions | Clock starts next business day (R2) |
| 5 | Holiday calendar | Two demo dates (§6.4) |
| 6 | Review model | One reviewer per round; no parallel approvers |
| 7 | Bottleneck ranking | Days over → breached count → total age → stage order / name (R11) |
| 8 | Who sets rush | Requester may ask; lead-time check suggests; only ops lead confirms on accept |
| 9 | AI assist scope | Review-comment summary only in Phase 1; off by default; fake model |
| 10 | Template role mapping | assetline-owned role field (`requester`, `producer`, `reviewer`, `ops_lead`) until Phase 0 shows the template's roles |
| 11 | Time zone | One company time zone; date-only values |
| 12 | Phase 0 unblock | Re-run with `shanelabountyai/saas-foundation` (and `stackline` for reference) added to the task's repositories |
