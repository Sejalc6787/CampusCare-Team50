import { CaseStatus, Priority } from '@prisma/client';
import { z } from 'zod';

export const createCaseSchema = z
  .object({
    summary: z.string().trim().min(5).max(500),
    description: z.string().max(5000).optional(),
    categoryIds: z.array(z.string().uuid()).min(1).max(6),
    preferredContactMethod: z.string().trim().max(50).optional(),
    consent: z.literal(true),
    previousCaseId: z.string().uuid().optional(),
  })
  .strict();

export const caseIdParams = z.object({ id: z.string().uuid() }).strict();
export const departmentParams = z
  .object({ id: z.string().uuid(), departmentId: z.string().uuid() })
  .strict();
export const claimSchema = z.object({ coordinatorId: z.string().uuid().optional() }).strict();
export const reasonSchema = z.object({ reason: z.string().trim().min(1).max(1000) }).strict();
export const messageSchema = z.object({ message: z.string().trim().min(1).max(5000) }).strict();
export const responseSchema = z.object({ body: z.string().trim().min(1).max(5000) }).strict();
export const updateSchema = z.object({ body: z.string().trim().min(1).max(5000) }).strict();
export const departmentSchema = z.object({ departmentId: z.string().uuid() }).strict();
export const followUpSchema = z.object({ message: z.string().trim().min(1).max(5000) }).strict();
export const closeSchema = z
  .object({
    closingSummary: z.string().trim().min(10).max(1000),
    internalNote: z.string().trim().max(5000).optional(),
  })
  .strict();
export const reopenSchema = z
  .object({ reason: z.string().trim().min(1).max(1000), followUpId: z.string().uuid().optional() })
  .strict();
export const caseListQuery = z
  .object({
    view: z.enum(['unassigned', 'mine', 'all', 'closed']).default('all'),
    q: z.string().trim().max(200).optional(),
    status: z.nativeEnum(CaseStatus).optional(),
    priority: z.nativeEnum(Priority).optional(),
    departmentId: z.string().uuid().optional(),
    dateFrom: z.coerce.date().optional(),
    dateTo: z.coerce.date().optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    sort: z.enum(['createdAt', 'submittedAt', 'priority', 'status']).default('createdAt'),
    order: z.enum(['asc', 'desc']).default('desc'),
  })
  .strict();
export const mineQuery = z
  .object({
    status: z.nativeEnum(CaseStatus).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();
