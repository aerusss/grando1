import { Bot } from 'lucide-react';
import { useAssistantStore } from '@/stores/assistant.store';
import { useAssistantEnabled } from '@/hooks/use-assistant';
import { cn } from '@/lib/utils';

export function AssistantButton() {
  const enabled = useAssistantEnabled();
  const { isOpen, open, hasUnreadMessage } = useAssistantStore();

  if (!enabled || isOpen) return null;

  return (
    <button
      type="button"
      onClick={open}
      className={cn(
        'fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full',
        'bg-purple-600 hover:bg-purple-700 active:scale-95',
        'shadow-lg shadow-purple-500/30',
        'flex items-center justify-center transition-all group',
      )}
      aria-label="Abrir assistente IA"
    >
      {hasUnreadMessage && (
        <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-red-500 rounded-full border-2 border-white" />
      )}
      <Bot className="w-7 h-7 text-white group-hover:scale-110 transition-transform" />
      <span
        className={cn(
          'absolute right-16 bg-slate-900 text-white text-xs px-3 py-1.5 rounded-lg whitespace-nowrap',
          'opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none',
        )}
      >
        AutoAssistente
      </span>
    </button>
  );
}
