# AutoCRM — Funcionalidades

> Catálogo completo das capacidades do produto (estado do código em maio/2026).  
> Para setup e arquitetura, veja [README.md](../README.md) e [TECHNICAL.md](./TECHNICAL.md).

---

## Resumo executivo

O **AutoCRM** é um SaaS multi-tenant para lojas de veículos no Brasil. Cada empresa (tenant) tem dados isolados por `tenantId`. O sistema cobre estoque, CRM, pipeline de vendas, financeiro, campanhas, automações via n8n, inteligência artificial (Claude) e um **assistente conversacional** integrado à interface.

---

## 1. Autenticação e segurança

| Funcionalidade | Descrição |
|----------------|-----------|
| Login / logout | JWT access (15 min) + refresh token rotativo (7 dias) |
| Registro de tenant | Cria empresa + usuário administrador inicial |
| Recuperação de senha | Fluxo forgot/reset com e-mail (Resend quando configurado) |
| Perfil (`/auth/me`) | Dados do usuário e tenant autenticado |
| RBAC | Papéis: SUPER_ADMIN, ADMIN, MANAGER, SALESPERSON, FINANCIAL, VIEWER |
| Multi-tenancy | Isolamento total por tenant em todas as queries |
| Rate limiting | Global por IP; limite por tenant na API autenticada |
| Auditoria | `AuditLog` em mutações relevantes (leads, deals, veículos, etc.) |

**Credenciais de desenvolvimento (seed):** `admin@demo.com` / `Demo@123` · tenant `auto-sucesso`

---

## 2. Estoque de veículos

| Funcionalidade | API | Web |
|----------------|-----|-----|
| Listagem com filtros | ✅ | ✅ |
| Detalhe do veículo | ✅ | ✅ |
| CRUD veículo | ✅ | Parcial |
| Upload de fotos (sharp) | ✅ | — |
| Despesas e manutenções | ✅ | — |
| Histórico de alterações | ✅ | — |
| Cálculo de lucro/margem | ✅ | — |
| Alertas de estoque parado | ✅ | Dashboard |
| Geração de descrição (IA) | ✅ | Via assistente |
| Sugestão de preço (IA) | ✅ | Via assistente |

**Status do veículo:** AVAILABLE, RESERVED, SOLD, PREPARATION, etc.

---

## 3. CRM — Leads

| Funcionalidade | API | Web |
|----------------|-----|-----|
| Listagem e busca | ✅ | ✅ |
| Detalhe do lead | ✅ | ✅ |
| Criação e edição | ✅ | ✅ |
| Funil de status | ✅ | Pipeline / Kanban |
| Atribuição a vendedor | ✅ | ✅ |
| Auto-assign round-robin | ✅ | — |
| Interações e timeline | ✅ | Detalhe |
| Score e classificação (IA) | ✅ | Termômetro / assistente |
| Webhook de ingestão (n8n) | ✅ | Config via API |
| Dedup por telefone | ✅ | — |

**Origens de lead:** WhatsApp, Meta Ads, Google Ads, OLX, Webmotors, telefone, balcão, site, etc.

---

## 4. Pipeline e negócios (Deals)

| Funcionalidade | API | Web |
|----------------|-----|-----|
| Kanban leads | ✅ | ✅ (`LeadKanban`) |
| Kanban deals | ✅ | ✅ (modo negócios) |
| Mover card (drag-and-drop) | ✅ | ✅ |
| Criar deal a partir do lead | ✅ | — |
| Estágios de venda | ✅ | Pipeline |
| Fechamento WON / LOST | ✅ | — |
| Comissão automática (WON) | ✅ | — |
| Libera veículo (LOST) | ✅ | — |

---

## 5. Clientes

| Funcionalidade | API | Web |
|----------------|-----|-----|
| Listagem | ✅ | ✅ |
| CRUD | ✅ | Parcial |
| Interações | ✅ | — |
| Documentos | ✅ | — |
| Vínculo com deals | ✅ | — |

---

## 6. Financeiro

| Funcionalidade | API | Web |
|----------------|-----|-----|
| Lançamentos (receita/despesa) | ✅ | ✅ |
| Marcar como pago | ✅ | ✅ |
| Fluxo de caixa | ✅ | ✅ |
| DRE | ✅ | ✅ |
| Relatório lucro por veículo | ✅ | — |
| Relatório performance vendedores | ✅ | — |
| Exportação | ✅ | Download com auth |

---

## 7. Dashboard e BI

| Funcionalidade | API | Web |
|----------------|-----|-----|
| Overview (KPIs) | ✅ | ✅ |
| Vendas por período | ✅ | Gráficos |
| Estoque (status) | ✅ | Gráficos |
| Leads (funil) | ✅ | Gráficos |
| Financeiro resumido | ✅ | Cards |
| Insights de IA | ✅ | Cards |
| Cache Redis | ✅ TTL 5 min | — |

---

## 8. Campanhas e anúncios

| Funcionalidade | API | Web |
|----------------|-----|-----|
| Listagem de campanhas | ✅ | ✅ |
| Métricas / ROI | ✅ | ✅ |
| Sync Meta/Google | Schema | Planejado |

---

## 9. Automações (n8n)

| Funcionalidade | API | Web |
|----------------|-----|-----|
| CRUD automações | ✅ | ✅ |
| Logs de execução | ✅ | ✅ |
| Trigger interno | ✅ | — |
| Provisionamento por tenant | ✅ | — |
| Fan-out em novos leads | ✅ | — |

Sem Docker/n8n: health reporta `n8n: skipped`; demais módulos funcionam.

---

## 10. Inteligência artificial (Claude)

Integração via **Vercel AI SDK** + Anthropic. Requer `ANTHROPIC_API_KEY`.

| Endpoint / ação | Descrição |
|-----------------|-----------|
| `POST /ai/leads/:id/summary` | Resumo do lead |
| `POST /ai/leads/:id/next-best-action` | Próxima melhor ação |
| `POST /ai/leads/:id/score` | Score 0–100 + HOT/WARM/COLD |
| `POST /ai/vehicles/:id/suggest-price` | Preço sugerido com raciocínio |
| `POST /ai/vehicles/:id/generate-description` | Descrição para anúncio (streaming) |
| `GET /ai/insights` | Insights de negócio do tenant |

Modelos configuráveis: Sonnet (padrão), Opus (análises pesadas).

---

## 11. AutoAssistente IA (chat integrado)

Assistente flutuante em **todas as páginas autenticadas**, estilo chat profissional, em **português brasileiro**.

### Interface (web)

| Recurso | Descrição |
|---------|-----------|
| Botão flutuante | Canto inferior direito |
| Painel de chat | Responsivo (mobile tela cheia) |
| Sugestões contextuais | Por rota (dashboard, veículos, leads, financeiro…) |
| Markdown nas respostas | Formatação legível |
| Indicador de tools | Mostra ações executadas (busca, navegação, etc.) |
| Modo mock | Respostas locais sem API quando `VITE_MOCK_MODE=true` |

### Capacidades (tool calling)

O assistente pode **agir no sistema**, não só responder texto:

| Tool | Ação |
|------|------|
| `navigate_to` | Navega para páginas (financeiro, leads, veículos…) |
| `search_vehicles` | Busca no estoque por marca, preço, combustível, status |
| `search_leads` | Busca leads por status, origem, leads quentes |
| `create_lead` | Cria lead (confirma dados antes) |
| `get_dashboard_summary` | KPIs e alertas |
| `get_financial_summary` | Receitas, despesas, fluxo |
| `get_vehicle_detail` / `get_lead_detail` | Detalhes de registros |
| `open_form` | Abre formulários no app (`autocrm:open-form`) |
| `score_lead` | Score IA do lead |
| `suggest_vehicle_price` | Preço sugerido |
| `generate_vehicle_description` | Descrição do veículo |
| `show_report` | Redireciona para relatórios |
| `check_lead_duplicate` | Verifica telefone duplicado (servidor) |
| `get_stopped_vehicles` | Veículos parados no estoque (servidor) |
| `get_business_insights` | Insights agregados (servidor) |

**API:** `POST /api/v1/assistant/chat` (streaming)

**Variáveis:** `ANTHROPIC_API_KEY`, `VITE_ASSISTANT_ENABLED` (web)

---

## 12. Sistema de aprendizagem contínua

Módulo para **simular, avaliar e melhorar** o assistente automaticamente.

### Componentes

| Componente | Função |
|------------|--------|
| **514+ cenários de teste** | Navegação, buscas, criação de lead, pt-BR informal, edge cases, segurança |
| **Simulador** | Executa conversas com Claude + tools mock |
| **Avaliador** | Score 0–100, pass/warning/fail |
| **Runner** | Orquestra lotes paralelos e salva resultados |
| **RAG** | Injeta estoque, leads, financeiro e alertas reais no prompt |
| **Memória vetorial** | pgvector + embeddings (Voyage AI ou fallback) |
| **Otimizador de prompt** | Gera sugestões e novas versões de system prompt |
| **Dashboard `/learning`** | Pass rate, histórico, disparo de simulação (ADMIN/MANAGER) |

### API (`/api/v1/learning`)

| Rota | Descrição |
|------|-----------|
| `POST /simulate` | Roda simulação (pode demorar; usa Anthropic) |
| `GET /simulations` | Histórico de runs |
| `GET /simulations/:id` | Relatório detalhado |
| `GET /metrics` | Métricas agregadas |
| `POST /optimize-prompt` | Nova versão de prompt (ADMIN) |
| `GET /prompt-versions` | Versões salvas |
| `POST /prompt-versions/:id/activate` | Ativa prompt no chat |
| `POST /conversations` | Persiste conversa + embedding |
| `POST /conversations/:id/rate` | Feedback 1–5 (gera knowledge se ruim) |
| `GET/POST /knowledge` | Base de conhecimento da loja |

### Scripts CLI

Na **raiz do monorepo** (recomendado — evita bug do npm com `--max`):

```bash
pnpm simulate:50      # 50 cenários (~10 min)
pnpm simulate:full    # 514+ cenários (overnight)
pnpm simulate:loop    # 5 iterações + otimização de prompt
```

Em `apps/api`:

```bash
npm run simulate:50
npm run simulate:full
npm run optimize-prompt
```

**Pré-requisitos:** `ANTHROPIC_API_KEY` válida no `.env` e PostgreSQL rodando (`pnpm services:start` + `pnpm db:migrate`).

### Banco de dados (migration `add_learning_system`)

- `assistant_conversations`
- `conversation_embeddings` (vector 1536)
- `simulation_runs` / `simulation_evaluations`
- `prompt_versions`
- `assistant_knowledge`

Requer no PostgreSQL: `CREATE EXTENSION IF NOT EXISTS vector;`

---

## 13. Frontend web — rotas

| Rota | Página | Acesso |
|------|--------|--------|
| `/login` | Login | Público |
| `/register` | Cadastro tenant | Público |
| `/forgot-password` | Esqueci senha | Público |
| `/reset-password` | Redefinir senha | Público |
| `/` | Dashboard | Autenticado |
| `/vehicles` | Estoque | Autenticado |
| `/vehicles/:id` | Detalhe veículo | Autenticado |
| `/leads` | Leads | Autenticado |
| `/leads/:id` | Detalhe lead | Autenticado |
| `/pipeline` | Pipeline Kanban | Autenticado |
| `/deals` | Negócios | Autenticado |
| `/customers` | Clientes | Autenticado |
| `/finance` | Financeiro | Autenticado |
| `/campaigns` | Campanhas | Autenticado |
| `/automations` | Automações | Autenticado |
| `/learning` | Aprendizagem IA | ADMIN, MANAGER |
| `/docs` | Central de ajuda | Autenticado |
| `/settings` | Configurações | Autenticado |

**Stack UI:** React 18, Vite, Tailwind, shadcn/ui, Tremor (gráficos), TanStack Query, Zustand, `@hello-pangea/dnd` (Kanban).

---

## 14. Modo desenvolvimento sem backend

Com `VITE_MOCK_MODE=true` em `apps/web/.env.local`:

- Dados fictícios de `@autocrm/shared` (mock-data)
- Login aceita credenciais demo
- Assistente responde localmente por palavras-chave
- Não exige PostgreSQL, Redis nem n8n

Útil para UI/UX e demos.

---

## 15. Pacote `@autocrm/shared`

Tipos TypeScript, schemas Zod, utilitários (CPF/CNPJ, formatação BRL), constantes de negócio e **dados mock** centralizados — usados pela API, web e testes.

---

## 16. Documentação relacionada

| Documento | Conteúdo |
|-----------|----------|
| [TECHNICAL.md](./TECHNICAL.md) | Arquitetura, API detalhada, Prisma, segurança |
| [INTEGRATIONS.md](./INTEGRATIONS.md) | n8n, Claude, Redis, pgvector, Voyage |
| [PHASE2_REPORT.md](./PHASE2_REPORT.md) | Relatório Phase 2 |
| [AUDIT.md](../AUDIT.md) | Auditoria e correções |
| `/docs` (Scalar) | OpenAPI interativo em runtime |

---

*Última atualização: maio/2026.*
