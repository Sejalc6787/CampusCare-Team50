import { Audience, Prisma, TaskStatus } from '@prisma/client';
import { auditService } from './audit.service';
import { recomputeCaseStatus } from './case-status.service';
import { AppError } from '../utils/AppError';

type Context = { actorId?: string | null; actorRole: string; requestId: string; reason?: string };
const allowed: Record<TaskStatus, TaskStatus[]> = {
  PENDING: ['ASSIGNED', 'CANCELLED', 'WAIVED'],
  ASSIGNED: ['IN_PROGRESS', 'CANCELLED', 'WAIVED'],
  IN_PROGRESS: ['WAITING_FOR_INFORMATION', 'COMPLETED', 'CANCELLED', 'WAIVED'],
  WAITING_FOR_INFORMATION: ['IN_PROGRESS', 'CANCELLED', 'WAIVED'],
  COMPLETED: ['IN_PROGRESS'],
  CANCELLED: [],
  WAIVED: [],
};

export function assertTaskTransition(from: TaskStatus, to: TaskStatus): void {
  if (!allowed[from].includes(to))
    throw new AppError(`Cannot change task from ${from} to ${to}`, 409, 'INVALID_TRANSITION');
}

export async function applyTaskTransition(
  tx: Prisma.TransactionClient,
  taskId: string,
  to: TaskStatus,
  context: Context,
) {
  const task = await tx.task.findUnique({ where: { id: taskId } });
  if (!task) throw new AppError('Task not found', 404, 'NOT_FOUND');
  assertTaskTransition(task.status, to);
  const updated = await tx.task.update({
    where: { id: taskId },
    data: {
      status: to,
      ...(to === 'IN_PROGRESS' && !task.startedAt ? { startedAt: new Date() } : {}),
      ...(to === 'COMPLETED' ? { completedAt: new Date() } : {}),
      ...(['CANCELLED', 'WAIVED'].includes(to) ? { statusReason: context.reason } : {}),
      ...(to === 'IN_PROGRESS' ? { completedAt: null, statusReason: null } : {}),
    },
  });
  await tx.activityLog.create({
    data: {
      caseId: task.caseId,
      taskId,
      actorId: context.actorId ?? null,
      eventType: 'TASK_STATUS_CHANGED',
      audience: Audience.CASE_TEAM,
      metadata: { departmentId: task.departmentId, from: task.status, to },
    },
  });
  const auditAction =
    to === 'CANCELLED'
      ? 'TASK_CANCELLED'
      : to === 'WAIVED'
        ? 'TASK_WAIVED'
        : task.status === 'COMPLETED' && to === 'IN_PROGRESS'
          ? 'TASK_REOPENED'
          : 'TASK_STATUS_CHANGED';
  await auditService.record(tx, {
    actorId: context.actorId ?? null,
    actorRole: context.actorRole,
    action: auditAction,
    resourceType: 'TASK',
    resourceId: taskId,
    requestId: context.requestId,
    reason: context.reason,
    before: { status: task.status },
    after: { status: to },
  });
  await recomputeCaseStatus(tx, task.caseId, context);
  return updated;
}
