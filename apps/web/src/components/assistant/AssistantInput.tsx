import type { FormEvent, KeyboardEvent } from 'react';
import { BarChart3, Car, Send, Square, UserPlus } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Props {
  input: string;
  setInput: (v: string) => void;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
  isLoading: boolean;
  onStop: () => void;
}

const QUICK = [
  { icon: BarChart3, label: 'Resumo', prompt: 'Me dê um resumo do negócio hoje' },
  { icon: UserPlus, label: 'Novo lead', prompt: 'Quero registrar um novo lead' },
  { icon: Car, label: 'Estoque', prompt: 'Quantos veículos disponíveis temos?' },
];

export function AssistantInput({ input, setInput, onSubmit, isLoading, onStop }: Props) {
  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (input.trim() && !isLoading) {
        onSubmit(e as unknown as FormEvent<HTMLFormElement>);
      }
    }
  };

  return (
    <div className="px-3 pb-3 pt-2 border-t border-slate-100 shrink-0">
      <div className="flex gap-1.5 mb-2 overflow-x-auto pb-1">
        {QUICK.map((a) => {
          const Icon = a.icon;
          return (
            <button
              key={a.label}
              type="button"
              onClick={() => setInput(a.prompt)}
              className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 hover:bg-purple-100 text-xs text-slate-600 hover:text-purple-700 whitespace-nowrap shrink-0 transition-colors"
            >
              <Icon className="w-3 h-3" />
              {a.label}
            </button>
          );
        })}
      </div>

      <form onSubmit={onSubmit} className="flex items-end gap-2">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Pergunte ou peça uma ação..."
          rows={1}
          className={cn(
            'flex-1 resize-none rounded-xl px-3.5 py-2.5 text-sm',
            'bg-slate-100 border border-transparent focus:border-purple-300 focus:outline-none',
            'placeholder:text-slate-400 max-h-28',
          )}
        />
        <button
          type={isLoading ? 'button' : 'submit'}
          onClick={isLoading ? onStop : undefined}
          disabled={!isLoading && !input.trim()}
          className={cn(
            'w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-all',
            isLoading
              ? 'bg-red-100 text-red-600'
              : input.trim()
                ? 'bg-purple-600 text-white hover:bg-purple-700'
                : 'bg-slate-100 text-slate-300 cursor-not-allowed',
          )}
        >
          {isLoading ? <Square className="w-4 h-4" /> : <Send className="w-4 h-4" />}
        </button>
      </form>
      <p className="text-center text-[10px] text-slate-400 mt-1.5">Enter envia · Shift+Enter nova linha</p>
    </div>
  );
}
