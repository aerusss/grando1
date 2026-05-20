# AutoCRM

> SaaS multi-tenant para gestão completa de lojas de veículos: estoque, CRM, pipeline, financeiro, campanhas, automações, IA e assistente conversacional.

## Documentação

| Documento | Para quem | Conteúdo |
|-----------|-----------|----------|
| **[docs/FEATURES.md](docs/FEATURES.md)** | Produto / negócio | Catálogo completo de funcionalidades |
| **[docs/TECHNICAL.md](docs/TECHNICAL.md)** | Engenharia | Arquitetura, API, Prisma, segurança |
| **[docs/INTEGRATIONS.md](docs/INTEGRATIONS.md)** | DevOps / integrações | n8n, Claude, Redis, pgvector |
| **[docs/GIT.md](docs/GIT.md)** | Time / Git | Branches, commits, remoto, CI |
| [docs/PHASE2_REPORT.md](docs/PHASE2_REPORT.md) | Histórico | Relatório Phase 2 |
| [AUDIT.md](AUDIT.md) | Qualidade | Auditoria e correções |

**API interativa (com API rodando):** http://localhost:3001/docs

---

## Stack

| Camada | Tecnologias |
|--------|-------------|
| **Frontend** | React 18, TypeScript, Vite, Tailwind, shadcn/ui, Tremor, TanStack Query, Zustand |
| **Backend** | Node 20, Fastify, Prisma, PostgreSQL, Redis, BullMQ |
| **IA** | Claude (Anthropic) via Vercel AI SDK — score, insights, chat, assistente |
| **Automação** | n8n self-hosted (opcional) |
| **Monorepo** | Turborepo + pnpm workspaces |

---

## Funcionalidades principais

- **Estoque** — veículos, fotos, despesas, lucro, alertas de giro
- **CRM** — leads, funil, webhook, dedup, auto-assign, interações
- **Pipeline** — Kanban leads e negócios (drag-and-drop)
- **Deals** — fechamento WON/LOST, comissão, integração com estoque
- **Financeiro** — lançamentos, fluxo de caixa, DRE, exportação
- **Dashboard** — KPIs, gráficos, cache Redis
- **Campanhas** — listagem e ROI
- **Automações** — regras n8n + logs
- **IA** — score de lead, resumo, preço sugerido, descrição de veículo, insights
- **AutoAssistente** — chat flutuante com tool calling (navegar, buscar, criar lead)
- **Aprendizagem contínua** — 514+ cenários de simulação, RAG, memória pgvector, otimização de prompt

Detalhes: [docs/FEATURES.md](docs/FEATURES.md)

---

## Estrutura do monorepo

```
autocrm/
├── apps/
│   ├── web/                 → Frontend React (porta 3000 / 5173)
│   ├── api/                 → Backend Fastify (porta 3001)
│   └── mobile/              → React Native (planejado)
├── packages/
│   ├── database/            → Prisma, migrations, seed
│   ├── shared/              → Tipos, Zod, utils, mock-data
│   ├── config/              → Env validado (Zod)
│   ├── ui/                  → Design system (scaffold)
│   └── email/               → Templates e-mail (scaffold)
├── scripts/                 → Simulação IA, serviços locais, testes
├── docs/                    → Documentação
├── n8n/workflows/           → Workflows exportáveis
└── docker-compose.yml
```

---

## Setup rápido

### Pré-requisitos

- Node.js 20 LTS
- pnpm 8+ (`corepack enable`)
- **Opção A:** Docker Desktop
- **Opção B:** binários portáteis Windows (`pnpm services:start`) ou só frontend mock

### Com Docker (recomendado)

```bash
corepack pnpm install
cp .env.example .env
corepack pnpm docker:up
corepack pnpm db:generate
corepack pnpm db:migrate
corepack pnpm db:seed
corepack pnpm dev
```

- API: http://localhost:3001  
- Web: http://localhost:3000  
- Login seed: `admin@demo.com` / `Demo@123` · slug `auto-sucesso`

### Só frontend (modo mock)

```bash
# apps/web/.env.local
VITE_MOCK_MODE=true
VITE_ASSISTANT_ENABLED=true

corepack pnpm --filter @autocrm/web dev
```

Abre http://localhost:5173 — sem PostgreSQL/Redis.

### Sem Docker — Windows (Postgres + Redis portáteis)

```powershell
corepack pnpm install
Copy-Item .env.example .env
corepack pnpm services:start
corepack pnpm db:migrate
corepack pnpm db:seed
corepack pnpm dev
```

n8n fica desligado; `/health/ready` reporta `n8n: skipped`.

### Assistente IA + aprendizagem

```env
# .env (API)
ANTHROPIC_API_KEY=sk-ant-...

# apps/web/.env.local
VITE_ASSISTANT_ENABLED=true
VITE_MOCK_MODE=false
```

Aprendizagem (pgvector):

```sql
CREATE EXTENSION IF NOT EXISTS vector;
```

```bash
corepack pnpm db:migrate
cd apps/api && npm run simulate -- --max=10
```

---

## Comandos úteis

| Comando | Descrição |
|---------|-----------|
| `pnpm dev` | API + web em desenvolvimento |
| `pnpm build` | Build de produção |
| `pnpm db:migrate` | Aplica migrations |
| `pnpm db:seed` | Dados de demonstração |
| `pnpm db:studio` | Prisma Studio |
| `pnpm docker:up` / `docker:down` | Infra Docker |
| `pnpm services:start` | Postgres + Redis portáteis (Windows) |
| `pnpm --filter @autocrm/api test` | Testes Vitest |
| `.\scripts\integration-test.ps1` | Smoke test da API |

### Simulação do assistente (API)

| Comando | Descrição |
|---------|-----------|
| `pnpm simulate:50` | Simulação rápida (50 cenários) |
| `pnpm simulate:full` | 514+ cenários |
| `pnpm simulate:loop` | 5 iterações + optimize |
| `cd apps/api && npm run optimize-prompt` | Nova versão de system prompt |

---

## Multi-tenancy

Todos os dados de negócio são isolados por `tenantId`. O JWT carrega `tenantId` e o middleware garante filtro em todas as queries.

---

## Git

Repositório local com branches **`main`** (estável) e **`develop`** (integração). CI em push/PR para essas branches.

```powershell
# Conectar GitHub/GitLab (repo vazio no servidor)
.\scripts\git-remote.ps1 -RemoteUrl "https://github.com/SEU_USUARIO/autocrm.git"
git push -u origin main
git push -u origin develop
```

Fluxo de trabalho, convenção de commits e roadmap de branches: **[docs/GIT.md](docs/GIT.md)**.

---

## Licença

Proprietário.
