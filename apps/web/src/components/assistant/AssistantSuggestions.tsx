import {
  BarChart3,
  Car,
  Flame,
  HelpCircle,
  Phone,
  Plus,
  Search,
  AlertTriangle,
  Trophy,
  UserPlus,
  type LucideIcon,
} from 'lucide-react';
import type { AssistantSuggestion } from '@/types/assistant.types';

const ICON_MAP: Record<string, LucideIcon> = {
  chart: BarChart3,
  users: UserPlus,
  car: Car,
  plus: Plus,
  search: Search,
  alert: AlertTriangle,
  flame: Flame,
  phone: Phone,
  calendar: BarChart3,
  trophy: Trophy,
  coin: BarChart3,
  help: HelpCircle,
  'user-plus': UserPlus,
  zap: BarChart3,
};

interface AssistantSuggestionsProps {
  suggestions: AssistantSuggestion[];
  onSelect: (prompt: string) => void;
}

export function AssistantSuggestions({ suggestions, onSelect }: AssistantSuggestionsProps) {
  return (
    <div className="flex flex-col gap-2">
      {suggestions.map((s) => {
        const Icon = ICON_MAP[s.icon] ?? HelpCircle;
        return (
          <button
            key={s.label}
            type="button"
            onClick={() => onSelect(s.prompt)}
            className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 hover:bg-purple-50 border border-slate-200 hover:border-purple-200 text-left transition-colors group w-full"
          >
            <Icon className="w-4 h-4 text-slate-400 group-hover:text-purple-600 shrink-0" />
            <span className="text-xs text-slate-700 flex-1">{s.label}</span>
          </button>
        );
      })}
    </div>
  );
}
