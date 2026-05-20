export interface DocFeatureRow {
  name: string;
  api: boolean;
  web: boolean;
  description?: string;
}

export interface DocRouteLink {
  path: string;
  label: string;
}

export interface DocSection {
  id: string;
  title: string;
  summary: string;
  features?: DocFeatureRow[];
  bullets?: string[];
  routes?: DocRouteLink[];
  tips?: string[];
  note?: string;
}

export const HELP_SECTIONS: DocSection[] = [
  {
    id: 'overview',
    title: 'Visão geral',
    summary:
      'O AutoCRM é um SaaS multi-tenant para lojas de veículos no Brasil. Cada empresa (tenant) tem dados isolados. O sistema cobre estoque, CRM, pipeline, financeiro, campanhas, automações n8n, IA (Claude) e um assistente conversacional integrado à interface.',
    bullets: [
      'Multi-tenancy: todos os dados filtrados por tenant',
      'Papéis: SUPER_ADMIN, ADMIN, MANAGER, SALESPERSON, FINANCIAL, VIEWER',
      'Stack: React + Fastify + PostgreSQL + Redis + Prisma',
      'Demo (seed): admin@demo.com / Demo@123 — tenant auto-sucesso',
    ],
    routes: [
      { path: '/', label: 'Dashboard' },
      { path: '/settings', label: 'Configurações' },
    ],
  },
  {
    id: 'auth',
    title: 'Autenticação e segurança',
    summary: 'Login com JWT, refresh rotativo, RBAC e auditoria em mutações importantes.',
    features: [
      { name: 'Login / logout', api: true, web: true },
      { name: 'Registro de tenant', api: true, web: true },
      { name: 'Recuperação de senha', api: true, web: true },
      { name: 'Perfil (/auth/me)', api: true, web: true },
      { name: 'RBAC por papel', api: true, web: true },
      { name: 'Rate limiting', api: true, web: false },
      { name: 'AuditLog', api: true, web: false },
    ],
    routes: [
      { path: '/login', label: 'Login' },
      { path: '/register', label: 'Cadastro' },
      { path: '/forgot-password', label: 'Esqueci senha' },
    ],
    tips: [
      'Access token expira em ~15 min; o refresh é automático no cliente.',
      'Rotas sensíveis (ex.: /learning) exigem ADMIN ou MANAGER.',
    ],
  },
  {
    id: 'vehicles',
    title: 'Estoque de veículos',
    summary: 'Gestão completa do estoque com status, margem, fotos e recursos de IA para descrição e preço.',
    features: [
      { name: 'Listagem com filtros', api: true, web: true },
      { name: 'Detalhe do veículo', api: true, web: true },
      { name: 'CRUD veículo', api: true, web: false, description: 'Parcial na web' },
      { name: 'Upload de fotos', api: true, web: false },
      { name: 'Despesas e manutenções', api: true, web: false },
      { name: 'Alertas estoque parado', api: true, web: true },
      { name: 'Descrição por IA', api: true, web: true, description: 'Via assistente' },
      { name: 'Sugestão de preço (IA)', api: true, web: true, description: 'Via assistente' },
    ],
    bullets: [
      'Status: AVAILABLE, RESERVED, SOLD, PREPARATION, etc.',
      'Margem e dias em estoque calculados no backend.',
    ],
    routes: [
      { path: '/vehicles', label: 'Estoque' },
      { path: '/vehicles/:id', label: 'Detalhe' },
    ],
    tips: ['No dashboard, alertas de veículos parados > 30 dias levam ao estoque.'],
  },
  {
    id: 'leads',
    title: 'CRM — Leads',
    summary: 'Captação, qualificação, score IA e integração com webhooks (n8n, Meta, WhatsApp, etc.).',
    features: [
      { name: 'Listagem e busca', api: true, web: true },
      { name: 'Detalhe e timeline', api: true, web: true },
      { name: 'Criação e edição', api: true, web: true },
      { name: 'Kanban / funil', api: true, web: true },
      { name: 'Auto-assign round-robin', api: true, web: false },
      { name: 'Score e classificação IA', api: true, web: true },
      { name: 'Webhook ingestão', api: true, web: false },
      { name: 'Dedup por telefone', api: true, web: false },
    ],
    bullets: [
      'Origens: WhatsApp, Meta Ads, Google, OLX, Webmotors, telefone, balcão, site…',
      'Classificação IA: HOT / WARM / COLD com score 0–100.',
    ],
    routes: [
      { path: '/leads', label: 'Leads' },
      { path: '/leads/:id', label: 'Detalhe do lead' },
      { path: '/pipeline', label: 'Pipeline' },
    ],
  },
  {
    id: 'deals',
    title: 'Pipeline e negócios',
    summary: 'Kanban de leads e deals, drag-and-drop, fechamento e comissões automáticas.',
    features: [
      { name: 'Kanban leads', api: true, web: true },
      { name: 'Kanban deals', api: true, web: true },
      { name: 'Mover card (D&D)', api: true, web: true },
      { name: 'Criar deal do lead', api: true, web: false },
      { name: 'Fechamento WON / LOST', api: true, web: true },
      { name: 'Comissão automática (WON)', api: true, web: false },
    ],
    routes: [
      { path: '/pipeline', label: 'Pipeline' },
      { path: '/deals', label: 'Negócios' },
    ],
  },
  {
    id: 'customers',
    title: 'Clientes',
    summary: 'Cadastro de clientes, interações e vínculo com negócios fechados.',
    features: [
      { name: 'Listagem', api: true, web: true },
      { name: 'CRUD', api: true, web: false, description: 'Parcial' },
      { name: 'Interações', api: true, web: false },
      { name: 'Documentos', api: true, web: false },
    ],
    routes: [{ path: '/customers', label: 'Clientes' }],
  },
  {
    id: 'finance',
    title: 'Financeiro',
    summary: 'Lançamentos, fluxo de caixa, DRE e relatórios de lucro por veículo e vendedor.',
    features: [
      { name: 'Receitas e despesas', api: true, web: true },
      { name: 'Marcar como pago', api: true, web: true },
      { name: 'Fluxo de caixa', api: true, web: true },
      { name: 'DRE', api: true, web: true },
      { name: 'Lucro por veículo', api: true, web: false },
      { name: 'Performance vendedores', api: true, web: false },
      { name: 'Exportação', api: true, web: true },
    ],
    routes: [{ path: '/finance', label: 'Financeiro' }],
    tips: ['O assistente responde “fluxo de caixa” e contas vencendo com get_financial_summary.'],
  },
  {
    id: 'dashboard',
    title: 'Dashboard e BI',
    summary: 'KPIs em tempo real, gráficos de vendas, estoque e leads, insights de IA e cache Redis.',
    features: [
      { name: 'Overview (KPIs)', api: true, web: true },
      { name: 'Vendas por período', api: true, web: true },
      { name: 'Estoque por status', api: true, web: true },
      { name: 'Leads / funil', api: true, web: true },
      { name: 'Insights IA', api: true, web: true },
      { name: 'Cache Redis (5 min)', api: true, web: false },
    ],
    routes: [{ path: '/', label: 'Dashboard' }],
  },
  {
    id: 'campaigns',
    title: 'Campanhas',
    summary: 'Campanhas de anúncio, métricas e ROI. Sync Meta/Google planejado no schema.',
    features: [
      { name: 'Listagem', api: true, web: true },
      { name: 'Métricas / ROI', api: true, web: true },
      { name: 'Sync Meta/Google', api: false, web: false, description: 'Planejado' },
    ],
    routes: [{ path: '/campaigns', label: 'Campanhas' }],
  },
  {
    id: 'automations',
    title: 'Automações (n8n)',
    summary: 'Workflows por tenant, logs e triggers em novos leads. Sem Docker/n8n o restante do sistema funciona.',
    features: [
      { name: 'CRUD automações', api: true, web: true },
      { name: 'Logs de execução', api: true, web: true },
      { name: 'Trigger interno', api: true, web: false },
      { name: 'Provisionamento tenant', api: true, web: false },
    ],
    routes: [{ path: '/automations', label: 'Automações' }],
    note: 'Health check reporta n8n: skipped quando o serviço não está configurado.',
  },
  {
    id: 'ai',
    title: 'Inteligência artificial',
    summary: 'Endpoints Claude via Vercel AI SDK. Requer ANTHROPIC_API_KEY no servidor.',
    bullets: [
      'POST /ai/leads/:id/summary — resumo do lead',
      'POST /ai/leads/:id/next-best-action — próxima ação',
      'POST /ai/leads/:id/score — score 0–100 + HOT/WARM/COLD',
      'POST /ai/vehicles/:id/suggest-price — preço sugerido',
      'POST /ai/vehicles/:id/generate-description — descrição (streaming)',
      'GET /ai/insights — insights do tenant',
    ],
    tips: ['Sonnet é o modelo padrão; Opus para análises mais pesadas.'],
  },
  {
    id: 'assistant',
    title: 'AutoAssistente IA',
    summary:
      'Chat flutuante em português em todas as páginas autenticadas. Executa ações reais no sistema via tool calling.',
    features: [
      { name: 'Botão flutuante + painel', api: false, web: true },
      { name: 'Sugestões por página', api: false, web: true },
      { name: 'navigate_to, search_*, create_lead', api: true, web: true },
      { name: 'Dashboard e financeiro', api: true, web: true },
      { name: 'Modo mock (sem API)', api: false, web: true },
    ],
    bullets: [
      'API: POST /api/v1/assistant/chat (streaming)',
      'RAG: injeta estoque, leads e financeiro reais no prompt',
      'Memória: conversas salvas em /learning/conversations',
      'Variáveis: VITE_ASSISTANT_ENABLED, VITE_MOCK_MODE',
    ],
    tips: [
      'Diga “me leva para o financeiro” ou “quais leads estão quentes?”',
      'Em mock mode, respostas locais por palavras-chave.',
    ],
  },
  {
    id: 'learning',
    title: 'Aprendizagem contínua',
    summary:
      'Simulação com 500+ cenários, avaliação automática, RAG, pgvector e otimização de system prompt. Acesso ADMIN/MANAGER.',
    features: [
      { name: 'Simulação de conversas', api: true, web: true },
      { name: 'Dashboard pass rate', api: true, web: true },
      { name: 'Otimizar prompt', api: true, web: false },
      { name: 'Base de conhecimento', api: true, web: false },
      { name: 'Memória vetorial', api: true, web: false },
    ],
    bullets: [
      'CLI: npm run simulate (em apps/api)',
      'PostgreSQL: CREATE EXTENSION vector;',
      'VOYAGE_API_KEY opcional para embeddings',
    ],
    routes: [{ path: '/learning', label: 'Aprendizagem IA' }],
    note: 'Simulações consomem créditos Anthropic — use --max=50 em testes.',
  },
  {
    id: 'routes',
    title: 'Mapa de rotas',
    summary: 'Todas as páginas disponíveis no frontend autenticado.',
    routes: [
      { path: '/', label: 'Dashboard' },
      { path: '/vehicles', label: 'Estoque' },
      { path: '/leads', label: 'Leads' },
      { path: '/pipeline', label: 'Pipeline' },
      { path: '/deals', label: 'Negócios' },
      { path: '/customers', label: 'Clientes' },
      { path: '/finance', label: 'Financeiro' },
      { path: '/campaigns', label: 'Campanhas' },
      { path: '/automations', label: 'Automações' },
      { path: '/learning', label: 'Aprendizagem (ADMIN)' },
      { path: '/settings', label: 'Configurações' },
      { path: '/docs', label: 'Esta central de ajuda' },
    ],
  },
  {
    id: 'mock',
    title: 'Modo desenvolvimento',
    summary: 'Com VITE_MOCK_MODE=true não é necessário PostgreSQL, Redis nem n8n para testar a interface.',
    bullets: [
      'Dados de @autocrm/shared (mock-data)',
      'Login aceita credenciais demo',
      'Assistente responde localmente',
      'Ideal para UI/UX e demos comerciais',
    ],
    tips: ['Configure em apps/web/.env.local'],
  },
];

export const HELP_SECTION_IDS = HELP_SECTIONS.map((s) => s.id);

export function getHelpSection(id: string): DocSection | undefined {
  return HELP_SECTIONS.find((s) => s.id === id);
}
