import { z } from 'zod';

export const fuelTypeEnum = z.enum([
  'GASOLINE',
  'ETHANOL',
  'FLEX',
  'DIESEL',
  'ELECTRIC',
  'HYBRID',
  'GNV',
]);

export const transmissionEnum = z.enum(['MANUAL', 'AUTOMATIC', 'CVT', 'AUTOMATED']);

export const vehicleStatusEnum = z.enum([
  'AVAILABLE',
  'RESERVED',
  'SOLD',
  'PREPARATION',
  'CONSIGNMENT',
]);

export const CreateVehicleSchema = z
  .object({
    brand: z.string().min(1, 'Marca é obrigatória'),
    model: z.string().min(1, 'Modelo é obrigatório'),
    year: z
      .number()
      .min(1990, 'Ano mínimo: 1990')
      .max(new Date().getFullYear() + 1, 'Ano inválido'),
    version: z.string().optional(),
    plate: z
      .string()
      .regex(/^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/i, 'Placa inválida (ex: ABC1D23)')
      .optional()
      .or(z.literal('')),
    chassis: z
      .string()
      .length(17, 'Chassi deve ter 17 caracteres')
      .optional()
      .or(z.literal('')),
    color: z.string().optional(),
    mileage: z.number().min(0, 'KM não pode ser negativo'),
    fuelType: fuelTypeEnum,
    transmission: transmissionEnum,
    purchasePrice: z.number().min(1000, 'Preço de compra mínimo: R$ 1.000'),
    salePrice: z.number().min(1000, 'Preço de venda mínimo: R$ 1.000'),
    doors: z.number().min(2).max(5).optional(),
    seats: z.number().min(1).max(9).optional(),
    engineSize: z.string().optional(),
    features: z.array(z.string()).default([]),
    storeId: z.string().cuid().optional(),
  })
  .refine((data) => data.salePrice >= data.purchasePrice, {
    message: 'Preço de venda deve ser maior que o preço de compra',
    path: ['salePrice'],
  });

export const VehicleFiltersSchema = z.object({
  brand: z.string().optional(),
  model: z.string().optional(),
  yearMin: z.coerce.number().optional(),
  yearMax: z.coerce.number().optional(),
  status: vehicleStatusEnum.optional(),
  minPrice: z.coerce.number().optional(),
  maxPrice: z.coerce.number().optional(),
  fuelType: fuelTypeEnum.optional(),
  transmission: transmissionEnum.optional(),
  page: z.coerce.number().default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
  pageSize: z.coerce.number().min(1).max(100).optional(),
  sortBy: z.enum(['price', 'year', 'daysInStock', 'createdAt', 'mileage']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  search: z.string().optional(),
});

export type CreateVehicleFormInput = z.infer<typeof CreateVehicleSchema>;
export type VehicleFilters = z.infer<typeof VehicleFiltersSchema>;
