# AutoCRM — Relatório Fases 3 a 6

**Data:** 20/05/2026

---

## Resumo

| Fase | Foco | Status |
|------|------|--------|
| **3** | Backend avançado (FIPE, exports, n8n provision, testes) | ✅ Implementado |
| **4** | Frontend completo (Kanban, financeiro, dashboard) | ✅ Implementado |
| **5** | CI, segurança, soft delete | ✅ Implementado |
| **6** | Observabilidade (OTEL hook) | ✅ Base |

---

## Fase 3 — Backend avançado

### Entregas
- **FIPE** (`apps/api/src/config/fipe.ts`): lookup Parallelum com cache Redis 7 dias; atualização async no `POST /vehicles`
- **Soft delete** veículos: campo `deletedAt` no schema; `DELETE /vehicles/:id` arquiva (409 se lead/deal ativo)
- **Export CSV**: `GET /vehicles/export`, `GET /finance/export` (streaming)
- **n8n provision** (`n8n-provision.service.ts`): importa templates de `n8n/workflows/` no registro
- **Validação CPF/CNPJ** em clientes (Zod refine)
- **Testes**: 8 testes Vitest (schemas + margin)

### Comandos
```bash
pnpm db:push          # aplica deletedAt
pnpm --filter @autocrm/api test
```

---

## Fase 4 — Frontend

### Entregas
- **Leads Kanban** com drag-and-drop HTML5 + `POST /pipeline/move`
- **Pipeline** com toggle leads/deals
- **Dashboard** consumindo `/dashboard/overview` (KPIs reais)
- **Financeiro** com abas: lançamentos, fluxo de caixa, DRE
- **Campanhas** listando ROI
- **queryKeys** factory para React Query

### Páginas atualizadas
- `LeadsPage.tsx`, `PipelinePage.tsx`, `DashboardPage.tsx`, `FinancePage.tsx`, `CampaignsPage.tsx`
- Componente `components/leads/LeadKanban.tsx`

---

## Fase 5 — Performance e segurança

### Entregas
- **GitHub Actions** (`.github/workflows/ci.yml`): migrate, typecheck, test, build
- **Rate limit auth**: 10 req/min por IP em `/auth/*`
- **Rate limit tenant**: 1000 req/min (já existente)
- **Soft delete** veículos (não remove fotos do storage — preserva histórico)

---

## Fase 6 — Observabilidade

### Entregas
- **`initTelemetry()`** em `server.ts` — log quando `OTEL_EXPORTER_OTLP_ENDPOINT` está definido
- Para tracing completo: instalar pacotes OpenTelemetry SDK e apontar endpoint

---

## Validação

| Check | Resultado |
|-------|-----------|
| `prisma db push` | OK (`deletedAt`) |
| API `tsc --noEmit` | OK |
| Web `tsc --noEmit` | OK |
| API Vitest | 8/8 |
| Web build | Executar localmente |

---

## Pendências menores (pós-fases)

- Formulários modais criar/editar veículo e lead no frontend
- Testes de integração E2E com banco de teste (`TEST_DATABASE_URL`)
- OCR documentos (Claude vision) — endpoint stub
- Publish OLX/Webmotors — requer credenciais externas
- OpenTelemetry SDK packages para export real de traces

---

## Credenciais demo

- **Tenant:** `auto-sucesso`
- **Login:** `admin@demo.com` / `Demo@123`
