import { z } from 'zod';

export const dateRangeSchema = z.object({
  dateFrom: z.coerce.date().optional(),
  dateTo: z.coerce.date().optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

export function resolveDateRange(input: z.infer<typeof dateRangeSchema>) {
  return {
    from: input.dateFrom ?? input.from,
    to: input.dateTo ?? input.to,
  };
}
