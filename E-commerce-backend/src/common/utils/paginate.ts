import { PaginationDto } from '../dto/pagination.dto';

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/** Offset for a 1-based page/limit pair. */
export function getSkip(pagination: PaginationDto): number {
  return (pagination.page - 1) * pagination.limit;
}

/** Wraps a page of rows + total count in the standard paginated envelope. */
export function buildPage<T>(
  items: T[],
  total: number,
  pagination: PaginationDto,
): Paginated<T> {
  return {
    items,
    total,
    page: pagination.page,
    limit: pagination.limit,
    totalPages: Math.ceil(total / pagination.limit),
  };
}
