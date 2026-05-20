# AutoCRM — Documentação Técnica

> **Versão do snapshot:** maio/2026  
> **Escopo:** Sprint 1–2, Phase 2, frontend completo, **AutoAssistente IA**, **sistema de aprendizagem contínua**.  
> **Público:** engenheiros que vão integrar, operar ou evoluir o produto.  
> **Catálogo de funcionalidades:** [FEATURES.md](./FEATURES.md)

---

## 1. Visão geral do produto

**AutoCRM** é um SaaS **multi-tenant** para gestão de concessionárias e lojas de veículos. Cada tenant (`Tenant`) representa uma empresa cliente; todos os dados de negócio carregam `tenantId` para isolamento em nível de linha.

### Domínios cobertos

| Domínio | Estado | Observação |
|---|---|---|
| Autenticação e autorização | ✅ | JWT + refresh, RBAC, forgot/reset (Resend) |
| Multi-tenancy | ✅ | `tenantId` em todas as tabelas de negócio |
| Estoque (veículos) | ✅ | Fotos, despesas, lucro, IA descrição/preço |
| Clientes | ✅ API · 🟡 Web | Listagem web; CRUD parcial |
| Leads e webhooks | ✅ | n8n ingest, dedup, auto-assign, timeline |
| Pipeline / Kanban | ✅ | API + web (`@hello-pangea/dnd`) |
| Deals (vendas) | ✅ | WON/LOST, comissão, veículo SOLD |
| Financeiro | ✅ | transactions, cashflow, DRE, export |
| Dashboard BI | ✅ | overview + gráficos; cache Redis 5 min |
| Campanhas | ✅ | list + ROI |
| IA (Claude) | ✅ | `/api/v1/ai/*` + tools do assistente |
| **AutoAssistente** | ✅ | Chat streaming + tool calling + RAG |
| **Aprendizagem contínua** | ✅ | Simulação 514+ cenários, pgvector, prompt versions |
| Automações (n8n) | ✅ | CRUD; workers parciais |
| Frontend web | ✅ | Todas as rotas principais + assistente |
| Modo mock (web) | ✅ | `VITE_MOCK_MODE` + `@autocrm/shared` |
| Mobile | 🔴 | Planejado |
| CI / testes | 🟡 | Vitest + `integration-test.ps1` |

---

## 2. Arquitetura

### 2.1 Diagrama lógico

```
┌─────────────┐     HTTPS/JWT      ┌──────────────────────────────────────┐
│  apps/web   │ ─────────────────► │           apps/api (Fastify)          │
│  React SPA  │                    │  ┌─────────┐ ┌────────┐ ┌──────────┐ │
└─────────────┘                    │  │ Modules │ │ Jobs   │ │ Shared   │ │
                                   │  │ (domain)│ │ BullMQ │ │ middleware│ │
┌─────────────┐  webhook público   │  └────┬────┘ └───┬────┘ └──────────┘ │
│    n8n      │ ─────────────────► │       │          │                     │
│ (self-host) │                    └───────┼──────────┼─────────────────────┘
└─────────────┘                            │          │
                                           ▼          ▼
                                    ┌──────────┐ ┌─────────┐
                                    │ Postgres │ │  Redis  │
                                    │ (Prisma) │ │ (cache, │
                                    └──────────┘ │  queues)│
                                                 └─────────┘
```

### 2.2 Padrão de camadas (API)

Cada módulo de domínio segue a mesma estrutura:

```
modules/<domain>/
  ├── <domain>.schema.ts      # Validação Zod (entrada/saída)
  ├── <domain>.repository.ts  # Acesso Prisma (queries tenant-scoped)
  ├── <domain>.service.ts     # Regras de negócio, audit, side-effects
  └── <domain>.router.ts      # Rotas Fastify (thin controllers)
```

**Princípios aplicados:**

- Validação na borda com **Zod** (`fastify-type-provider-zod`).
- Erros de domínio (`BadRequestError`, `NotFoundError`, …) normalizados pelo **error handler global**.
- **Audit log** fire-and-forget em mutações relevantes.
- **Tenant isolation** obrigatório: toda query inclui `tenantId` do JWT.
- Integrações externas (**n8n**, **Anthropic**) são **best-effort**: falha não derruba o fluxo principal.

### 2.3 Monorepo (Turborepo + pnpm)

```
autocrm/
├── apps/
│   ├── api/              # Backend Fastify (porta 3001)
│   └── web/              # Frontend React/Vite (porta 3000)
├── packages/
│   ├── database/         # Prisma schema, migrations, seed, client
│   ├── config/           # Variáveis de ambiente validadas (Zod)
│   ├── shared/           # Tipos, Zod, utils, mock-data (ESM)
│   ├── ui/               # Design system (scaffold)
│   └── email/            # Templates transacionais (scaffold)
├── docs/                 # Documentação técnica
├── n8n/workflows/        # Workflows exportáveis (vazio)
├── scripts/              # local-services.ps1 (Postgres/Redis portáteis)
├── docker-compose.yml
└── turbo.json
```

**Runtime:** Node.js 20 LTS (22 compatível). **Package manager:** pnpm via `corepack pnpm`.

---

## 3. Stack tecnológica

| Camada | Tecnologia | Versão / nota |
|---|---|---|
| API HTTP | Fastify 4 | Plugins: cors, helmet, jwt, multipart, rate-limit, swagger |
| Validação | Zod 3 | Schemas por módulo + `fastify-type-provider-zod` |
| ORM | Prisma 5 | PostgreSQL, migration `20260519184902_init` |
| Cache / filas | Redis + ioredis + BullMQ 5 | Workers in-process na API |
| Auth | @fastify/jwt + bcryptjs | Access 15m, refresh 7d (rotativo) |
| Imagens | sharp | Resize/optimize no upload de fotos |
| Storage | Abstração local / S3 / R2 | `STORAGE_PROVIDER` |
| IA | Vercel AI SDK + @ai-sdk/anthropic | Sonnet/Opus configuráveis |
| Automação | n8n self-hosted | REST client em `config/n8n.ts` |
| Docs API | Scalar (`@scalar/fastify-api-reference`) | `/docs` |
| Frontend | React 18 + Vite + Tailwind + shadcn/ui | Zustand + TanStack Query |
| Observabilidade | Winston | `requestId`, `tenantId`, `userId` em cada log |

---

## 4. Modelo de dados (Prisma)

### 4.1 Entidades implementadas no schema

| Modelo | Propósito |
|---|---|
| `Tenant` | Empresa cliente; `settings` JSON; `n8nWorkspaceId` |
| `Subscription` | Plano SaaS (STARTER / PRO / ENTERPRISE) |
| `User` | Usuário por tenant; papel RBAC; vínculo opcional com `Store` |
| `RefreshToken` | Sessão rotativa com revogação em cadeia |
| `PasswordResetToken` | Reset de senha (token one-time) |
| `Store` | Filial física (multi-loja por tenant) |
| `Vehicle` | Estoque; status AVAILABLE / RESERVED / SOLD / … |
| `VehiclePhoto`, `VehicleVideo` | Mídia do veículo |
| `VehicleExpense` | Despesas (preparação, IPVA, etc.) |
| `VehicleHistory` | Auditoria de alterações do veículo |
| `Maintenance` | Ordens de serviço / revisões |
| `Customer` | Cliente PF/PJ |
| `CustomerInteraction` | Timeline unificada (call, WhatsApp, visita…) |
| `CustomerDocument` | Upload de documentos do cliente |
| `Lead` | Oportunidade comercial; funil de status |
| `Deal` | Venda formal (1:1 com Lead); estágios de pipeline de vendas |
| `Commission` | Comissão do vendedor ao fechar Deal WON |
| `FinancialTransaction` | Lançamentos financeiros (Sprint 3) |
| `Campaign`, `AdListing` | Campanhas de mídia paga (Sprint 4) |
| `Automation`, `AutomationLog` | Regras e logs de automação |
| `AuditLog` | Trilha de auditoria global |
| `AssistantConversation` | Histórico de chat do assistente |
| `ConversationEmbedding` | Embeddings pgvector (1536) para memória semântica |
| `SimulationRun`, `SimulationEvaluation` | Resultados de simulação de qualidade |
| `PromptVersion` | Versões do system prompt (ativação manual) |
| `AssistantKnowledge` | FAQ/correções por tenant |

### 4.2 Enums de negócio relevantes

**LeadStatus (funil de leads):**  
`NEW` → `CONTACTED` → `QUALIFIED` → `NEGOTIATING` → `PROPOSAL_SENT` → `WON` | `LOST` | `ARCHIVED`

**DealStage (funil de vendas):**  
`INITIAL_CONTACT` → `TEST_DRIVE` → `NEGOTIATION` → `FINANCING_ANALYSIS` → `CONTRACT` → `DELIVERY` → `WON` | `LOST`

**UserRole:**  
`SUPER_ADMIN` > `ADMIN` > `MANAGER` > `SALESPERSON` > `FINANCIAL` > `VIEWER`

**LeadSource:**  
`META_ADS`, `GOOGLE_ADS`, `OLX`, `WEBMOTORS`, `WHATSAPP`, `WEBSITE`, `REFERRAL`, `WALK_IN`, …

### 4.3 Isolamento multi-tenant

- Chave estrangeira `tenantId` em **todas** as tabelas de negócio.
- Middleware `requireTenantContext` injeta `request.tenantId` a partir do JWT.
- Repositórios **nunca** consultam sem filtro `tenantId`.
- Unicidade composta onde aplicável (ex.: `@@unique([email, tenantId])` em `User`).

---

## 5. Segurança e autenticação

### 5.1 Fluxo JWT

1. `POST /api/v1/auth/login` → `accessToken` (curto) + `refreshToken` (longo).
2. Requests autenticados: header `Authorization: Bearer <accessToken>`.
3. `POST /api/v1/auth/refresh` → rotação do refresh (token antigo revogado).
4. Claims no JWT: `sub` (userId), `tenantId`, `role`, `storeId`, `email`.

### 5.2 RBAC

Guard `requireRole(...roles)` aplicado por rota. Exemplos:

| Operação | Papéis mínimos |
|---|---|
| CRUD leads/deals (escrita) | SUPER_ADMIN, ADMIN, MANAGER, SALESPERSON |
| Reatribuir lead | SUPER_ADMIN, ADMIN, MANAGER |
| Fechar deal (WON/LOST) | SUPER_ADMIN, ADMIN, MANAGER |
| Rotacionar webhook token | SUPER_ADMIN, ADMIN |
| Despesas de veículo | + FINANCIAL |
| Lucro do veículo | SUPER_ADMIN, ADMIN, MANAGER, FINANCIAL |
| CRUD usuários | ADMIN, SUPER_ADMIN |

### 5.3 Webhook público (sem JWT)

Rota: `POST /webhooks/leads/:source`

| Header | Obrigatório | Função |
|---|---|---|
| `X-AutoCRM-Tenant` | Sim | Slug do tenant receptor |
| `X-AutoCRM-Token` | Sim | Secret rotacionável (`Tenant.settings.webhooks.leads.token`) |
| `X-AutoCRM-Idempotency-Key` | Não | Dedup alternativo ao campo do body |

Comparação de token em **tempo constante** (`crypto.timingSafeEqual`). Payload **já normalizado** pelo n8n — a API não interpreta formatos de Meta/Google diretamente.

### 5.4 Rate limiting

- Global: **100 req/min por IP** (`@fastify/rate-limit`).
- Webhook: hook dedicado planejado (S2-P21); hoje usa o limite global.

---

## 6. API REST — inventário de funcionalidades

**Base autenticada:** `/api/v1`  
**Documentação interativa:** `GET /docs` (Scalar)  
**Formato de resposta padrão:**

```json
{
  "data": { },
  "message": "optional human message",
  "meta": { "page": 1, "pageSize": 20, "total": 42 }
}
```

### 6.1 Health

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| GET | `/health` | Não | Liveness (API up) |
| GET | `/health/ready` | Não | Readiness: Postgres, Redis, n8n (skipped se offline) |

### 6.2 Auth (`/api/v1/auth`)

| Método | Rota | Descrição |
|---|---|---|
| POST | `/register` | Cria tenant + usuário admin inicial |
| POST | `/login` | Emite access + refresh tokens |
| POST | `/refresh` | Renova tokens (rotação) |
| POST | `/logout` | Revoga refresh token |
| POST | `/forgot-password` | Gera token reset (dev: retorna `devToken`) |
| POST | `/reset-password` | Aplica nova senha |
| GET | `/me` | Perfil do usuário autenticado |

### 6.3 Veículos (`/api/v1/vehicles`)

| Método | Rota | Descrição |
|---|---|---|
| GET | `/` | Lista paginada com filtros (status, marca, busca…) |
| GET | `/alerts/stopped` | Veículos parados há N dias |
| GET | `/stats/turnover` | Métricas de giro de estoque |
| GET | `/:id` | Detalhe com fotos, despesas, manutenções |
| POST | `/` | Cria veículo |
| PUT | `/:id` | Atualiza veículo |
| DELETE | `/:id` | Remove veículo |
| POST | `/:id/photos` | Upload multipart de fotos (sharp + storage) |
| DELETE | `/:id/photos/:photoId` | Remove foto |
| POST | `/:id/expenses` | Lança despesa |
| POST | `/:id/maintenance` | Registra manutenção |
| GET | `/:id/history` | Histórico de alterações |
| GET | `/:id/profit` | Cálculo de margem (venda − custo − despesas) |
| POST | `/:id/generate-description` | Descrição IA (stream) — também via `/ai` e assistente |
| POST | `/:id/suggest-price` | Preço sugerido IA — também via `/ai` e assistente |

**Storage:** `local` (dev), `s3` ou `r2` (prod). Arquivos locais servidos em `/uploads/`.

### 6.4 Clientes (`/api/v1/customers`)

| Método | Rota | Descrição |
|---|---|---|
| GET | `/` | Lista paginada |
| GET | `/:id` | Detalhe |
| POST | `/` | Cria cliente |
| PUT | `/:id` | Atualiza cliente |
| DELETE | `/:id` | Desativa cliente |
| GET | `/:id/interactions` | Timeline de interações |
| POST | `/:id/interactions` | Registra interação |
| POST | `/:id/documents` | Upload de documento |
| GET | `/:id/deals` | Deals vinculados ao cliente |

### 6.5 Usuários (`/api/v1/users`)

| Método | Rota | Descrição |
|---|---|---|
| GET | `/` | Lista usuários do tenant |
| POST | `/` | Convida/cria usuário |
| PUT | `/:id` | Atualiza perfil |
| PUT | `/:id/role` | Altera papel (com hierarquia `ROLE_RANK`) |
| DELETE | `/:id` | Desativa usuário (bloqueia auto-desativação) |

### 6.6 Leads (`/api/v1/leads`)

| Método | Rota | Descrição |
|---|---|---|
| GET | `/` | Lista paginada (filtros: status, source, assignee, store…) |
| GET | `/stats/by-status` | Contagem por coluna do Kanban |
| GET | `/:id` | Detalhe com assignee, vehicle, customer |
| POST | `/` | Cria lead manualmente |
| PUT | `/:id` | Atualiza lead |
| PATCH | `/:id/status` | Move no funil (valida `STATUS_TRANSITIONS`) |
| PATCH | `/:id/assign` | Atribui/reatribui vendedor |
| DELETE | `/:id` | Arquiva lead (`status → ARCHIVED`) |
| GET | `/:id/interactions` | Interações do lead (via customer) |
| POST | `/:id/interactions` | Registra interação; cria customer se necessário |
| GET | `/:id/timeline` | Timeline unificada (interactions + audit) |
| POST | `/webhook-token` | Rotaciona secret do webhook (retorna token **uma vez**) |

**Regras de negócio — leads:**

- **Transições de status** controladas por mapa explícito (`STATUS_TRANSITIONS`).
- **Auto-assign round-robin:** ao criar lead sem assignee, escolhe vendedor ativo com menor carga de leads abertos.
- **Dedup webhook:** janela 24h por `phone` + `vehicleId`; cache Redis por `idempotencyKey`.
- **Customer auto-upsert:** webhook cria ou reutiliza customer pelo telefone.
- **UTM campaign:** FK defensiva — só vincula se campanha existir.
- **Fan-out n8n:** após ingest, dispara automações configuradas; falha gera `AutomationLog` sem bloquear.

### 6.7 Deals (`/api/v1/deals`)

| Método | Rota | Descrição |
|---|---|---|
| GET | `/` | Lista paginada |
| GET | `/stats/by-stage` | Contagem por estágio |
| GET | `/:id` | Detalhe com lead, customer, vehicle, commission |
| POST | `/` | Promove Lead → Deal (pré-requisitos abaixo) |
| PUT | `/:id` | Atualiza valores financeiros |
| PATCH | `/:id/stage` | Move estágio (valida `DEAL_STAGE_TRANSITIONS`) |
| POST | `/:id/close` | Fechamento terminal WON ou LOST |

**Pré-requisitos para criar Deal:**

- Lead com `customerId`, `vehicleId`, `assigneeId` preenchidos.
- Lead **não** pode estar em `NEW`, `ARCHIVED` ou `LOST`.
- Relação **1:1** Lead ↔ Deal (`leadId` unique).

**Fechamento WON (transação atômica):**

1. `Deal.stage = WON`, `closedAt = now`
2. `Vehicle.status = SOLD`, `saleDate = now`
3. `Lead.status = WON`
4. `Commission` criada (`amount = salePrice × rate%`; rate de `Tenant.settings.commissionRatePercent`, default 1%)

### 6.8 Pipeline / Kanban (`/api/v1/pipeline`)

| Método | Rota | Descrição |
|---|---|---|
| GET | `/?mode=leads\|deals` | Board agrupado por coluna; `pageSize` por coluna |
| POST | `/move` | Move card atômico (delega ao service de lead ou deal) |

**Query params do board:**

- `mode`: `leads` (default) ou `deals`
- `pageSize`: cards por coluna (1–100, default 20)
- `assigneeId`: `me` | `unassigned` | `<userId>`
- `storeId`, `search`, `source` (modo leads)

**Resposta:**

```json
{
  "data": {
    "mode": "leads",
    "columns": [
      { "key": "NEW", "title": "New", "total": 5, "items": [/* ... */] }
    ]
  }
}
```

### 6.9 Webhooks públicos (`/webhooks/leads`)

| Método | Rota | Descrição |
|---|---|---|
| POST | `/:source` | Ingestão normalizada de lead |
| GET | `/_status` | Health do endpoint de webhook |

**Contrato do body (normalizado pelo n8n):**

```json
{
  "name": "João Silva",
  "phone": "11999990000",
  "email": "joao@email.com",
  "whatsapp": "11999990000",
  "interest": "SUV até 80k",
  "budget": "80000",
  "vehicleId": "cuid-opcional",
  "utmSource": "facebook",
  "utmCampaign": "campanha-verao",
  "externalId": "meta-lead-123",
  "idempotencyKey": "uuid-opcional",
  "notes": "texto livre"
}
```

### 6.10 Financeiro (`/api/v1/finance`)

| Método | Rota | Descrição |
|---|---|---|
| GET | `/transactions` | Lista lançamentos |
| POST | `/transactions` | Cria lançamento |
| POST | `/transactions/:id/pay` | Marca como pago |
| GET | `/cashflow` | Fluxo de caixa |
| GET | `/dre` | DRE |
| GET | `/reports/vehicle-profitability` | Lucro por veículo |
| GET | `/reports/salesperson-performance` | Performance vendedores |
| GET | `/export` | Exportação (CSV/planilha) |

### 6.11 Dashboard (`/api/v1/dashboard`)

| Método | Rota | Descrição |
|---|---|---|
| GET | `/overview` | KPIs consolidados (cache Redis) |
| GET | `/sales` | Vendas por período |
| GET | `/stock` | Métricas de estoque |
| GET | `/leads` | Funil / conversão |
| GET | `/finance` | Resumo financeiro |

### 6.12 Campanhas (`/api/v1/campaigns`)

| Método | Rota | Descrição |
|---|---|---|
| GET | `/` | Lista campanhas |
| GET | `/reports/roi` | ROI e métricas |

### 6.13 IA (`/api/v1/ai`)

| Método | Rota | Descrição |
|---|---|---|
| POST | `/leads/:id/summary` | Resumo do lead |
| POST | `/leads/:id/next-best-action` | Próxima ação sugerida |
| POST | `/leads/:id/score` | Score + classificação |
| POST | `/vehicles/:id/suggest-price` | Preço sugerido |
| POST | `/vehicles/:id/generate-description` | Descrição (stream) |
| GET | `/insights` | Insights de negócio |

Requer `ANTHROPIC_API_KEY`; sem chave retorna `AI_NOT_CONFIGURED`.

### 6.14 AutoAssistente (`/api/v1/assistant`)

| Método | Rota | Descrição |
|---|---|---|
| POST | `/chat` | Chat streaming (Vercel AI SDK data stream) |

**Body:** `{ messages, pageContext? }` — `pageContext` inclui `route`, `title`, `entityId`, `entityType`.

**System prompt:** montado por `PromptEnricher` (RAG + memória + `PromptVersion` ativa).

**Tools (servidor):** `navigate_to`, `search_vehicles`, `search_leads`, `create_lead`, `get_dashboard_summary`, `get_financial_summary`, `get_vehicle_detail`, `get_lead_detail`, `open_form`, `score_lead`, `suggest_vehicle_price`, `generate_vehicle_description`, `show_report`, `check_lead_duplicate`, `get_stopped_vehicles`, `get_business_insights`.

**Cliente web:** executa `navigate` e `open_form` via `assistant-client-actions.ts` ao receber resultado da tool.

### 6.15 Aprendizagem (`/api/v1/learning`)

| Método | Rota | RBAC | Descrição |
|---|---|---|---|
| POST | `/simulate` | ADMIN, MANAGER | Roda simulação (514+ cenários disponíveis) |
| GET | `/simulations` | ADMIN, MANAGER | Histórico |
| GET | `/simulations/:id` | ADMIN, MANAGER | Relatório |
| GET | `/metrics` | ADMIN, MANAGER | Métricas agregadas |
| POST | `/optimize-prompt` | ADMIN | Gera nova `PromptVersion` |
| GET | `/prompt-versions` | ADMIN | Lista versões |
| POST | `/prompt-versions/:id/activate` | ADMIN | Ativa prompt no chat |
| POST | `/conversations` | Autenticado | Persiste conversa + embedding |
| POST | `/conversations/:id/rate` | Autenticado | Feedback 1–5 |
| GET/POST | `/knowledge` | MANAGER/ADMIN | Base de conhecimento |

**Módulos:** `apps/api/src/modules/learning/` — `simulation/`, `rag/`, `memory/`, `analytics/`.

**Scripts:** `scripts/run-simulation.ts`, `run-evaluation.ts`, `optimize-prompt.ts`.

---

## 7. Jobs em background (BullMQ)

### 7.1 Filas registradas

| Fila | Nome Redis | Jobs planejados |
|---|---|---|
| Lead | `autocrm-lead` | `lead.follow-up-due`, `lead.ai-score` |
| Deal | `autocrm-deal` | (reservado Sprint 3) |
| AI | `autocrm-ai` | `ai.summary` |
| Automation | `autocrm-automation` | (reservado) |

### 7.2 Estado atual

- Workers sobem **in-process** com a API (`ENABLE_WORKERS=true` por default).
- Falha no worker **não derruba** o servidor HTTP.
- Handlers `lead.follow-up-due` e `lead.ai-score` são **placeholders** (log only).
- Producers tipados em `leadQueue.enqueueFollowUpDue()` e `leadQueue.enqueueAiScore()`.

### 7.3 Configuração de jobs

- Retry: 5 tentativas, backoff exponencial (5s base).
- Retenção: completos 24h; falhas 7 dias.
- Concorrência: 4 workers por fila.

---

## 8. Integrações externas

### 8.1 Anthropic (Claude)

**Arquivo:** `apps/api/src/config/ai.ts`

| Modelo | Env var | Default |
|---|---|---|
| Sonnet (tarefas rotineiras) | `ANTHROPIC_MODEL_SONNET` | `claude-sonnet-4-20250514` |
| Opus (tarefas complexas) | `ANTHROPIC_MODEL_OPUS` | `claude-opus-4-20250514` |

**Status:** Implementado em `/api/v1/ai/*` e no módulo `assistant` (chat + tools). Sem `ANTHROPIC_API_KEY` as rotas retornam erro configurável.

### 8.2 n8n (automação)

**Arquivo:** `apps/api/src/config/n8n.ts`

- Client REST para API do n8n.
- `provisionTenantN8n(tenantId)` — cria tag/workspace no n8n (best-effort).
- Fan-out de eventos de lead para webhooks de automação do tenant.
- Se `N8N_API_KEY` ausente ou n8n offline: operações viram no-op silencioso.

**Variáveis:** `N8N_API_URL`, `N8N_API_KEY`, `N8N_ENCRYPTION_KEY`, `N8N_DB_PASSWORD`, `N8N_WEBHOOK_BASE_URL`.

### 8.3 Outras integrações (schema/config prontos, código pendente)

| Integração | Uso planejado | Sprint |
|---|---|---|
| Resend / SendGrid | E-mail transacional | 1 (pendente) |
| Asaas | Billing SaaS | futuro |
| Meta / Google Ads | Campanhas | 4 |
| WhatsApp API | Mensageria | 2/4 |
| Cloudflare R2 | Storage produção | 1 |
| FIPE API | Precificação | 5 |
| OpenTelemetry | Observabilidade | futuro |

---

## 9. Frontend (`apps/web`)

### 9.1 Rotas implementadas

| Rota | Página | Funcionalidade |
|---|---|---|
| `/login` | LoginPage | Autenticação |
| `/register` | RegisterPage | Onboarding tenant |
| `/forgot-password` | ForgotPasswordPage | Recuperação de senha |
| `/reset-password` | ResetPasswordPage | Nova senha |
| `/` | DashboardPage | KPIs, gráficos Tremor, insights IA |
| `/vehicles` | VehiclesPage | Lista e filtros |
| `/vehicles/:id` | VehicleDetailPage | Detalhe |
| `/leads` | LeadsPage | Lista CRM |
| `/leads/:id` | LeadDetailPage | Detalhe + score |
| `/pipeline` | PipelinePage | Kanban leads/deals |
| `/deals` | DealsPage | Negócios |
| `/customers` | CustomersPage | Clientes |
| `/finance` | FinancePage | Financeiro |
| `/campaigns` | CampaignsPage | Campanhas |
| `/automations` | AutomationsPage | Automações |
| `/learning` | LearningDashboard | Simulações IA (ADMIN/MANAGER) |
| `/settings` | SettingsPage | Configurações |

### 9.2 AutoAssistente (UI)

Componentes em `apps/web/src/components/assistant/`:

- `AssistantButton` — botão flutuante
- `AssistantPanel` — chat com streaming (`useChat` / mock)
- `usePageContext` — envia rota atual ao backend
- `VITE_ASSISTANT_ENABLED`, `VITE_MOCK_MODE`

### 9.3 Modo mock

Com `VITE_MOCK_MODE=true`, hooks (`use-vehicles`, `use-leads`, `use-dashboard`, etc.) leem `packages/shared` mock-data sem chamar a API.

### 9.4 Estado da UI

- **Auth:** Zustand + `ProtectedRoute` + refresh token em `api.ts`
- **Data:** TanStack Query + `queryKeys` centralizados
- **UI:** shadcn/ui, Tremor, Sonner (toasts), React Query Devtools
- **Kanban:** `@hello-pangea/dnd`

---

## 10. Infraestrutura e operações

### 10.1 Docker Compose

Serviços: `postgres`, `redis`, `n8n`, `api`, `web`, `adminer`.

```bash
pnpm docker:up
pnpm db:migrate && pnpm db:seed
pnpm dev
```

### 10.2 Desenvolvimento sem Docker (Windows)

```powershell
pnpm services:start    # Postgres :5432 + Redis :6379 portáteis
pnpm db:migrate && pnpm db:seed
pnpm dev
```

> **Nota:** Redis portátil local é 5.0.x; BullMQ recomenda ≥ 6.2 (warning no log, funcional).

### 10.3 Seed de desenvolvimento

| Recurso | Valor |
|---|---|
| Tenant slug | `auto-sucesso` |
| Admin | `admin@demo.com` / `Demo@123` (seed atual) |
| Vendedor | `joao@demo.com` / `Demo@123` |
| Veículos | 3 (AVAILABLE) |
| Clientes | 2 |
| Automation | 1 regra de exemplo |

### 10.4 Variáveis de ambiente críticas

Ver `.env.example`. Mínimo para rodar local:

```env
DATABASE_URL=postgresql://autocrm:autocrm@localhost:5432/autocrm
REDIS_URL=redis://localhost:6379
JWT_SECRET=<min-32-chars>
```

Opcionais que habilitam integrações:

```env
ANTHROPIC_API_KEY=sk-ant-...
N8N_API_KEY=...
STORAGE_PROVIDER=local   # ou r2
ENABLE_WORKERS=true
ENABLE_SWAGGER=true
VOYAGE_API_KEY=...       # embeddings semânticos (aprendizagem)
```

**Frontend (`apps/web/.env.local`):**

```env
VITE_API_URL=http://localhost:3001/api/v1
VITE_MOCK_MODE=false
VITE_ASSISTANT_ENABLED=true
```

---

## 11. Observabilidade e auditoria

### 11.1 Logging estruturado

Cada request HTTP gera log `request completed` com:

- `requestId` (header `X-Request-Id` ou nanoid)
- `tenantId`, `userId` (quando autenticado)
- `method`, `url`, `statusCode`, `durationMs`

### 11.2 Audit log

Tabela `audit_logs` populada em mutações. Ações registradas incluem:

`LEAD_CREATED`, `LEAD_UPDATED`, `LEAD_STATUS_CHANGED`, `LEAD_ASSIGNED`, `LEAD_WEBHOOK_INGESTED`, `LEAD_WEBHOOK_DEDUPED`, `LEAD_WEBHOOK_TOKEN_ROTATED`, `DEAL_CREATED`, `DEAL_UPDATED`, `DEAL_STAGE_CHANGED`, `DEAL_CLOSED_WON`, `DEAL_CLOSED_LOST`, …

**Leitura:** não há endpoint GET de audit ainda (S1-P16).

---

## 12. Matriz de maturidade por sprint

### Sprint 1 — Fundação

| Entrega | API | Web | Testes |
|---|---|---|---|
| Monorepo + Docker/portable | ✅ | — | — |
| Auth JWT + refresh | ✅ | ✅ | 🔴 |
| RBAC + multi-tenant | ✅ | parcial | 🔴 |
| CRUD veículos + fotos | ✅ | lista only | 🔴 |
| CRUD clientes | ✅ | lista only | 🔴 |
| CRUD usuários | ✅ | 🔴 | 🔴 |
| Storage abstrato | ✅ | 🔴 | 🔴 |
| Health + Scalar docs | ✅ | — | — |

### Sprint 2 — CRM e Pipeline

| Entrega | API | Web | Testes |
|---|---|---|---|
| Leads CRUD + transitions | ✅ | ✅ | 🟡 |
| Webhook ingest (n8n) | ✅ | — | 🟡 |
| Deals + comissão | ✅ | ✅ | 🟡 |
| Pipeline Kanban | ✅ | ✅ | 🟡 |
| Financeiro + dashboard | ✅ | ✅ | 🟡 |
| IA (Claude) | ✅ | ✅ | 🟡 |
| AutoAssistente + aprendizagem | ✅ | ✅ | 🟡 |

### Evolução contínua

| Área | Próximos passos |
|---|---|
| Campanhas | Sync Meta/Google Ads |
| Mobile | App React Native |
| CI/CD | GitHub Actions completo |
| Workers | Processo `apps/worker` dedicado |

---

## 13. Dívida técnica e riscos conhecidos

| # | Item | Impacto | Mitigação sugerida |
|---|---|---|---|
| DT-01 | Zero testes automatizados | Regressões silenciosas | S1-P12: vitest em auth + lead transitions |
| DT-02 | Sem CI (GitHub Actions) | PRs sem gate | S1-P14 |
| DT-03 | Front CRM inexistente | Backend não usável por vendedores | S2-P16/17/18 |
| DT-04 | E-mail transacional mock | Reset password só em dev | S1-P06 Resend |
| DT-05 | Rate-limit global no webhook | Meta burst pode falhar | S2-P21 |
| DT-06 | Redis 5.x local vs 6.2+ recomendado | Warnings BullMQ | Atualizar binário portátil |
| DT-07 | Workers in-process | Escala limitada | Extrair `apps/worker` |
| DT-08 | n8n nunca exercitado em prod | Automações não validadas | Docker + workflows exemplo |
| DT-09 | `POST /deals/:id/reopen` mencionado mas não existe | Deal LOST irreversível via API | Implementar no Sprint 3 |
| DT-10 | Endpoints IA de veículo retornam 403 placeholder | Confusão em integradores | Documentar ou remover até Sprint 5 |

---

## 14. Como validar localmente (smoke test)

```powershell
# 1. Infra
pnpm services:start

# 2. API
pnpm --filter @autocrm/api dev

# 3. Login
curl -X POST http://localhost:3001/api/v1/auth/login `
  -H "Content-Type: application/json" `
  -d '{"email":"admin@autocrm.com.br","password":"Admin@123"}'

# 4. Pipeline (substituir TOKEN)
curl http://localhost:3001/api/v1/pipeline?mode=leads `
  -H "Authorization: Bearer TOKEN"

# 5. Docs interativas
start http://localhost:3001/docs
```

Fluxo completo validado: lead webhook → pipeline leads → criar deal → mover estágios → close WON → vehicle SOLD + commission gerada.

---

## 15. Referências no repositório

| Documento / arquivo | Conteúdo |
|---|---|
| `README.md` | Setup rápido e comandos |
| `SPRINT_REVIEW.md` | Pendências detalhadas S1/S2 com IDs |
| `packages/database/prisma/schema.prisma` | Fonte da verdade do modelo |
| `packages/database/prisma/seed.ts` | Dados de demo |
| `.env.example` | Todas as variáveis |
| `http://localhost:3001/docs` | Contrato OpenAPI interativo |

---

*Documento alinhado ao código em maio/2026. Funcionalidades em linguagem de produto: [FEATURES.md](./FEATURES.md). Pendências com ID: `SPRINT_REVIEW.md`.*
