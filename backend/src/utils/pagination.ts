import { z } from 'zod';
import type { Request } from 'express';

const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sort: z.string().default('createdAt'),
  order: z.enum(['asc', 'desc']).default('desc'),
});

export function parsePagination(query: Request['query']) { return paginationSchema.parse(query); }
export function paginatedResponse<T>(items: T[], page: number, limit: number, total: number) {
  return { items, page, limit, total };
}
