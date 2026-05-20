export type VehicleStatus =
  | 'AVAILABLE'
  | 'RESERVED'
  | 'SOLD'
  | 'PREPARATION'
  | 'CONSIGNMENT';

export type FuelType =
  | 'GASOLINE'
  | 'ETHANOL'
  | 'FLEX'
  | 'DIESEL'
  | 'ELECTRIC'
  | 'HYBRID'
  | 'GNV';

export type Transmission = 'MANUAL' | 'AUTOMATIC' | 'CVT' | 'AUTOMATED';

export interface VehiclePhoto {
  id: string;
  vehicleId: string;
  url: string;
  thumbnailUrl: string | null;
  r2Key: string | null;
  order: number;
  isCover: boolean;
  createdAt: string;
}

export interface Vehicle {
  id: string;
  tenantId: string;
  storeId: string | null;
  brand: string;
  model: string;
  year: number;
  version: string | null;
  plate: string | null;
  chassis: string | null;
  color: string | null;
  mileage: number;
  fuelType: FuelType;
  transmission: Transmission;
  purchasePrice: number;
  salePrice: number;
  margin: number | null;
  status: VehicleStatus;
  fipeCode: string | null;
  fipePrice: number | null;
  description: string | null;
  aiDescription: string | null;
  aiSuggestedPrice: number | null;
  doors: number | null;
  seats: number | null;
  engineSize: string | null;
  features: string[];
  entryDate: string;
  saleDate: string | null;
  daysInStock: number;
  isHighlighted: boolean;
  views: number;
  photos: VehiclePhoto[];
  createdAt: string;
  updatedAt: string;
}

export interface VehicleExpense {
  id: string;
  vehicleId: string;
  description: string;
  amount: number;
  category: string;
  date: string;
  receipt: string | null;
}

export interface VehicleProfit {
  purchasePrice: number;
  salePrice: number;
  totalExpenses: number;
  netProfit: number;
  marginPercent: number;
  fipeComparison: string | null;
}

export interface VehiclePriceSuggestion {
  suggestedPrice: number;
  minPrice: number;
  maxPrice: number;
  marketPosition: 'BELOW_MARKET' | 'AT_MARKET' | 'ABOVE_MARKET';
  fipeComparison: string;
  reasoning: string;
}

export interface CreateVehicleInput {
  brand: string;
  model: string;
  year: number;
  version?: string;
  plate?: string;
  chassis?: string;
  color?: string;
  mileage: number;
  fuelType: FuelType;
  transmission: Transmission;
  purchasePrice: number;
  salePrice: number;
  doors?: number;
  seats?: number;
  engineSize?: string;
  features?: string[];
  storeId?: string;
}
