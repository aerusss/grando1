import { buildPaginationMeta, type PaginationMeta } from '@autocrm/shared';

export interface MockListResult<T> {
  data: T[];
  meta: PaginationMeta;
}

export function mockList<T>(items: T[], page = 1, limit = 20): MockListResult<T> {
  const start = (page - 1) * limit;
  const slice = items.slice(start, start + limit);
  return {
    data: slice,
    meta: buildPaginationMeta(items.length, page, limit),
  };
}

export function mockDelay<T>(value: T, ms = 200): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}
