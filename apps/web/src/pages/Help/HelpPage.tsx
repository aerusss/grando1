import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  BookOpen,
  Bot,
  Brain,
  Car,
  ChevronRight,
  LayoutDashboard,
  Lock,
  Megaphone,
  Search,
  Target,
  TrendingUp,
  Users,
  Wallet,
  Workflow,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { HELP_SECTIONS, type DocSection } from '@/content/help-docs';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardContent } from '@/components/ui/card';

const SECTION_ICONS: Record<string, LucideIcon> = {
  overview: BookOpen,
  auth: Lock,
  vehicles: Car,
  leads: Target,
  deals: TrendingUp,
  customers: Users,
  finance: Wallet,
  dashboard: LayoutDashboard,
  campaigns: Megaphone,
  automations: Workflow,
  ai: Zap,
  assistant: Bot,
  learning: Brain,
  routes: ChevronRight,
  mock: Zap,
};

function StatusBadge({ ok }: { ok: boolean }) {
  return (
    <span
      className={
        ok
          ? 'inline-flex rounded px-1.5 py-0.5 text-[10px] font-medium bg-emerald-50 text-emerald-700'
          : 'inline-flex rounded px-1.5 py-0.5 text-[10px] font-medium bg-slate-100 text-slate-400'
      }
    >
      {ok ? 'Sim' : '—'}
    </span>
  );
}

function DocContent({ section }: { section: DocSection }) {
  const Icon = SECTION_ICONS[section.id] ?? BookOpen;

  return (
    <article id={section.id} className="scroll-mt-24 space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-xl font-semibold text-slate-900">{section.title}</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">{section.summary}</p>
        </div>
      </div>

      {section.note && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {section.note}
        </div>
      )}

      {section.features && section.features.length > 0 && (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-slate-50 text-left text-slate-500">
                    <th className="px-4 py-2 font-medium">Funcionalidade</th>
                    <th className="px-3 py-2 font-medium w-16 text-center">API</th>
                    <th className="px-3 py-2 font-medium w-16 text-center">Web</th>
                  </tr>
                </thead>
                <tbody>
                  {section.features.map((f) => (
                    <tr key={f.name} className="border-b last:border-0">
                      <td className="px-4 py-2.5 text-slate-800">
                        {f.name}
                        {f.description && (
                          <span className="block text-xs text-slate-400 mt-0.5">{f.description}</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <StatusBadge ok={f.api} />
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <StatusBadge ok={f.web} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {section.bullets && section.bullets.length > 0 && (
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-600">
          {section.bullets.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
      )}

      {section.routes && section.routes.length > 0 && (
        <div>
          <h3 className="text-sm font-medium text-slate-700 mb-2">Atalhos no sistema</h3>
          <div className="flex flex-wrap gap-2">
            {section.routes.map((r) => (
              <Link
                key={r.path}
                to={r.path}
                className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs text-slate-600 hover:border-sky-300 hover:text-sky-700 transition-colors"
              >
                {r.label}
                <ChevronRight className="h-3 w-3 opacity-50" />
              </Link>
            ))}
          </div>
        </div>
      )}

      {section.tips && section.tips.length > 0 && (
        <div className="rounded-lg border border-sky-100 bg-sky-50/50 px-4 py-3">
          <p className="text-xs font-medium uppercase tracking-wide text-sky-700 mb-2">Dicas</p>
          <ul className="space-y-1 text-sm text-sky-900">
            {section.tips.map((t) => (
              <li key={t}>• {t}</li>
            ))}
          </ul>
        </div>
      )}
    </article>
  );
}

export function HelpPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const sectionParam = searchParams.get('section') ?? 'overview';
  const [activeId, setActiveId] = useState(
    HELP_SECTIONS.some((s) => s.id === sectionParam) ? sectionParam : 'overview',
  );
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (HELP_SECTIONS.some((s) => s.id === sectionParam)) {
      setActiveId(sectionParam);
    }
  }, [sectionParam]);

  const filteredSections = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return HELP_SECTIONS;
    return HELP_SECTIONS.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.summary.toLowerCase().includes(q) ||
        s.bullets?.some((b) => b.toLowerCase().includes(q)) ||
        s.features?.some((f) => f.name.toLowerCase().includes(q)),
    );
  }, [query]);

  const activeSection = HELP_SECTIONS.find((s) => s.id === activeId) ?? HELP_SECTIONS[0];

  const selectSection = useCallback(
    (id: string) => {
      setActiveId(id);
      setSearchParams({ section: id }, { replace: true });
    },
    [setSearchParams],
  );

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Central de ajuda"
        subtitle="Documentação das funcionalidades do AutoCRM"
      />

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <aside className="lg:w-64 shrink-0 lg:sticky lg:top-4">
          <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
            <div className="relative mb-3">
              <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                placeholder="Buscar tópico…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full rounded-lg border border-slate-200 py-2 pl-8 pr-3 text-sm outline-none focus:border-sky-400 focus:ring-1 focus:ring-sky-400"
              />
            </div>
            <nav className="max-h-[min(70vh,520px)] overflow-y-auto space-y-0.5">
              {filteredSections.map((s) => {
                const Icon = SECTION_ICONS[s.id] ?? BookOpen;
                const isActive = s.id === activeId;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => selectSection(s.id)}
                    className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors ${
                      isActive
                        ? 'bg-sky-50 text-sky-800 font-medium'
                        : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0 opacity-70" />
                    <span className="truncate">{s.title}</span>
                  </button>
                );
              })}
              {filteredSections.length === 0 && (
                <p className="px-2 py-4 text-xs text-slate-400">Nenhum tópico encontrado.</p>
              )}
            </nav>
          </div>
        </aside>

        <main className="min-w-0 flex-1">
          <DocContent section={activeSection} />
        </main>
      </div>
    </div>
  );
}
