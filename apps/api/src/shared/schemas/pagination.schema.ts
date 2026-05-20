import { z } from 'zod';

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type PaginationInput = z.infer<typeof paginationSchema>;

export function resolvePagination(query: PaginationInput) {
  const limit = query.limit ?? query.pageSize;
  return { page: query.page, pageSize: limit, skip: (query.page - 1) * limit, limit };
}

export function paginationMeta(total: number, page: number, pageSize: number) {
  const pages = Math.ceil(total / pageSize) || 1;
  return {
    total,
    page,
    limit: pageSize,
    pages,
    hasNext: page < pages,
    hasPrev: page > 1,
  };
}
