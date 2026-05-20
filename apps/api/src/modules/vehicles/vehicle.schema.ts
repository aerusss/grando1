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

const decimalString = z
  .union([z.string(), z.number()])
  .transform((v) => (typeof v === 'number' ? v.toString() : v))
  .refine((v) => !Number.isNaN(Number(v)), 'Must be a number');

const currentYear = new Date().getFullYear();

export const createVehicleSchema = z.object({
  brand: z.string().min(1).max(60),
  model: z.string().min(1).max(80),
  year: z.coerce.number().int().min(1900).max(currentYear + 1),
  version: z.string().max(120).optional(),
  plate: z.string().max(10).optional(),
  chassis: z.string().max(40).optional(),
  color: z.string().max(40).optional(),
  mileage: z.coerce.number().int().min(0).default(0),
  fuelType: fuelTypeEnum,
  transmission: transmissionEnum,
  purchasePrice: decimalString,
  salePrice: decimalString,
  fipeCode: z.string().max(20).optional(),
  fipePrice: decimalString.optional(),
  description: z.string().max(5000).optional(),
  doors: z.coerce.number().int().min(0).max(8).optional(),
  seats: z.coerce.number().int().min(0).max(20).optional(),
  engineSize: z.string().max(20).optional(),
  features: z.array(z.string().max(80)).max(50).default([]),
  storeId: z.string().cuid().optional(),
  isHighlighted: z.boolean().default(false),
});

export const updateVehicleSchema = createVehicleSchema.partial().extend({
  status: vehicleStatusEnum.optional(),
});

export const listVehiclesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().max(120).optional(),
  status: vehicleStatusEnum.optional(),
  brand: z.string().optional(),
  model: z.string().optional(),
  fuelType: fuelTypeEnum.optional(),
  transmission: transmissionEnum.optional(),
  minPrice: z.coerce.number().optional(),
  maxPrice: z.coerce.number().optional(),
  minYear: z.coerce.number().int().optional(),
  maxYear: z.coerce.number().int().optional(),
  storeId: z.string().cuid().optional(),
  highlighted: z
    .union([z.literal('true'), z.literal('false')])
    .transform((v) => v === 'true')
    .optional(),
  sortBy: z
    .enum(['createdAt', 'salePrice', 'mileage', 'year', 'daysInStock'])
    .default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const createExpenseSchema = z.object({
  description: z.string().min(1).max(200),
  amount: decimalString,
  category: z.string().min(1).max(40),
  date: z.coerce.date(),
  receipt: z.string().url().optional(),
});

export const createMaintenanceSchema = z.object({
  description: z.string().min(1).max(200),
  status: z.enum(['PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']).default('PENDING'),
  cost: decimalString.optional(),
  scheduledAt: z.coerce.date().optional(),
  notes: z.string().max(2000).optional(),
});

export const idParamSchema = z.object({ id: z.string().cuid() });
export const photoIdParamSchema = z.object({
  id: z.string().cuid(),
  photoId: z.string().cuid(),
});
