import { useState } from 'react';
import { ThumbsDown, ThumbsUp } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { useAssistantStore } from '@/stores/assistant.store';
import { IS_MOCK_MODE } from '@/lib/use-mock-mode';

export function AssistantFeedback() {
  const conversationId = useAssistantStore((s) => s.lastConversationId);
  const [rated, setRated] = useState(false);

  if (IS_MOCK_MODE || !conversationId || rated) return null;

  const rate = async (rating: number) => {
    try {
      await api.post(`/learning/conversations/${conversationId}/rate`, { rating });
      setRated(true);
      toast.success('Obrigado pelo feedback!');
    } catch {
      toast.error('Não foi possível enviar o feedback');
    }
  };

  return (
    <div className="flex items-center justify-center gap-2 py-2 border-t border-slate-100 text-xs text-slate-500">
      <span>Esta resposta foi útil?</span>
      <button
        type="button"
        onClick={() => void rate(5)}
        className="p-1.5 rounded-md hover:bg-emerald-50 text-emerald-600"
        aria-label="Útil"
      >
        <ThumbsUp className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={() => void rate(2)}
        className="p-1.5 rounded-md hover:bg-red-50 text-red-600"
        aria-label="Não útil"
      >
        <ThumbsDown className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
