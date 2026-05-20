export type AssistantRole = 'user' | 'assistant' | 'tool';

export type ToolName =
  | 'navigate_to'
  | 'search_vehicles'
  | 'search_leads'
  | 'search_customers'
  | 'create_lead'
  | 'create_vehicle'
  | 'get_dashboard_summary'
  | 'get_vehicle_detail'
  | 'get_lead_detail'
  | 'get_financial_summary'
  | 'generate_vehicle_description'
  | 'score_lead'
  | 'suggest_vehicle_price'
  | 'open_form'
  | 'apply_filter'
  | 'show_report'
  | 'get_business_insights'
  | 'check_lead_duplicate'
  | 'get_stopped_vehicles';

export interface ToolResult {
  success: boolean;
  data?: unknown;
  action?: 'navigate' | 'open_form' | 'show_data' | 'fill_form';
  target?: string;
  message: string;
}

export interface AssistantMessage {
  id: string;
  role: AssistantRole;
  content: string;
  toolName?: ToolName;
  toolResult?: ToolResult;
  isStreaming?: boolean;
  timestamp: Date;
}

export interface PageContext {
  route: string;
  title: string;
  entityId?: string;
  entityType?: 'vehicle' | 'lead' | 'customer' | 'deal';
  filters?: Record<string, unknown>;
}

export interface AssistantSuggestion {
  label: string;
  prompt: string;
  icon: string;
}

export const PAGE_SUGGESTIONS: Record<string, AssistantSuggestion[]> = {
  '/': [
    { label: 'Resumo do dia', prompt: 'Como está o negócio hoje?', icon: 'chart' },
    { label: 'Leads pendentes', prompt: 'Quais leads precisam de atenção agora?', icon: 'users' },
    { label: 'Veículos parados', prompt: 'Quais veículos estão parados há mais tempo?', icon: 'car' },
  ],
  '/dashboard': [
    { label: 'Resumo do dia', prompt: 'Como está o negócio hoje?', icon: 'chart' },
    { label: 'Leads pendentes', prompt: 'Quais leads precisam de atenção agora?', icon: 'users' },
    { label: 'Veículos parados', prompt: 'Quais veículos estão parados há mais de 30 dias?', icon: 'car' },
  ],
  '/vehicles': [
    { label: 'Adicionar veículo', prompt: 'Quero cadastrar um novo veículo', icon: 'plus' },
    { label: 'Buscar Honda', prompt: 'Mostre todos os veículos Honda disponíveis', icon: 'search' },
    { label: 'Estoque parado', prompt: 'Quais veículos estão parados há mais de 30 dias?', icon: 'alert' },
  ],
  '/leads': [
    { label: 'Novo lead', prompt: 'Quero registrar um novo lead', icon: 'plus' },
    { label: 'Leads quentes', prompt: 'Mostre os leads mais quentes de hoje', icon: 'flame' },
    { label: 'Follow-up', prompt: 'Quais leads preciso contatar hoje?', icon: 'phone' },
  ],
  '/finance': [
    { label: 'Resultado do mês', prompt: 'Como está o financeiro deste mês?', icon: 'chart' },
    { label: 'Contas vencendo', prompt: 'Quais contas vencem esta semana?', icon: 'calendar' },
    { label: 'Melhor veículo', prompt: 'Qual veículo deu mais lucro este mês?', icon: 'trophy' },
  ],
  '/campaigns': [
    { label: 'Melhor campanha', prompt: 'Qual campanha está com melhor ROI?', icon: 'trophy' },
    { label: 'Custo por lead', prompt: 'Qual o CPL por plataforma este mês?', icon: 'coin' },
    { label: 'Ir para leads', prompt: 'Me mostre os leads das campanhas', icon: 'users' },
  ],
  '/automations': [
    { label: 'O que automatizar?', prompt: 'Quais automações você recomenda para minha loja?', icon: 'zap' },
  ],
  default: [
    { label: 'O que posso fazer?', prompt: 'O que você pode fazer por mim?', icon: 'help' },
    { label: 'Resumo do dia', prompt: 'Me dê um resumo do negócio hoje', icon: 'chart' },
    { label: 'Adicionar lead', prompt: 'Quero cadastrar um novo lead', icon: 'user-plus' },
  ],
};

/** Client-side actions emitted by tool results from the API stream */
export interface ClientToolAction {
  action: 'navigate' | 'open_form';
  target: string;
  prefill?: Record<string, unknown>;
}
