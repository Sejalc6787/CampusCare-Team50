import { NoteVisibility, Priority, TaskStatus } from '@prisma/client';
import { z } from 'zod';
export const taskIdParams = z.object({ id: z.string().uuid() }).strict();
export const createTasksSchema = z
  .object({
    tasks: z
      .array(
        z
          .object({
            departmentId: z.string().uuid(),
            title: z.string().trim().min(3).max(200),
            instructions: z.string().max(5000).optional(),
            priority: z.nativeEnum(Priority).default('NORMAL'),
            dueAt: z.coerce.date().refine((d) => d > new Date(), 'Due date must be in the future'),
          })
          .strict(),
      )
      .min(1)
      .max(6),
  })
  .strict();
export const taskListQuery = z
  .object({
    status: z.nativeEnum(TaskStatus).optional(),
    overdue: z.coerce.boolean().optional(),
    assigned: z.enum(['me', 'unassigned']).optional(),
    q: z.string().trim().max(200).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();
export const statusSchema = z
  .object({
    status: z.enum(['IN_PROGRESS', 'WAITING_FOR_INFORMATION']),
    note: z.string().trim().min(1).max(2000).optional(),
  })
  .strict()
  .refine((v) => v.status !== 'WAITING_FOR_INFORMATION' || !!v.note, 'note is required');
export const completeSchema = z
  .object({ completionSummary: z.string().trim().min(10).max(5000) })
  .strict();
export const noteSchema = z
  .object({
    content: z.string().trim().min(1).max(5000),
    visibility: z.nativeEnum(NoteVisibility).default('CASE_TEAM_INTERNAL'),
  })
  .strict();
export const editTaskSchema = z
  .object({
    title: z.string().trim().min(3).max(200).optional(),
    instructions: z.string().max(5000).optional(),
    priority: z.nativeEnum(Priority).optional(),
    dueAt: z.coerce.date().optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0);
export const reasonSchema = z.object({ reason: z.string().trim().min(1).max(1000) }).strict();
export const messageSchema = z.object({ message: z.string().trim().min(1).max(5000) }).strict();
