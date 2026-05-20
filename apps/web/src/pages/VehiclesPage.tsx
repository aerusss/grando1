import { useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { VehicleFormWizard } from '@/components/vehicles/VehicleFormWizard';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { VehicleCard } from '@/components/vehicles/VehicleCard';
import { useVehicles } from '@/hooks/use-vehicles';
import { Car } from 'lucide-react';

export function VehiclesPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [formOpen, setFormOpen] = useState(false);

  const { data, isLoading } = useVehicles({
    search: search || undefined,
    ...(status ? { status: status as 'AVAILABLE' | 'RESERVED' | 'SOLD' | 'PREPARATION' | 'CONSIGNMENT' } : {}),
    page: 1,
    limit: 24,
  });

  const vehicles = data?.data ?? [];
  const total = data?.meta?.total ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Veículos"
        subtitle={`${total} veículos no estoque`}
        actions={
          <Button type="button" onClick={() => setFormOpen(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Novo veículo
          </Button>
        }
      />

      <VehicleFormWizard open={formOpen} onClose={() => setFormOpen(false)} />

      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Buscar marca, modelo, placa..."
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="h-10 rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="">Todos status</option>
          <option value="AVAILABLE">Disponível</option>
          <option value="RESERVED">Reservado</option>
          <option value="SOLD">Vendido</option>
          <option value="PREPARATION">Em preparação</option>
        </select>
      </div>

      {isLoading && <LoadingSkeleton rows={6} />}

      {!isLoading && vehicles.length === 0 && (
        <EmptyState icon={Car} title="Nenhum veículo" description="Ajuste os filtros ou cadastre um veículo." />
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {vehicles.map((v) => (
          <VehicleCard key={v.id} vehicle={v} />
        ))}
      </div>
    </div>
  );
}
