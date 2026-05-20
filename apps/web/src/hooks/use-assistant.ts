import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useChat, type Message } from '@ai-sdk/react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/auth.store';
import { useAssistantStore } from '@/stores/assistant.store';
import { IS_MOCK_MODE } from '@/lib/use-mock-mode';
import { applyToolResult, parseToolResult } from '@/lib/assistant-client-actions';
import {
  MOCK_DASHBOARD,
  MOCK_INSIGHTS,
  MOCK_LEADS,
  MOCK_VEHICLES,
} from '@autocrm/shared';
import { mockDelay } from '@/lib/mock-api';
import { api } from '@/lib/api';

const API_BASE = import.meta.env.VITE_API_URL ?? '/api/v1';
const ASSISTANT_ENABLED = import.meta.env.VITE_ASSISTANT_ENABLED !== 'false';

export type AssistantChatMessage = Message;

export interface AssistantChatHelpers {
  messages: AssistantChatMessage[];
  input: string;
  setInput: (value: string) => void;
  handleSubmit: (e?: { preventDefault?: () => void }) => void;
  isLoading: boolean;
  stop: () => void;
  setMessages: (messages: AssistantChatMessage[]) => void;
  clearHistory: () => void;
  error?: Error;
}

export function useAssistantEnabled() {
  return ASSISTANT_ENABLED;
}

function useMockAssistantChat(): AssistantChatHelpers {
  const [messages, setMessages] = useState<AssistantChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();

  const append = useCallback(
    async (userText: string) => {
      const userMsg: AssistantChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        content: userText,
      };
      setMessages((prev) => [...prev, userMsg]);
      setIsLoading(true);
      await mockDelay(null, 400);

      const lower = userText.toLowerCase();
      let reply =
        'Posso ajudar com estoque, leads, financeiro e navegação no AutoCRM (modo mock).';

      if (lower.includes('negócio') || lower.includes('resumo') || lower.includes('hoje')) {
        const d = MOCK_DASHBOARD;
        reply = `Hoje: ${d.leads.today} leads novos, ${d.deals.month} vendas (R$ ${d.deals.revenue.toLocaleString('pt-BR')}), saldo R$ ${d.finance.cashBalance.toLocaleString('pt-BR')}.`;
      } else if (lower.includes('automação') || lower.includes('automacao')) {
        applyToolResult(
          { success: true, action: 'navigate', target: '/automations', message: '' },
          navigate,
        );
        reply = 'Abrindo automações.';
      } else if (lower.includes('financeiro') || lower.includes('finance')) {
        applyToolResult(
          { success: true, action: 'navigate', target: '/finance', message: '' },
          navigate,
        );
        reply = 'Abrindo o financeiro.';
      } else if (lower.includes('veículo') || lower.includes('estoque')) {
        const list = MOCK_VEHICLES.filter((v) => v.status === 'AVAILABLE')
          .slice(0, 3)
          .map((v) => `• ${v.brand} ${v.model} — R$ ${v.salePrice.toLocaleString('pt-BR')}`)
          .join('\n');
        reply = `Veículos disponíveis (mock):\n${list}`;
      } else if (lower.includes('quente') || lower.includes('lead')) {
        const hot = MOCK_LEADS.filter((l) => l.aiClassification === 'HOT');
        reply = `Leads quentes: ${hot.map((l) => l.name).join(', ')}.`;
      } else if (lower.includes('faturamento')) {
        reply = `Faturamento do mês: R$ ${MOCK_DASHBOARD.finance.monthRevenue.toLocaleString('pt-BR')}.`;
      } else if (MOCK_INSIGHTS[0]) {
        reply = `${MOCK_INSIGHTS[0].title}: ${MOCK_INSIGHTS[0].description}`;
      }

      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: 'assistant', content: reply },
      ]);
      setIsLoading(false);
    },
    [navigate],
  );

  const handleSubmit = useCallback(
    (e?: { preventDefault?: () => void }) => {
      e?.preventDefault?.();
      const text = input.trim();
      if (!text || isLoading) return;
      setInput('');
      void append(text);
    },
    [append, input, isLoading],
  );

  const clearHistory = useCallback(() => setMessages([]), []);

  return {
    messages,
    input,
    setInput,
    handleSubmit,
    isLoading,
    stop: () => setIsLoading(false),
    setMessages,
    clearHistory,
  };
}

function useRealAssistantChat(): AssistantChatHelpers {
  const navigate = useNavigate();
  const pageContext = useAssistantStore((s) => s.pageContext);
  const accessToken = useAuthStore((s) => s.accessToken);
  const processedTools = useRef(new Set<string>());
  const sessionIdRef = useRef(
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `sess-${Date.now()}`,
  );
  const lastConversationIdRef = useRef<string | null>(null);

  const headers = useMemo(
    () => (accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined),
    [accessToken],
  );

  const messagesRef = useRef<AssistantChatMessage[]>([]);

  const chat = useChat({
    api: `${API_BASE}/assistant/chat`,
    headers,
    body: { pageContext },
    maxSteps: 5,
    onFinish: () => {
      void persistConversation(
        sessionIdRef.current,
        messagesRef.current,
        pageContext,
        lastConversationIdRef,
      );
    },
  });

  useEffect(() => {
    messagesRef.current = chat.messages;
  }, [chat.messages]);

  useEffect(() => {
    for (const msg of chat.messages) {
      const invocations = msg.toolInvocations;
      if (!invocations?.length) continue;
      for (const inv of invocations) {
        if (inv.state !== 'result' || !inv.toolCallId) continue;
        if (processedTools.current.has(inv.toolCallId)) continue;
        processedTools.current.add(inv.toolCallId);
        applyToolResult(parseToolResult(inv.result), navigate);
      }
    }
  }, [chat.messages, navigate]);

  const clearHistory = useCallback(() => {
    processedTools.current.clear();
    chat.setMessages([]);
  }, [chat]);

  return {
    messages: chat.messages,
    input: chat.input,
    setInput: chat.setInput,
    handleSubmit: chat.handleSubmit,
    isLoading: chat.isLoading,
    stop: chat.stop,
    setMessages: chat.setMessages,
    clearHistory,
    error: chat.error,
  };
}

async function persistConversation(
  sessionId: string,
  messages: AssistantChatMessage[],
  pageContext: ReturnType<typeof useAssistantStore.getState>['pageContext'],
  idRef: React.MutableRefObject<string | null>,
): Promise<void> {
  const payload = messages
    .filter((m) => m.role === 'user' || m.role === 'assistant')
    .map((m) => ({
      role: m.role,
      content: typeof m.content === 'string' ? m.content : '',
    }))
    .filter((m) => m.content.length > 0);

  if (payload.length === 0) return;

  try {
    const res = await api.post<{ conversationId: string }>('/learning/conversations', {
      sessionId,
      messages: payload,
      pageContext: pageContext ?? undefined,
    });
    idRef.current = res.data.conversationId;
    useAssistantStore.getState().setLastConversationId(res.data.conversationId);
  } catch {
    // Memória opcional — não bloqueia o chat
  }
}

export function useAssistantChat(): AssistantChatHelpers {
  const mock = useMockAssistantChat();
  const real = useRealAssistantChat();
  return IS_MOCK_MODE ? mock : real;
}
