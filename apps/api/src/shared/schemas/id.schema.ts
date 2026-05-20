import { z } from 'zod';

export const idParamSchema = z.object({ id: z.string().cuid() });

export const cuidSchema = z.string().cuid();
