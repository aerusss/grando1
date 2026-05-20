import {
  ArrowRight,
  Car,
  Check,
  FormInput,
  Loader2,
  Sparkles,
  Star,
  Tag,
  Users,
  X,
  BarChart3,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface ToolInvocationLike {
  toolName: string;
  state: 'partial-call' | 'call' | 'result';
  result?: unknown;
}

const TOOL_META: Record<string, { icon: typeof Car; label: string }> = {
  navigate_to: { icon: ArrowRight, label: 'Navegando' },
  search_vehicles: { icon: Car, label: 'Buscando veículos' },
  search_leads: { icon: Users, label: 'Buscando leads' },
  create_lead: { icon: Users, label: 'Criando lead' },
  get_dashboard_summary: { icon: BarChart3, label: 'Dashboard' },
  open_form: { icon: FormInput, label: 'Abrindo formulário' },
  generate_vehicle_description: { icon: Sparkles, label: 'Gerando descrição' },
  score_lead: { icon: Star, label: 'Calculando score' },
  suggest_vehicle_price: { icon: Tag, label: 'Sugerindo preço' },
};

export function AssistantToolResult({ invocation }: { invocation: ToolInvocationLike }) {
  const meta = TOOL_META[invocation.toolName] ?? { icon: Loader2, label: 'Executando' };
  const Icon = meta.icon;
  const isLoading = invocation.state === 'call' || invocation.state === 'partial-call';
  const result = invocation.result as { success?: boolean; message?: string } | undefined;
  const isError = result && result.success === false;

  return (
    <div
      className={cn(
        'flex items-center gap-2 px-3 py-2 rounded-xl text-xs border max-w-full',
        isLoading && 'bg-blue-50 border-blue-200 text-blue-700',
        result?.success && 'bg-emerald-50 border-emerald-200 text-emerald-700',
        isError && 'bg-red-50 border-red-200 text-red-700',
        !isLoading && !result && 'bg-slate-50 border-slate-200 text-slate-600',
      )}
    >
      {isLoading ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
      ) : result?.success ? (
        <Check className="w-3.5 h-3.5 shrink-0" />
      ) : isError ? (
        <X className="w-3.5 h-3.5 shrink-0" />
      ) : (
        <Icon className="w-3.5 h-3.5 shrink-0" />
      )}
      <Icon className="w-3.5 h-3.5 shrink-0 opacity-60" />
      <span className="truncate">
        {isLoading ? `${meta.label}...` : (result?.message ?? meta.label)}
      </span>
    </div>
  );
}
