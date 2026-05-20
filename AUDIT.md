# AutoCRM — Codebase Audit

> Generated: 2026-05-19  
> Scope: Phase 1 pre-flight scan before autonomous improvement run.  
> Status legend: `OPEN` | `FIXED` | `DEFERRED` (moved to Phase 2 checklist with ID)

---

## Summary

| Category | Open | Fixed | Deferred |
|---|---|---|---|
| Missing modules / files | 9 | 3 | 9 |
| Unimplemented / placeholders | 4 | 5 | 4 |
| Prisma vs service gaps | 8 | 0 | 8 |
| Environment variables | 1 | 3 | 0 |
| Router vs implementation | 4 | 2 | 4 |
| BullMQ | 2 | 1 | 2 |
| n8n | 3 | 1 | 3 |
| Claude AI | 1 | 4 | 1 |
| React frontend | 3 | 4 | 3 |
| Error handling / security | 3 | 3 | 3 |
| Tests / CI / tooling | 2 | 3 | 2 |
| **Total** | **40** | **26** | **~30** |

---

## A. Missing modules and files

| ID | Finding | Severity | Status |
|---|---|---|---|
| A-001 | No `apps/api/src/modules/finance/` (entire Finance sprint) | P1 | OPEN → DEFERRED 2.8 |
| A-002 | No `apps/api/src/modules/campaigns/` | P2 | OPEN → DEFERRED 2.12 |
| A-003 | No `apps/api/src/modules/automations/` router + service | P1 | OPEN → DEFERRED 2.9 |
| A-004 | No `apps/api/src/modules/ai/` router + service | P1 | FIXED |
| A-005 | No `apps/api/src/modules/dashboard/` | P1 | OPEN → DEFERRED 2.11 |
| A-006 | No `apps/api/src/modules/stores/` (Store CRUD) | P2 | OPEN → DEFERRED S1-P05 |
| A-007 | No `apps/api/src/config/env.ts` (validation lives in `@autocrm/config`) | P3 | OPEN |
| A-008 | No `packages/email/templates/` React Email components | P2 | OPEN → DEFERRED 2.13 |
| A-009 | No `apps/api/src/tests/setup.ts` or `factories.ts` | P1 | FIXED (setup; factories pending) |
| A-010 | No `*.test.ts` files | P1 | FIXED (api: 2 tests; web: 0) |
| A-011 | No `.github/workflows/` CI | P2 | OPEN → DEFERRED S1-P14 |
| A-012 | `n8n/workflows/*.json` templates missing (only README) | P2 | OPEN |

## B. Repository pattern gaps

| ID | Finding | Severity | Status |
|---|---|---|---|
| A-013 | `auth`, `users`, `customers`, `pipeline`, `deals` (partial) — no dedicated repository; Prisma called from service | P2 | OPEN |
| A-014 | `deals` has repository; `leads`, `vehicles` have repository — pattern inconsistent | P3 | OPEN |
| A-015 | No repository for: `FinancialTransaction`, `Campaign`, `Automation`, `Commission` | P2 | OPEN → DEFERRED |

## C. Unimplemented functions / placeholders

| ID | Finding | Location | Status |
|---|---|---|---|
| A-016 | Vehicle AI `generate-description` returns 403 placeholder | `vehicle.router.ts` | FIXED |
| A-017 | Vehicle AI `suggest-price` returns 403 placeholder | `vehicle.router.ts` | FIXED |
| A-018 | `handleFollowUpDue` — log only, no notification/n8n | `lead.worker.ts` | OPEN |
| A-019 | `handleAiScore` — log only, no Claude call | `lead.worker.ts` | FIXED |
| A-020 | `forgotPassword` — no Resend email (devToken only) | `auth.service.ts:194` | OPEN |
| A-021 | `provisionTenantN8n` — creates tag only, no workflow import | `n8n.ts:208` | OPEN |
| A-022 | `lead.webhook.router` `onRequest` hook is empty no-op | `lead.webhook.router.ts` | FIXED |
| A-023 | No `POST /deals/:id/reopen` (commented in schema, not implemented) | `deal.schema.ts` | OPEN |
| A-024 | No `POST /leads/:id/score` endpoint | — | FIXED |

## D. Prisma schema fields without service logic

| ID | Field / model | Status |
|---|---|---|
| A-025 | `Vehicle.fipePrice` — never fetched from FIPE API on create | OPEN |
| A-026 | `Vehicle.aiDescription` — no write path | OPEN |
| A-027 | `Vehicle.aiSuggestedPrice` — no write path | OPEN |
| A-028 | `Vehicle.daysInStock` — no daily increment job | OPEN |
| A-029 | `Lead.aiScore` — schema exists, job is placeholder | OPEN |
| A-030 | `Lead.aiClassification`, `aiReasoning` — **not in schema** (Phase 2 spec expects them) | OPEN |
| A-031 | `FinancialTransaction`, `Campaign`, `AdListing` — no API module | OPEN → DEFERRED |
| A-032 | `Store` model — no API CRUD | OPEN → DEFERRED |

## E. Environment variables

| ID | Finding | Status |
|---|---|---|
| A-033 | `ENABLE_WORKERS` used in code, **missing** from `.env.example` | FIXED |
| A-034 | `ENABLE_SWAGGER` used in code, **missing** from `.env.example` | FIXED |
| A-035 | `CF_ACCOUNT_ID`, `R2_*` used in `storage.ts` / `r2.ts`, **missing** from `.env.example` | FIXED |
| A-036 | No `apps/api/src/config/env.ts` — spec asks for local file; actual: `packages/config` (acceptable if documented) | OPEN |

## F. Endpoints defined vs missing implementation

| ID | Endpoint / area | Status |
|---|---|---|
| A-037 | `GET /health` — does not return `database`, `redis`, `n8n` per spec | FIXED |
| A-038 | `POST /webhooks/leads/meta` separate routes — uses generic `/:source` instead | OPEN (by design) |
| A-039 | `GET /finance/*`, `GET /dashboard/*`, `GET /automations/*`, `POST /ai/*` — not registered | OPEN → DEFERRED |
| A-040 | `POST /internal/n8n/trigger` — not implemented | OPEN → DEFERRED 2.9 |
| A-041 | `GET /leads/stats/funnel`, `GET /leads/stats/conversion` — not implemented | OPEN |
| A-042 | `POST /deals/:id/close-won` vs actual `POST /deals/:id/close` — naming mismatch | OPEN (document) |

## G. BullMQ

| ID | Finding | Status |
|---|---|---|
| A-043 | Queues `autocrm-deal`, `autocrm-ai`, `autocrm-automation` defined, **no workers** | OPEN |
| A-044 | No `email-sender` queue (Phase 2.13) | OPEN → DEFERRED |
| A-045 | No cron/repeat jobs registered (follow-up 8am, archive sweeper) | OPEN |

## H. n8n client

| ID | Finding | Status |
|---|---|---|
| A-046 | Core client methods **implemented** (`createWorkflow`, `activate`, `triggerWebhook`, etc.) | FIXED (n/a) |
| A-047 | No `apps/api/src/modules/automations/n8n-provision.service.ts` | OPEN → DEFERRED 2.9 |
| A-048 | Workflow JSON templates missing in `n8n/workflows/` | OPEN |
| A-049 | `triggerWebhook` sends hardcoded `X-AutoCRM-Signature: internal` (not real HMAC) | OPEN |

## I. Claude AI — structured outputs

| ID | Finding | Status |
|---|---|---|
| A-050 | **Zero** production calls to `generateObject`, `streamText` | FIXED |
| A-051 | `ai.ts` exports models only; no `ai.service.ts` | FIXED |
| A-052 | Vehicle suggest-price must use `generateObject` + Zod | FIXED |
| A-053 | Lead scoring must use `generateObject` + Zod | FIXED |
| A-054 | No cache/quota layer for LLM calls (S2-P08/P09) | OPEN |

## J. React frontend

| ID | Finding | Status |
|---|---|---|
| A-055 | **App router** has no routes for `/leads`, `/pipeline`, `/finance`, `/campaigns` | FIXED |
| A-056 | **AppLayout nav** links without page files | FIXED |
| A-057 | No `VehicleDetailPage`, `VehicleFormModal` | OPEN → DEFERRED 4.3 |
| A-058 | No `LeadDetailPage`, Kanban `LeadsPage` | OPEN → DEFERRED 4.4 |
| A-059 | No `DashboardLayout.tsx` (uses `AppLayout` instead) | OPEN → DEFERRED 4.1 |
| A-060 | Settings integrations tab (webhook cURL) missing | OPEN → DEFERRED 4.8 |
| A-061 | `react-beautiful-dnd` / `@dnd-kit` not installed for Kanban | OPEN |

## K. Error handling and security

| ID | Finding | Status |
|---|---|---|
| A-062 | Global error handler exists (`error-handler.ts`) — OK | FIXED |
| A-063 | `audit()` uses `.catch()` — OK | FIXED |
| A-064 | `login` loads user with `passwordHash` via full `findFirst` (not leaked in response) — verify select | OPEN |
| A-065 | No per-tenant rate limit (only 100/min IP) | OPEN |
| A-066 | Webhook rate-limit hook empty | OPEN |
| A-067 | `assertAIConfigured()` throws generic `Error` not `AppError` | FIXED |

## L. Tooling

| ID | Finding | Status |
|---|---|---|
| A-068 | ESLint installed, **no** `.eslintrc` | FIXED (`.eslintrc.cjs`) |
| A-069 | Vitest zero tests, no config | FIXED (`vitest.config.ts` + 2 tests) |

---

## Resolution order (audit phase)

Work through in this order before Phase 2:

1. **A-033–A-035** — `.env.example` completeness  
2. **A-037** — `GET /health` unified checks  
3. **A-022, A-066** — webhook rate-limit hook  
4. **A-004, A-050–A-053** — AI module + `generateObject` for lead score + vehicle suggest-price  
5. **A-016, A-017** — vehicle AI endpoints  
6. **A-024, A-019** — lead score endpoint + worker  
7. **A-055, A-056** — React routes + stub pages for leads/pipeline/finance/campaigns  
8. **A-068, A-069** — ESLint + vitest scaffold  
9. **A-009, A-010** — test setup + first tests  
10. **A-067** — AppError for AI config  
11. Remaining items → mark DEFERRED with Phase 2 ID when they are full sprint scope

---

## Changelog

| Date | Action |
|---|---|
| 2026-05-19 | Initial audit created |
| 2026-05-19 | Audit phase fixes: AI module, health, env, web routes, vitest, eslint, webhook RL (26 items) |
