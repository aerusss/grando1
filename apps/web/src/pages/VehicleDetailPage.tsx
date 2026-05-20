import { Link, useParams } from 'react-router-dom';
import { formatCurrency, formatMileage, getFuelTypeLabel, getTransmissionLabel, getVehicleTitle } from '@autocrm/shared';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useVehicle } from '@/hooks/use-vehicles';

export function VehicleDetailPage() {
  const { id = '' } = useParams();
  const { data, isLoading } = useVehicle(id);
  const vehicle = data?.data;

  if (isLoading) return <LoadingSkeleton rows={6} />;
  if (!vehicle) {
    return (
      <div className="text-center py-12">
        <p className="text-slate-500">Veículo não encontrado.</p>
        <Link to="/vehicles" className="text-sky-600 text-sm mt-2 inline-block">
          Voltar ao estoque
        </Link>
      </div>
    );
  }

  const cover = vehicle.photos.find((p) => p.isCover) ?? vehicle.photos[0];

  return (
    <div className="space-y-6">
      <PageHeader
        title={getVehicleTitle(vehicle)}
        subtitle={vehicle.plate ?? 'Sem placa'}
        actions={
          <Button variant="outline" asChild>
            <Link to="/vehicles">Voltar</Link>
          </Button>
        }
      />

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-lg border overflow-hidden bg-slate-100 aspect-video">
          {cover ? (
            <img src={cover.url} alt="" className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full grid place-items-center text-slate-400">Sem foto</div>
          )}
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              Informações
              <StatusBadge status={vehicle.status} type="vehicle" />
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <span className="text-slate-500">Preço venda</span>
              <p className="font-semibold text-lg">{formatCurrency(vehicle.salePrice)}</p>
            </div>
            <div>
              <span className="text-slate-500">Margem</span>
              <p className="font-medium">{vehicle.margin?.toFixed(1) ?? '—'}%</p>
            </div>
            <div>
              <span className="text-slate-500">KM</span>
              <p>{formatMileage(vehicle.mileage)}</p>
            </div>
            <div>
              <span className="text-slate-500">Combustível</span>
              <p>{getFuelTypeLabel(vehicle.fuelType)}</p>
            </div>
            <div>
              <span className="text-slate-500">Câmbio</span>
              <p>{getTransmissionLabel(vehicle.transmission)}</p>
            </div>
            <div>
              <span className="text-slate-500">Dias em estoque</span>
              <p>{vehicle.daysInStock}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {(vehicle.description || vehicle.aiDescription) && (
        <Card>
          <CardHeader>
            <CardTitle>Descrição</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-700 whitespace-pre-wrap">
            {vehicle.aiDescription ?? vehicle.description}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
