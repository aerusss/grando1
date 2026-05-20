import { Link } from 'react-router-dom';
import type { Vehicle } from '@autocrm/shared';
import { formatCurrency, formatDaysInStock, formatMileage, getVehicleTitle } from '@autocrm/shared';
import { StatusBadge } from '@/components/ui/StatusBadge';

interface VehicleCardProps {
  vehicle: Vehicle;
}

export function VehicleCard({ vehicle }: VehicleCardProps) {
  const cover = vehicle.photos.find((p) => p.isCover) ?? vehicle.photos[0];
  const margin = vehicle.margin ?? 0;
  const marginClass =
    margin >= 10 ? 'bg-emerald-100 text-emerald-700' : margin >= 5 ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700';

  return (
    <Link
      to={`/vehicles/${vehicle.id}`}
      className="block rounded-lg border border-slate-200 bg-white overflow-hidden hover:border-sky-300 hover:shadow-md transition-all"
    >
      <div className="aspect-[4/3] bg-slate-100 relative">
        {cover ? (
          <img src={cover.thumbnailUrl ?? cover.url} alt="" className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full grid place-items-center text-slate-400 text-sm">Sem foto</div>
        )}
        <div className="absolute top-2 left-2">
          <StatusBadge status={vehicle.status} type="vehicle" />
        </div>
      </div>
      <div className="p-3 space-y-1">
        <h3 className="font-semibold text-slate-900 text-sm truncate">{getVehicleTitle(vehicle)}</h3>
        <p className="text-lg font-bold text-sky-700">{formatCurrency(vehicle.salePrice)}</p>
        <div className="flex justify-between text-xs text-slate-500">
          <span>{formatMileage(vehicle.mileage)}</span>
          <span>{formatDaysInStock(vehicle.daysInStock)}</span>
        </div>
        {vehicle.margin !== null && (
          <span className={`inline-block text-xs px-1.5 py-0.5 rounded ${marginClass}`}>
            Margem {margin.toFixed(1)}%
          </span>
        )}
      </div>
    </Link>
  );
}
