export interface AssistantPageContext {
  route: string;
  title: string;
  entityId?: string;
  entityType?: string;
}

export interface AssistantChatBody {
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  pageContext?: AssistantPageContext;
}

export interface ToolResultPayload {
  success: boolean;
  data?: unknown;
  action?: 'navigate' | 'open_form' | 'show_data' | 'fill_form';
  target?: string;
  message: string;
}
