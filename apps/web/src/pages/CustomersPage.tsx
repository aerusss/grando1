import { useState } from 'react';
import { Plus, Search, Phone, Mail } from 'lucide-react';
import { CustomerFormModal } from '@/components/customers/CustomerFormModal';
import { formatPhoneBR } from '@autocrm/shared';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { useCustomers } from '@/hooks/use-customers';
import { formatDate } from '@/lib/utils';

export function CustomersPage() {
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const { data, isLoading } = useCustomers({ search });

  const customers = data?.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Clientes"
        subtitle={`${data?.meta?.total ?? customers.length} clientes cadastrados`}
        actions={
          <Button type="button" onClick={() => setFormOpen(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Novo cliente
          </Button>
        }
      />

      <CustomerFormModal open={formOpen} onClose={() => setFormOpen(false)} />

      <div className="relative max-w-md">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <Input
          placeholder="Buscar por nome, telefone, e-mail..."
          className="pl-9"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {isLoading && <LoadingSkeleton rows={5} />}

      <Card>
        <div className="divide-y divide-slate-100">
          {customers.map((c) => (
            <div
              key={c.id}
              className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-4 hover:bg-slate-50"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-primary/10 text-primary grid place-items-center font-semibold uppercase">
                  {c.name.slice(0, 1)}
                </div>
                <div>
                  <div className="font-medium">{c.name}</div>
                  <div className="text-xs text-slate-500 flex items-center gap-3 mt-0.5">
                    <span className="flex items-center gap-1">
                      <Phone className="w-3 h-3" /> {formatPhoneBR(c.phone)}
                    </span>
                    {c.email && (
                      <span className="flex items-center gap-1">
                        <Mail className="w-3 h-3" /> {c.email}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="text-xs text-slate-500">
                {c.city && `${c.city}/${c.state} · `}
                {formatDate(c.createdAt)}
              </div>
            </div>
          ))}
          {!isLoading && customers.length === 0 && (
            <div className="p-8 text-center text-muted-foreground">Nenhum cliente cadastrado.</div>
          )}
        </div>
      </Card>
    </div>
  );
}
