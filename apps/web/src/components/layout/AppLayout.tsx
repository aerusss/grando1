import { useState } from 'react';
import { Outlet, Link, NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Car,
  Users,
  Target,
  Columns2,
  Handshake,
  TrendingUp,
  Megaphone,
  Zap,
  Brain,
  BookOpen,
  Settings,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { useAuthStore } from '@/stores/auth.store';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { usePageContext } from '@/hooks/use-page-context';
import { AssistantButton, AssistantPanel } from '@/components/assistant';

const nav: Array<{
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  roles?: readonly string[];
}> = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/vehicles', label: 'Veículos', icon: Car },
  { to: '/customers', label: 'Clientes', icon: Users },
  { to: '/leads', label: 'Leads', icon: Target },
  { to: '/pipeline', label: 'Pipeline', icon: Columns2 },
  { to: '/deals', label: 'Negócios', icon: Handshake },
  { to: '/finance', label: 'Financeiro', icon: TrendingUp },
  { to: '/campaigns', label: 'Anúncios', icon: Megaphone },
  { to: '/automations', label: 'Automações', icon: Zap },
  {
    to: '/learning',
    label: 'Aprendizagem IA',
    icon: Brain,
    roles: ['ADMIN', 'MANAGER', 'SUPER_ADMIN'],
  },
  { to: '/docs', label: 'Ajuda', icon: BookOpen },
  { to: '/settings', label: 'Configurações', icon: Settings },
];

export function AppLayout() {
  usePageContext();
  const { user, tenant, clear } = useAuthStore();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const handleLogout = () => {
    clear();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="h-16 flex items-center justify-between px-5 border-b border-slate-200">
          <Link to="/" className="flex items-center gap-2 font-semibold">
            <span className="w-8 h-8 rounded-md bg-primary text-primary-foreground grid place-items-center text-sm">
              AC
            </span>
            <span className="text-lg">AutoCRM</span>
          </Link>
          <button className="lg:hidden" onClick={() => setOpen(false)}>
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {nav
            .filter((item) => !item.roles || (user?.role && item.roles.includes(user.role)))
            .map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 px-3 py-2 text-sm rounded-md transition-colors',
                    isActive
                      ? 'bg-primary text-primary-foreground'
                      : 'text-slate-700 hover:bg-slate-100',
                  )
                }
                onClick={() => setOpen(false)}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="text-xs text-slate-500">
            <div className="font-medium text-slate-700 truncate">{tenant?.name ?? 'Tenant'}</div>
            <div className="truncate">{user?.email}</div>
            <div className="mt-1 inline-block bg-slate-100 px-1.5 py-0.5 rounded text-[10px] uppercase">
              {user?.role.replace('_', ' ')}
            </div>
          </div>
          <Button variant="outline" size="sm" className="w-full" onClick={handleLogout}>
            <LogOut className="w-4 h-4 mr-2" />
            Sair
          </Button>
        </div>
      </aside>

      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 flex items-center px-4 lg:px-8 sticky top-0 z-30">
          <button className="lg:hidden mr-4" onClick={() => setOpen(true)}>
            <Menu className="w-5 h-5" />
          </button>
          <div className="text-sm text-slate-500">
            {tenant ? <>Painel · {tenant.name}</> : 'Painel'}
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 overflow-x-hidden pb-20 sm:pb-8">
          <Outlet />
        </main>
      </div>

      <AssistantButton />
      <AssistantPanel />
    </div>
  );
}


