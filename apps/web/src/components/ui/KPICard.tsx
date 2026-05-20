import type { LucideIcon } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface KPICardProps {
  title: string;
  value: string;
  subtitle?: string;
  trend?: 'up' | 'down' | 'neutral';
  trendValue?: string;
  icon?: LucideIcon;
  color?: string;
}

export function KPICard({ title, value, subtitle, trend, trendValue, icon: Icon, color }: KPICardProps) {
  const trendColor =
    trend === 'up' ? 'text-emerald-600' : trend === 'down' ? 'text-red-600' : 'text-slate-500';

  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm text-slate-500">{title}</p>
            <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{value}</p>
            {subtitle && <p className="text-xs text-slate-400 mt-1">{subtitle}</p>}
            {trendValue && (
              <p className={cn('text-xs mt-1 font-medium', trendColor)}>{trendValue}</p>
            )}
          </div>
          {Icon && (
            <div
              className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
              style={{ backgroundColor: color ? `${color}20` : '#e0f2fe' }}
            >
              <Icon className="w-5 h-5" style={{ color: color ?? '#0284c7' }} />
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
