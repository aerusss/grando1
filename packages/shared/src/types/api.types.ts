export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  pages: number;
  /** Alias for limit (API compatibility) */
  pageSize: number;
  /** Alias for pages (API compatibility) */
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginationMeta;
}

export interface ApiError {
  error: string;
  code?: string;
  details?: Array<{ field: string; message: string }>;
}

export interface ApiSuccess<T = void> {
  data: T;
  message?: string;
  meta?: PaginationMeta;
}

export function buildPaginationMeta(
  total: number,
  page: number,
  limit: number,
): PaginationMeta {
  const pages = Math.max(1, Math.ceil(total / limit));
  return {
    total,
    page,
    limit,
    pages,
    pageSize: limit,
    totalPages: pages,
    hasNext: page < pages,
    hasPrev: page > 1,
  };
}
