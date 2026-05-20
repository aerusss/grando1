import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, KeyRound, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { useAuthStore } from '@/stores/auth.store';
import { api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/PageHeader';

type TabId = 'geral' | 'usuarios' | 'integracoes' | 'sistema';

interface WebhookConfig {
  tenantSlug: string;
  hasToken: boolean;
  label?: string;
  rotatedAt?: string;
  endpoints: Array<{
    source: string;
    url: string;
    headers: Record<string, string>;
  }>;
  curlExample: string;
  n8nHint: string;
}

const TABS: { id: TabId; label: string }[] = [
  { id: 'geral', label: 'Geral' },
  { id: 'usuarios', label: 'Usuários' },
  { id: 'integracoes', label: 'Integrações' },
  { id: 'sistema', label: 'Sistema' },
];

export function SettingsPage() {
  const [tab, setTab] = useState<TabId>('geral');
  const { user, tenant } = useAuthStore();
  const canManageWebhook =
    user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN';

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader title="Configurações" subtitle="Tenant, equipe e integrações de anúncios" />

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
              tab === t.id
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'geral' && <GeralTab />}
      {tab === 'usuarios' && <UsuariosTab />}
      {tab === 'integracoes' && <IntegracoesTab canManage={canManageWebhook} />}
      {tab === 'sistema' && <SistemaTab tenant={tenant} user={user} />}
    </div>
  );
}

function GeralTab() {
  const { tenant } = useAuthStore();
  return (
    <Card>
      <CardHeader>
        <CardTitle>Tenant</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        <p>
          <span className="text-slate-500">Nome:</span> {tenant?.name}
        </p>
        <p>
          <span className="text-slate-500">Slug:</span> {tenant?.slug}
        </p>
        <p>
          <span className="text-slate-500">Plano:</span> {tenant?.plan}
        </p>
      </CardContent>
    </Card>
  );
}

function UsuariosTab() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Usuários da loja</CardTitle>
      </CardHeader>
      <CardContent className="text-sm text-slate-500">
        CRUD de usuários via API <code className="text-xs bg-slate-100 px-1 rounded">/users</code>.
        Interface de gestão em breve — use Prisma Studio ou API docs por enquanto.
      </CardContent>
    </Card>
  );
}

function IntegracoesTab({ canManage }: { canManage: boolean }) {
  const queryClient = useQueryClient();
  const [newToken, setNewToken] = useState<string | null>(null);
  const [label, setLabel] = useState('n8n-prod');

  const { data: config, isLoading } = useQuery({
    queryKey: ['leads', 'webhook-config'],
    queryFn: async () => {
      const res = await api.get<{ data: WebhookConfig }>('/leads/webhook-config');
      return res.data.data;
    },
    enabled: canManage,
  });

  const rotateMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post<{ data: { token: string } }>('/leads/webhook-token', {
        label,
      });
      return res.data.data.token;
    },
    onSuccess: (token) => {
      setNewToken(token);
      void queryClient.invalidateQueries({ queryKey: ['leads', 'webhook-config'] });
      toast.success('Novo token gerado — copie agora, não será exibido de novo.');
    },
    onError: () => toast.error('Falha ao gerar token'),
  });

  const copy = (text: string) => {
    void navigator.clipboard.writeText(text);
    toast.success('Copiado');
  };

  if (!canManage) {
    return (
      <Card>
        <CardContent className="py-8 text-sm text-slate-500">
          Apenas administradores podem configurar integrações de leads.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRound className="w-4 h-4" />
            Webhook de leads (Meta, Google, Instagram…)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          {isLoading && <p className="text-slate-500">Carregando…</p>}
          {config && (
            <>
              <p>
                <span className="text-slate-500">Tenant slug:</span>{' '}
                <code className="bg-slate-100 px-1 rounded">{config.tenantSlug}</code>
              </p>
              <p>
                <span className="text-slate-500">Token ativo:</span>{' '}
                {config.hasToken ? (
                  <span className="text-emerald-600">
                    Sim{config.label ? ` (${config.label})` : ''}
                  </span>
                ) : (
                  <span className="text-amber-600">Não — gere um token abaixo</span>
                )}
              </p>
              {config.rotatedAt && (
                <p className="text-slate-500 text-xs">
                  Última rotação: {new Date(config.rotatedAt).toLocaleString('pt-BR')}
                </p>
              )}

              <div className="flex flex-wrap gap-2 items-end">
                <div>
                  <label className="text-xs text-slate-500 block mb-1">Rótulo do token</label>
                  <Input
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    className="w-40"
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => rotateMutation.mutate()}
                  disabled={rotateMutation.isPending}
                >
                  <RefreshCw className="w-4 h-4 mr-2" />
                  Gerar novo token
                </Button>
              </div>

              {newToken && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                  <p className="font-medium text-amber-900 mb-1">Token (copie agora)</p>
                  <code className="text-xs break-all block">{newToken}</code>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="mt-2"
                    onClick={() => copy(newToken)}
                  >
                    <Copy className="w-3 h-3 mr-1" />
                    Copiar token
                  </Button>
                </div>
              )}

              <div>
                <p className="font-medium mb-2">Endpoints por origem</p>
                <ul className="space-y-2">
                  {config.endpoints.map((ep) => (
                    <li key={ep.source} className="rounded border p-2 bg-slate-50">
                      <p className="font-medium text-xs text-slate-700">{ep.source}</p>
                      <code className="text-xs break-all">{ep.url}</code>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <p className="font-medium mb-1">Exemplo cURL (Meta Ads)</p>
                <pre className="text-xs bg-slate-900 text-slate-100 p-3 rounded-lg overflow-x-auto">
                  {config.curlExample}
                </pre>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="mt-2"
                  onClick={() => copy(config.curlExample)}
                >
                  <Copy className="w-3 h-3 mr-1" />
                  Copiar cURL
                </Button>
              </div>

              <p className="text-slate-500 text-xs">{config.n8nHint}</p>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Meta Ads & Google Ads</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-slate-600 space-y-2">
          <p>
            <strong>Leads:</strong> conecte via n8n usando o workflow{' '}
            <code className="text-xs bg-slate-100 px-1 rounded">meta-ads-lead-capture.json</code>{' '}
            ou HTTP Request para os endpoints acima.
          </p>
          <p>
            <strong>Métricas de campanha:</strong> em Campanhas → Sincronizar (agrega leads do CRM
            + Meta API se <code className="text-xs">META_AD_ACCOUNT_ID</code> estiver no .env).
          </p>
          <p>
            <strong>Google Ads:</strong> leads via webhook{' '}
            <code className="text-xs">/webhooks/leads/google_ads</code>; sync de gastos requer
            OAuth (Sprint 4).
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

function SistemaTab({
  tenant,
  user,
}: {
  tenant: ReturnType<typeof useAuthStore.getState>['tenant'];
  user: ReturnType<typeof useAuthStore.getState>['user'];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Seu usuário</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        <p>
          <span className="text-slate-500">Nome:</span> {user?.name}
        </p>
        <p>
          <span className="text-slate-500">Email:</span> {user?.email}
        </p>
        <p>
          <span className="text-slate-500">Cargo:</span> {user?.role}
        </p>
        <p>
          <span className="text-slate-500">Tenant:</span> {tenant?.name}
        </p>
      </CardContent>
    </Card>
  );
}
