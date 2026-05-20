import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { Bot, Minus, Trash2, X } from 'lucide-react';
import { useAssistantStore } from '@/stores/assistant.store';
import { useAssistantChat, useAssistantEnabled } from '@/hooks/use-assistant';
import { PAGE_SUGGESTIONS } from '@/types/assistant.types';
import { AssistantMessage } from './AssistantMessage';
import { AssistantInput } from './AssistantInput';
import { AssistantSuggestions } from './AssistantSuggestions';
import { AssistantFeedback } from './AssistantFeedback';
import { cn } from '@/lib/utils';
import { IS_MOCK_MODE } from '@/lib/use-mock-mode';

export function AssistantPanel() {
  const enabled = useAssistantEnabled();
  const { isOpen, isMinimized, close, minimize } = useAssistantStore();
  const location = useLocation();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const {
    messages,
    input,
    setInput,
    handleSubmit,
    isLoading,
    stop,
    setMessages,
    clearHistory,
  } = useAssistantChat();

  const route = location.pathname;
  const baseRoute =
    route.startsWith('/vehicles/') && route !== '/vehicles'
      ? '/vehicles'
      : route.startsWith('/leads/') && route !== '/leads'
        ? '/leads'
        : route;
  const suggestions =
    PAGE_SUGGESTIONS[route] ?? PAGE_SUGGESTIONS[baseRoute] ?? PAGE_SUGGESTIONS.default;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  if (!enabled || !isOpen) return null;

  const onSuggestion = (prompt: string) => {
    setInput(prompt);
    handleSubmit({ preventDefault: () => undefined } as React.FormEvent<HTMLFormElement>);
  };

  return (
    <div
      className={cn(
        'fixed z-50 bg-white border border-slate-200 shadow-2xl flex flex-col transition-all duration-300',
        'bottom-0 right-0 sm:bottom-6 sm:right-6 sm:rounded-2xl',
        'w-full sm:w-[420px]',
        isMinimized ? 'h-14 sm:h-14' : 'h-full sm:h-[min(600px,calc(100vh-3rem))]',
      )}
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 shrink-0 sm:rounded-t-2xl">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full bg-purple-100 flex items-center justify-center shrink-0">
            <Bot className="w-4 h-4 text-purple-600" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 truncate">AutoAssistente</p>
            <p className="text-xs text-slate-500 truncate">
              {isLoading ? 'Pensando...' : IS_MOCK_MODE ? 'Modo mock' : 'Claude · AutoCRM'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              clearHistory();
              setMessages([]);
              useAssistantStore.getState().setLastConversationId(null);
            }}
            className="p-2 rounded-lg hover:bg-slate-100 text-slate-500"
            title="Limpar conversa"
          >
            <Trash2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={minimize}
            className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 hidden sm:block"
            title="Minimizar"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={close}
            className="p-2 rounded-lg hover:bg-slate-100 text-slate-500"
            title="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {!isMinimized && (
        <>
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4 min-h-0">
            {messages.length === 0 && (
              <div className="text-center py-4">
                <div className="w-14 h-14 rounded-full bg-purple-50 flex items-center justify-center mx-auto mb-3">
                  <Bot className="w-7 h-7 text-purple-500" />
                </div>
                <p className="text-sm font-medium text-slate-900">Olá! Sou o AutoAssistente.</p>
                <p className="text-xs text-slate-500 mt-1 max-w-[280px] mx-auto">
                  Posso buscar dados, criar leads, navegar no sistema e gerar insights.
                </p>
                <div className="mt-4 text-left">
                  <AssistantSuggestions suggestions={suggestions} onSelect={onSuggestion} />
                </div>
              </div>
            )}

            {messages.map((msg) => (
              <AssistantMessage key={msg.id} message={msg} />
            ))}

            {isLoading && messages[messages.length - 1]?.role === 'user' && (
              <div className="flex items-center gap-2 text-slate-400 text-xs">
                <Bot className="w-4 h-4 text-purple-500" />
                <span className="animate-pulse">Processando...</span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          <AssistantFeedback />

          <AssistantInput
            input={input}
            setInput={setInput}
            onSubmit={(e) => handleSubmit(e)}
            isLoading={isLoading}
            onStop={stop}
          />
        </>
      )}
    </div>
  );
}
