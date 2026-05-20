import type { FuelType, Transmission, Vehicle, VehicleStatus } from '../types/vehicle.types.js';

export function calculateMargin(
  purchasePrice: number,
  salePrice: number,
  expenses = 0,
): number {
  if (purchasePrice === 0) return 0;
  return ((salePrice - purchasePrice - expenses) / purchasePrice) * 100;
}

export function calculateNetProfit(
  purchasePrice: number,
  salePrice: number,
  expenses = 0,
): number {
  return salePrice - purchasePrice - expenses;
}

export function getFipeComparison(
  salePrice: number,
  fipePrice: number | null,
): { percent: number; label: string; isAbove: boolean } | null {
  if (!fipePrice) return null;
  const percent = ((salePrice - fipePrice) / fipePrice) * 100;
  const isAbove = percent > 0;
  const abs = Math.abs(percent).toFixed(1);
  const label = isAbove ? `${abs}% acima da FIPE` : `${abs}% abaixo da FIPE`;
  return { percent, label, isAbove };
}

export function getVehicleStatusLabel(status: VehicleStatus): string {
  const labels: Record<VehicleStatus, string> = {
    AVAILABLE: 'Disponível',
    RESERVED: 'Reservado',
    SOLD: 'Vendido',
    PREPARATION: 'Em preparação',
    CONSIGNMENT: 'Consignado',
  };
  return labels[status];
}

export function getFuelTypeLabel(fuel: FuelType): string {
  const labels: Record<FuelType, string> = {
    GASOLINE: 'Gasolina',
    ETHANOL: 'Etanol',
    FLEX: 'Flex',
    DIESEL: 'Diesel',
    ELECTRIC: 'Elétrico',
    HYBRID: 'Híbrido',
    GNV: 'GNV',
  };
  return labels[fuel];
}

export function getTransmissionLabel(t: Transmission): string {
  const labels: Record<Transmission, string> = {
    MANUAL: 'Manual',
    AUTOMATIC: 'Automático',
    CVT: 'CVT',
    AUTOMATED: 'Automatizado',
  };
  return labels[t];
}

export function getVehicleTitle(v: Pick<Vehicle, 'brand' | 'model' | 'year' | 'version'>): string {
  return `${v.brand} ${v.model} ${v.year}${v.version ? ` ${v.version}` : ''}`;
}

export function isVehicleStopped(daysInStock: number, threshold = 30): boolean {
  return daysInStock >= threshold;
}

export function getVehicleAlertLevel(
  daysInStock: number,
): 'none' | 'warning' | 'critical' {
  if (daysInStock < 30) return 'none';
  if (daysInStock < 45) return 'warning';
  return 'critical';
}
