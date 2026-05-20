# AutoCRM — Integrações externas

> Referência operacional para conectar serviços de terceiros ao monorepo.  
> Catálogo de funcionalidades: [FEATURES.md](./FEATURES.md)

## Visão geral

| Integração | Uso | Variáveis | Estado |
|---|---|---|---|
| PostgreSQL | Dados principais | `DATABASE_URL` | Obrigatório |
| PostgreSQL **pgvector** | Memória do assistente | extensão `vector` | Opcional (aprendizagem) |
| Redis | Cache, filas, rate-limit | `REDIS_URL` | Obrigatório (exceto mock web) |
| Anthropic (Claude) | IA + AutoAssistente | `ANTHROPIC_API_KEY` | Opcional |
| Voyage AI | Embeddings semânticos | `VOYAGE_API_KEY` | Opcional |
| n8n | Automações e webhooks | `N8N_*` | Opcional |
| Resend / SendGrid | E-mail transacional | `RESEND_API_KEY`, `FROM_EMAIL` | Opcional |
| FIPE (Parallelum) | Preço de referência | `FIPE_API_URL` | Opcional |
| Cloudflare R2 / S3 | Upload de fotos | `STORAGE_*`, `R2_*` | Opcional |
| Meta / Google Ads | Campanhas (futuro) | `META_*`, `GOOGLE_ADS_*` | Schema only |

---

## Anthropic (Claude)

### Endpoints de IA (`/api/v1/ai`)

- `POST /ai/leads/:id/summary`
- `POST /ai/leads/:id/next-best-action`
- `POST /ai/leads/:id/score`
- `POST /ai/vehicles/:id/suggest-price`
- `POST /ai/vehicles/:id/generate-description` (streaming)
- `GET /ai/insights`

Sem `ANTHROPIC_API_KEY` as rotas retornam `AI_NOT_CONFIGURED`.

### AutoAssistente (`/api/v1/assistant/chat`)

- Streaming via Vercel AI SDK (`toDataStreamResponse`)
- System prompt enriquecido com RAG (`PromptEnricher`)
- Tool calling no servidor; navegação/form no browser

**Web:** `VITE_ASSISTANT_ENABLED=true`, `VITE_API_URL`

---

## Aprendizagem contínua

### PostgreSQL + pgvector

Antes da migration de aprendizagem:

```sql
CREATE EXTENSION IF NOT EXISTS vector;
```

Tabelas: `conversation_embeddings` (vector 1536), `simulation_runs`, `prompt_versions`, `assistant_knowledge`.

### Voyage AI (embeddings)

Opcional. Se `VOYAGE_API_KEY` ausente, `EmbeddingService` usa fallback local (vetor por palavras-chave).

### Scripts

```bash
cd apps/api
npm run simulate
npm run simulate:full
npm run optimize-prompt
```

---

## n8n

### Provisionamento por tenant

No registro de tenant, `provisionTenantN8n()` cria a tag `tenant:{tenantId}` no n8n e persiste o id em `Tenant.n8nWorkspaceId`.

### Disparo interno

```
POST /api/v1/internal/n8n/trigger
Header: X-Internal-Secret: <INTERNAL_API_SECRET>
Body: { tenantId, trigger, entityId?, entityType?, payload? }
```

Automações ativas com `n8nWebhookUrl` recebem o payload via `n8nClient.triggerWebhook`.

### Webhooks de entrada (leads)

```
POST /webhooks/leads/:source
Header: X-AutoCRM-Tenant: <tenant-slug>
Header: X-AutoCRM-Token: <token>
```

Rate-limit dedicado no webhook.

---

## Redis

- Cache do dashboard (`dashboard:{tenantId}:overview`, TTL 5 min)
- Rate-limit por tenant na API autenticada
- BullMQ filas `autocrm-lead`, `autocrm-ai`, etc. (`ENABLE_WORKERS=true`)
- Dedup/idempotência de webhooks de lead

---

## E-mail (Resend)

Fluxo de recuperação de senha envia link para `WEB_PUBLIC_URL/reset-password` quando `RESEND_API_KEY` configurado.

---

## Health check

`GET /health/ready` retorna:

```json
{
  "status": "ok|degraded",
  "database": "up|down",
  "redis": "up|down",
  "n8n": "up|down|skipped",
  "timestamp": "ISO-8601"
}
```

HTTP 503 se Postgres ou Redis estiverem indisponíveis. n8n offline → `degraded` com HTTP 200.

---

## Frontend mock (sem integrações)

`VITE_MOCK_MODE=true` — não requer Postgres, Redis, Anthropic nem n8n. Dados de `@autocrm/shared`.

---

## Testes de integração

```powershell
.\scripts\integration-test.ps1
```

Valida login, CRUD, finance, dashboard, campaigns, automations.
