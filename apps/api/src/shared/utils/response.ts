import type { PaginationMeta } from '@autocrm/shared';
import { buildPaginationMeta as buildMeta } from '@autocrm/shared';

/** Build the standard `{ data, meta?, message? }` envelope. */
export function ok<T>(
  data: T,
  options: { meta?: PaginationMeta; message?: string } = {},
): { data: T; meta?: PaginationMeta; message?: string } {
  return { data, ...options };
}

export function buildPaginationMeta(total: number, page: number, pageSize: number): PaginationMeta {
  return buildMeta(total, page, pageSize);
}
