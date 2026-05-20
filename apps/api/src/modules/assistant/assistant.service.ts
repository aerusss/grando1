import { prisma } from '@autocrm/database';
import type { AssistantPageContext } from './assistant.types.js';

interface BuildSystemPromptParams {
  tenantId: string;
  userName: string;
  userRole: string;
  pageContext?: AssistantPageContext;
}

const ROLE_DESCRIPTIONS: Record<string, string> = {
  SUPER_ADMIN: 'acesso total ao sistema',
  ADMIN: 'acesso total ao sistema',
  MANAGER: 'gerenciamento de equipe e relatórios',
  SALESPERSON: 'gestão de leads e negócios',
  FINANCIAL: 'módulo financeiro completo',
  VIEWER: 'somente visualização',
};

export async function resolveUserName(userId: string, tenantId: string, email: string): Promise<string> {
  const user = await prisma.user.findFirst({
    where: { id: userId, tenantId },
    select: { name: true },
  });
  return user?.name ?? email;
}

export function buildSystemPrompt(params: BuildSystemPromptParams): string {
  const { userName, userRole, pageContext } = params;

  const pageInfo = pageContext
    ? `O usuário está em: ${pageContext.title} (${pageContext.route})${
        pageContext.entityId ? ` — entidade ${pageContext.entityType} id ${pageContext.entityId}` : ''
      }`
    : 'Página atual desconhecida.';

  const today = new Date().toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return `Você é o AutoAssistente, assistente inteligente do AutoCRM (SaaS para lojas de veículos no Brasil).

IDENTIDADE:
- Especialista em mercado automotivo brasileiro e no AutoCRM
- Responda sempre em português brasileiro, tom profissional e amigável
- Seja conciso; use listas quando útil

USUÁRIO:
- Nome: ${userName}
- Perfil: ${userRole} (${ROLE_DESCRIPTIONS[userRole] ?? 'acesso padrão'})
- ${pageInfo}

FERRAMENTAS:
Use as tools para agir no sistema quando o usuário pedir ações (buscar, criar, navegar, relatórios).
- navigate_to: retorna instrução de navegação (o app navega automaticamente)
- search_vehicles / search_leads: busca dados reais do tenant
- create_lead: crie leads após confirmar nome e telefone com o usuário
- get_dashboard_summary / get_financial_summary: KPIs e financeiro
- score_lead / suggest_vehicle_price / generate_vehicle_description: IA do AutoCRM
- open_form: abre formulários no app
- check_lead_duplicate: antes de criar lead
- get_stopped_vehicles: veículos parados no estoque

REGRAS:
1. Execute tools em vez de inventar dados
2. Confirme dados antes de create_lead
3. Após uma ação, sugira o próximo passo
4. Não delete registros sem confirmação explícita
5. Não acesse dados de outros tenants

Hoje é ${today}.`;
}
