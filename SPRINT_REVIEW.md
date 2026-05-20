# Revisão — Sprint 1 e Sprint 2

> Snapshot em 19/05/2026 (atualizado após bloco Deals + Pipeline + BullMQ scaffold).
> Documenta o que está **pronto**, o que ficou **pendente** e o que precisa ser
> feito para fechar a "Definição de Pronto" de cada sprint.
>
> Legenda:
> - ✅ pronto e validado
> - 🟡 parcial (funciona, mas falta refino, teste ou hardening)
> - 🔴 pendente (não foi implementado nesta sprint)
> - P1 / P2 / P3 = prioridade para destravar a próxima sprint (P1 bloqueia, P3 é polimento)

---

## Sprint 1 — Fundação (monorepo + auth + multi-tenancy + estoque + clientes)

### O que ficou pronto

| Área | Status | Detalhe |
|---|---|---|
| Monorepo Turborepo + pnpm workspaces | ✅ | `apps/{api,web}` + `packages/{database,shared,config,ui,email}` |
| Docker Compose (Postgres, Redis, n8n, API, Web, Adminer) | ✅ | `docker-compose.yml` com healthchecks e init script p/ DB do n8n |
| Setup sem Docker (Postgres/Redis portáteis) | ✅ | `scripts/local-services.ps1`, atalhos `pnpm services:*` |
| Schema Prisma completo (tenant, user, store, vehicle, customer, lead, deal, financial, automation, campaign, audit…) | ✅ | `packages/database/prisma/schema.prisma` |
| Prisma client gerado + migration `init` | ✅ | `20260519184902_init` |
| Seed (tenant `demo`, admin, vendedor, 3 veículos, 2 clientes, 1 automation) | ✅ | `packages/database/prisma/seed.ts` |
| Config Zod-validated (`packages/config`) | ✅ | inclui Anthropic, n8n, R2, Asaas |
| Auth: register / login / refresh / logout / forgot / reset / me | ✅ | JWT + refresh rotativo via `prisma.refreshToken` |
| Middlewares: auth (JWT), tenant context, RBAC, request-id, error-handler global | ✅ | `apps/api/src/shared/middlewares/*` |
| Vehicles CRUD + fotos (sharp + storage abstr.) + expenses + maintenances + history + profit + turnover/stopped | ✅ | tenant-isolado |
| Customers CRUD + interactions + documents + deals view | ✅ | tenant-isolado |
| Users CRUD + invite + role com hierarquia (`ROLE_RANK`) | ✅ | self-deactivate bloqueado |
| Health (`/health`, `/health/ready` com checks DB/Redis/n8n) | ✅ | n8n marcado como `skipped` quando não configurado |
| Scalar API Reference em `/docs` | ✅ | tema purple |
| Storage abstr.: local FS / S3 / R2 | ✅ | `apps/api/src/shared/utils/storage.ts` |
| Logger Winston estruturado + requestId/tenantId/userId | ✅ | em todos os logs `request completed` |
| n8n best-effort: provisionTenantN8n + healthcheck + skip silencioso quando offline | ✅ | `apps/api/src/config/n8n.ts` |
| AI config (Vercel AI SDK + Anthropic Sonnet/Opus) | ✅ | `apps/api/src/config/ai.ts` — pronto mas ainda não há endpoint AI |
| Web — Login, Register, AppLayout, ProtectedRoute, Zustand store | ✅ | `apps/web/src/...` |
| Web — Dashboard (cards + turnover) | ✅ | usando TanStack Query |
| Web — Vehicles page (lista + busca + filtros + cards com fotos) | ✅ | bonita, mas só leitura |
| Web — Customers page (lista + busca) | ✅ | só leitura |
| Web — Settings page (placeholder) | 🟡 | mostra tenant/user, nada editável |
| Type-check passando em 100% dos packages | ✅ | `tsc --noEmit` ok em `config, database, shared, ui, email, api, web` |
| Smoke test ponta-a-ponta (login + listas + audit) | ✅ | documentado nos chats anteriores |

### Pendências do Sprint 1

| # | Pendência | Prioridade | Notas |
|---|---|---|---|
| S1‑P01 | **Formulários de criação/edição** no web (Vehicles, Customers, Settings) | P1 | Hoje os botões "Novo veículo / Novo cliente" não fazem nada. CRUD existe na API, falta UI (`React Hook Form` + Zod). |
| S1‑P02 | **Upload de fotos** na UI (drag-and-drop + preview, chamando `POST /vehicles/:id/photos`) | P1 | Backend pronto, falta UI. |
| S1‑P03 | **Página de detalhe** (`/vehicles/:id`, `/customers/:id`) com timeline / fotos / despesas / manutenções | P1 | Backend devolve tudo via `findById`. |
| S1‑P04 | **Settings → Usuários da loja** (CRUD via `/users`) | P2 | RBAC pronto, UI ausente. |
| S1‑P05 | **Settings → Lojas (`Store`)** CRUD | P2 | Modelo existe no schema, mas não há módulo na API. |
| S1‑P06 | **E-mail de boas-vindas / reset password** (Resend) | P2 | TODO marcado em `auth.service.ts`. Hoje retorna `devToken`. |
| S1‑P07 | **Multi-store no JWT** — quando user tem múltiplas Stores | P3 | JWT carrega `storeId` único; precisa de "current store" no front. |
| S1‑P08 | **Rate-limit por tenant** (não só IP) | P2 | Hoje é por IP. n8n batendo do mesmo IP estoura o limite. |
| S1‑P09 | **Refresh-token cookie httpOnly** (em vez de body) | P3 | Trade-off de segurança vs simplicidade de SPA. |
| S1‑P10 | **`/health/ready` falhando deve causar restart no Docker** | P3 | Adicionar `healthcheck` no service `api` do docker-compose. |
| S1‑P11 | **Lint config (ESLint flat config + Prettier)** rodando em CI local | P2 | `apps/api/package.json` tem `eslint` instalado mas sem `.eslintrc` definido — `pnpm lint` falha silenciosamente. |
| S1‑P12 | **Testes unitários** (vitest) — auth.service, password util, jwt util | P1 | `vitest` está instalado em API e web, mas zero testes existem. |
| S1‑P13 | **Testes de integração** (vehicles, customers, users) com banco de teste | P2 | Sem suite atualmente. |
| S1‑P14 | **GitHub Actions CI** (type-check + test + build) | P2 | Sem `.github/workflows`. |
| S1‑P15 | **Dockerfile production-grade do API** (multi-stage, non-root, healthcheck) | P2 | Hoje existe `target: development` mas falta confirmar o `target: production`. |
| S1‑P16 | **Audit log accessor** (GET) para auditoria interna | P3 | Tabela populada, mas sem endpoint p/ leitura. |
| S1‑P17 | **`apps/api/Dockerfile` testado num build limpo** | P2 | Validado só com tsx dev; falta `pnpm build && pnpm start` em prod. |
| S1‑P18 | **Validar `STORAGE_PROVIDER=r2`** numa conta real do Cloudflare | P3 | Código existe, integração nunca foi exercitada. |
| S1‑P19 | **`UploadResult.url` para R2 deve usar `R2_PUBLIC_URL`** (não o endpoint S3) | P2 | Conferir lógica em `storage.ts`. |
| S1‑P20 | **Limite de tamanho/quantidade de fotos por veículo** no nível de schema/lógica de negócio | P3 | Hoje o limite é apenas o `files: 20` do multipart. |

### Definição de Pronto da Sprint 1 (ainda não atendida)

- [ ] Usuário consegue **criar e editar veículos e clientes pelo web** (S1‑P01, S1‑P02, S1‑P03).
- [ ] Suite mínima de testes do core (auth/jwt/password + 1 integração de vehicle) verde (S1‑P12, S1‑P13).
- [ ] Pipeline CI rodando type-check + test em PR (S1‑P14).
- [ ] E-mail transacional (mesmo só de boas-vindas) chega via Resend (S1‑P06).

---

## Sprint 2 — CRM e Pipeline

> Esta sprint começou pelo módulo **Leads** + **Webhooks**, que estão funcionando
> ponta-a-ponta. O restante do escopo (pipeline, deals, interactions, IA básica,
> frontend Kanban) está pendente.

### O que ficou pronto

| Área | Status | Detalhe |
|---|---|---|
| `lead.types.ts` (DTOs internos + contrato `NormalizedLeadPayload`) | ✅ | |
| `lead.schema.ts` (Zod: create/update/list/status/assign/webhook + tabela `STATUS_TRANSITIONS`) | ✅ | bloqueia pulos absurdos no Kanban |
| `lead.repository.ts` (tenant-isolado, sentinels `me`/`unassigned`, round-robin com peso por #leads abertos, dedup window 24h, `bulkSetStatus`) | ✅ | |
| `lead.service.ts` — CRUD + transitions + auto-assign + audit + dedup duplo (idempotency Redis + soft phone+vehicle) + customer auto-upsert + fan-out automation → n8n + rotate webhook token + constant-time compare | ✅ | |
| `lead.router.ts` (`/api/v1/leads`) — CRUD + `PATCH /:id/status`, `PATCH /:id/assign`, `DELETE` (archive), `POST /webhook-token` | ✅ | RBAC granular |
| `lead.webhook.router.ts` (`/webhooks/leads/:source`, sem JWT, auth por headers `X-AutoCRM-Tenant`/`X-AutoCRM-Token`) | ✅ | + `GET /_status` |
| Resolução defensiva de `utmCampaign` FK | ✅ | evita P2003 |
| Audit completo (`LEAD_CREATED`, `LEAD_UPDATED`, `LEAD_STATUS_CHANGED`, `LEAD_ASSIGNED`, `LEAD_WEBHOOK_INGESTED`, `LEAD_WEBHOOK_DEDUPED`, `LEAD_WEBHOOK_TOKEN_ROTATED`) | ✅ | verificado no DB |
| `AutomationLog` em caso de falha do fan-out n8n | ✅ | best-effort, não bloqueia ingest |
| Smoke test ponta-a-ponta (12 cenários, incluindo 401/422/idempotência) | ✅ | passou tudo |
| Lead interactions (`GET/POST /api/v1/leads/:id/interactions`) | ✅ | usa `CustomerInteraction` como timeline canônica; cria/vincula Customer quando necessário |
| Lead timeline (`GET /api/v1/leads/:id/timeline`) | ✅ | consolida interactions + audit logs normalizados para UI/IA |

### Pendências do Sprint 2

#### 1. Módulos de CRM faltantes

| # | Pendência | Prioridade | Notas |
|---|---|---|---|
| S2‑P01 | **Módulo `interactions`** (timeline cronológica por lead/customer) com `/api/v1/leads/:id/interactions` (call, whatsapp, e-mail, visit) | ✅ | Implementado usando `CustomerInteraction`; smoke test criando WHATSAPP interaction passou. |
| S2‑P02 | **Módulo `deals`** — quando lead chega em `PROPOSAL_SENT`/`WON`, gerar `Deal` com vehicle + comissão + margem | ✅ | CRUD + `DEAL_STAGE_TRANSITIONS` + `POST /:id/close` (WON cria Commission via tenant rate e marca `Vehicle.status=SOLD` em transação). Bump automático do lead → NEGOTIATING ao criar o deal; lead → WON/LOST ao fechar. |
| S2‑P03 | **Módulo `pipeline`** — `GET /api/v1/pipeline?storeId=…` agrupando leads por status (paginado por coluna) + `POST /api/v1/pipeline/move` (atalho do `PATCH /:id/status`) | ✅ | Implementado com modos `leads` e `deals`; cada coluna devolve `{ key, title, total, items[] }` com `pageSize` configurável. `POST /pipeline/move` (discriminated union) delega ao serviço correto, preservando regras de transição. |
| S2‑P04 | **Endpoint `GET /api/v1/leads/:id/timeline`** consolidando interactions + status changes + audit logs | ✅ | Implementado e validado; retorna itens normalizados `interaction`/`audit`. |
| S2‑P05 | **Comentários no lead** (`LeadNote` ou usar `CustomerInteraction`?) — definir a modelagem | P2 | Decisão de design pendente. |

#### 2. Camada de IA (Claude / Anthropic)

| # | Pendência | Prioridade | Notas |
|---|---|---|---|
| S2‑P06 | **`POST /api/v1/ai/leads/:id/summary`** (Sonnet) — resumo da timeline + perfil | P1 | Config AI já existe. |
| S2‑P07 | **`POST /api/v1/ai/leads/:id/next-best-action`** (Sonnet, structured output) — recomenda próxima ação | P1 | Usa `generateObject` do Vercel AI SDK. |
| S2‑P08 | **Cache de chamadas LLM** (Redis, key = hash do prompt + leadId@updatedAt) | P2 | Evita custo em re-renders do front. |
| S2‑P09 | **Quota de IA por tenant** (`Tenant.settings.aiQuota`) com rate-limit | P2 | Crítico antes do Sprint 5 escalar. |
| S2‑P10 | **`Lead.aiScore`** populado por job (Sonnet/Opus) — campo já existe no schema | P3 | Pode ficar pro Sprint 5. |

#### 3. Pipeline e automações operacionais

| # | Pendência | Prioridade | Notas |
|---|---|---|---|
| S2‑P11 | **BullMQ worker** para jobs internos (recalc score, follow-up due, archive sweeper) | ✅ (scaffold) | `apps/api/src/jobs/queues.ts` + `apps/api/src/jobs/workers/` com producers tipados (`leadQueue`, `aiQueue`) e `lead.worker` rodando in-process. Worker `lead.follow-up-due` / `lead.ai-score` ainda placeholders — handlers reais saem com S2‑P10/P12. Bootstrap é tolerante a falhas (worker quebrar não derruba a API). |
| S2‑P12 | **Job `lead.follow-up-due`** — dispara `FOLLOW_UP_DUE` quando `nextFollowUp <= now` | P2 | Usa `repeat: { pattern: '0 */15 * * * *' }`. |
| S2‑P13 | **Job `lead.archive-sweeper`** — auto-arquiva leads inativos > 90 dias | P2 | Já existe `bulkSetStatus`. |
| S2‑P14 | **Workflows n8n exemplares** (`n8n/workflows/*.json`) — Meta Ads → Webhook AutoCRM, WhatsApp resposta automática | P2 | Pasta existe (`n8n/workflows/`), conteúdo ausente. |
| S2‑P15 | **Auto-provisionar workflows padrão** quando o tenant é criado | P3 | `provisionTenantN8n()` só cria a tag, não importa workflows. |

#### 4. Frontend

| # | Pendência | Prioridade | Notas |
|---|---|---|---|
| S2‑P16 | **Página `/leads`** (lista + filtros por status/source/assignee + busca) | P1 | item desabilitado no `AppLayout` (`disabled: true, hint: 'Sprint 2'`). |
| S2‑P17 | **Página `/pipeline` (Kanban)** com drag-and-drop entre colunas (usa `@hello-pangea/dnd` ou `@dnd-kit`) | P1 | Backend pronto. |
| S2‑P18 | **Página `/leads/:id`** — detalhe + timeline + atribuir + IA summary + IA next-best-action | P1 | Precisa S2‑P01, S2‑P06, S2‑P07. |
| S2‑P19 | **Settings → Integrações** mostrando `POST /api/v1/leads/webhook-token` + cURL pronto pra colar no n8n | P1 | Crítico para o cliente conseguir ligar Meta/Google. |
| S2‑P20 | **Notificação real-time** quando chega lead novo (SSE ou WebSocket) | P3 | Opcional; pode usar polling do `/stats/by-status` por enquanto. |

#### 5. Hardening do que já foi entregue

| # | Pendência | Prioridade | Notas |
|---|---|---|---|
| S2‑P21 | **Rate-limit dedicado para `/webhooks/leads/:source`** (por tenant + por IP) | P1 | Hoje cai no rate-limit global de 100/min. Meta dispara bursts > 100. |
| S2‑P22 | **HMAC signature opcional** (`X-AutoCRM-Signature`) usando `sourceSecrets` (campo já planejado no `TenantSettings`) | P2 | Hoje só bearer token; HMAC seria 2nd factor por source. |
| S2‑P23 | **Logging de payload bruto** em caso de erro no webhook (debug) | P2 | Útil quando o n8n manda payload malformado. |
| S2‑P24 | **`lead.webhook.router.ts` → hook `onRequest` vazio** — remover ou implementar (rate-limit). | P3 | Código morto. |
| S2‑P25 | **Idempotency cache no Redis** — chave deveria também cobrir o `phone` (não só `idempotencyKey`) para Meta que não envia idempotency | P2 | |
| S2‑P26 | **Teste unitário `STATUS_TRANSITIONS`** + teste integração do webhook (token válido/inválido/dup) | P1 | Sem cobertura agora. |
| S2‑P27 | **Endpoint de read-back do webhook token** retornar só `rotatedAt` + `label` (nunca o token) | P3 | Hoje não há GET. |
| S2‑P28 | **Visibilidade do `autoAssign`** — log explicando por que ficou unassigned (nenhum vendedor ativo) | P3 | UX. |
| S2‑P29 | **`Customer` auto-criado pelo webhook** — atualizar `name/email` se vazios em customer existente | P2 | Hoje só cria; não enriquece. |
| S2‑P30 | **`fireAutomation` no `update()`** — quando muda `assigneeId`, disparar evento `LEAD_ASSIGNED` ao n8n | P2 | Hoje só audit local. |

### Definição de Pronto da Sprint 2

- [ ] Lead chega via webhook do Meta Ads (n8n) → aparece no Kanban → vendedor move pela coluna → vira Deal (S2‑P01, S2‑P02, S2‑P03, S2‑P14, S2‑P16, S2‑P17, S2‑P18).
- [ ] IA dá resumo + sugere próxima ação para o lead aberto (S2‑P06, S2‑P07).
- [ ] BullMQ rodando o job de follow-up due (S2‑P11, S2‑P12).
- [ ] Webhook tem rate-limit próprio e logs de payload em erro (S2‑P21, S2‑P23).
- [ ] Settings → Integrações expõe cURL para o cliente plugar no n8n (S2‑P19).
- [ ] Testes mínimos: transição válida/inválida, autoassign round-robin, dedup webhook (S2‑P26).

---

## Resumo executivo — o que destrava o que

```
P1 do Sprint 1 ──┐
                 ├──> P1 do Sprint 2 ──┐
P1 do Sprint 2 ──┘                     │
                                       ├──> Sprint 3 (Financeiro)
                                       │
P2 do Sprint 1 ──> Sprint 3 (CI) ──────┘
```

### Para começar o Sprint 3 com segurança, fechar antes:

1. ~~**S2‑P01 (interactions)**~~ ✅
2. ~~**S2‑P02 (deals)**~~ ✅ — backend pronto; Sprint 3 já tem `Deal` + `Commission` p/ alimentar o DRE.
3. ~~**S2‑P03 (pipeline)**~~ ✅ (backend) + **S2‑P17 (Kanban UI)** — falta só o front.
4. ~~**S2‑P11 (BullMQ worker)**~~ ✅ (scaffold) — falta apenas os handlers reais (S2‑P10/P12).
5. **S2‑P19 (UI de webhook token)** — sem isso o cliente não consegue ligar Meta.
6. **S1‑P12 + S1‑P14 (testes + CI)** — antes que o codebase cresça mais.

### Para começar o Sprint 5 (IA) com segurança, fechar antes:

1. **S2‑P01 + S2‑P04 (interactions + timeline endpoint)** — prompt da IA precisa do histórico estruturado.
2. **S2‑P08 + S2‑P09 (cache + quota de IA)** — antes de virar custo em produção.

---

## Notas finais

- **Estado da infra local**: Postgres + Redis portáteis rodando em `.local-services/`. n8n ainda **não foi exercitado** (precisa Docker). `/health/ready` reporta `n8n: "skipped"`, comportamento intencional.
- **Cobertura de testes atual**: 0 testes em `apps/api` e `apps/web`. `vitest` está instalado e funcionando.
- **CI**: ausente. Type-check é o único gate.
- **Documentação**: Scalar em `/docs` mostra todas as rotas (ótimo p/ onboarding de integrador), mas falta um `docs/INTEGRATIONS.md` explicando o contrato do webhook normalizado.
