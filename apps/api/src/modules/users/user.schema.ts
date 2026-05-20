import { z } from 'zod';

export const userRoleEnum = z.enum([
  'SUPER_ADMIN',
  'ADMIN',
  'MANAGER',
  'SALESPERSON',
  'FINANCIAL',
  'VIEWER',
]);

export const inviteUserSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email().toLowerCase(),
  role: userRoleEnum.default('SALESPERSON'),
  password: z
    .string()
    .min(8)
    .max(128)
    .regex(/[A-Z]/, 'Must contain an uppercase letter')
    .regex(/[0-9]/, 'Must contain a digit'),
  storeId: z.string().cuid().optional(),
  phone: z.string().max(20).optional(),
});

export const updateUserSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  role: userRoleEnum.optional(),
  storeId: z.string().cuid().nullable().optional(),
  phone: z.string().max(20).optional(),
  isActive: z.boolean().optional(),
  avatar: z.string().url().optional(),
});

export const updateRoleSchema = z.object({ role: userRoleEnum });

export const listUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().max(120).optional(),
  role: userRoleEnum.optional(),
  storeId: z.string().cuid().optional(),
  isActive: z
    .union([z.literal('true'), z.literal('false')])
    .transform((v) => v === 'true')
    .optional(),
});

export const idParamSchema = z.object({ id: z.string().cuid() });
