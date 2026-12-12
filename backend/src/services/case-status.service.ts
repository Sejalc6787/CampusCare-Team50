import { Audience, CaseStatus, Prisma, type PrismaClient } from '@prisma/client';
import { auditService } from './audit.service';
import { AppError } from '../utils/AppError';

type Tx = Prisma.TransactionClient | PrismaClient;
type StatusContext = {
  actorId?: string | null;
  actorRole: string;
  requestId: string;
  reason?: string;
  audience?: Audience;
};

const allowed: Record<CaseStatus, CaseStatus[]> = {
  SUBMITTED: ['UNDER_REVIEW'],
  UNDER_REVIEW: ['WAITING_FOR_STUDENT', 'REJECTED', 'ASSIGNED', 'IN_PROGRESS', 'READY_TO_CLOSE'],
  WAITING_FOR_STUDENT: ['UNDER_REVIEW', 'ASSIGNED', 'IN_PROGRESS'],
  WAITING_FOR_DEPARTMENT: ['ASSIGNED', 'IN_PROGRESS', 'READY_TO_CLOSE'],
  ASSIGNED: ['IN_PROGRESS', 'READY_TO_CLOSE'],
  IN_PROGRESS: ['ASSIGNED', 'READY_TO_CLOSE'],
  READY_TO_CLOSE: ['ASSIGNED', 'IN_PROGRESS', 'CLOSED'],
  REJECTED: [],
  CLOSED: ['REOPENED'],
  REOPENED: ['ASSIGNED', 'IN_PROGRESS', 'READY_TO_CLOSE'],
};

export function assertCaseTransition(from: CaseStatus, to: CaseStatus): void {
  if (!allowed[from].includes(to))
    throw new AppError(`Cannot change case from ${from} to ${to}`, 409, 'INVALID_TRANSITION');
}

export async function applyCaseTransition(
  tx: Tx,
  caseId: string,
  to: CaseStatus,
  context: StatusContext,
) {
  const current = await tx.case.findUnique({ where: { id: caseId }, select: { status: true } });
  if (!current) throw new AppError('Case not found', 404, 'NOT_FOUND');
  assertCaseTransition(current.status, to);
  const updated = await tx.case.update({
    where: { id: caseId },
    data: {
      status: to,
      ...(to === 'CLOSED' ? { closedAt: new Date() } : {}),
      ...(to === 'REOPENED' ? { closedAt: null } : {}),
    },
  });
  await tx.activityLog.create({
    data: {
      caseId,
      actorId: context.actorId ?? null,
      eventType: `CASE_${to}`,
      audience: context.audience ?? Audience.STUDENT,
      metadata: { from: current.status, to, ...(context.reason ? { reason: context.reason } : {}) },
    },
  });
  await auditService.record(tx, {
    actorId: context.actorId ?? null,
    actorRole: context.actorRole,
    action: `CASE_${to}`,
    resourceType: 'CASE',
    resourceId: caseId,
    requestId: context.requestId,
    reason: context.reason,
    before: { status: current.status },
    after: { status: to },
  });
  return updated;
}

export async function assignCoordinator(
  tx: Prisma.TransactionClient,
  caseId: string,
  coordinatorId: string,
  expectedCoordinatorId: string | null,
  context: StatusContext,
) {
  const current = await tx.case.findUnique({
    where: { id: caseId },
    select: { status: true, coordinatorId: true },
  });
  if (!current) throw new AppError('Case not found', 404, 'NOT_FOUND');
  if (current.coordinatorId !== expectedCoordinatorId)
    throw new AppError('Case already claimed', 409, 'CONFLICT');
  if (['CLOSED', 'REJECTED'].includes(current.status))
    throw new AppError('This case is read-only', 409, 'INVALID_TRANSITION');
  if (current.coordinatorId === coordinatorId)
    throw new AppError('Coordinator is already assigned', 409, 'CONFLICT');
  const status = current.status === CaseStatus.SUBMITTED ? CaseStatus.UNDER_REVIEW : current.status;
  const changed = await tx.case.updateMany({
    where: { id: caseId, coordinatorId: expectedCoordinatorId, status: current.status },
    data: { coordinatorId, ...(status !== current.status ? { status } : {}) },
  });
  if (!changed.count) throw new AppError('Case already claimed', 409, 'CONFLICT');
  await tx.activityLog.create({
    data: {
      caseId,
      actorId: context.actorId ?? null,
      eventType: 'COORDINATOR_ASSIGNED',
      audience: Audience.STUDENT,
      metadata: { coordinatorId },
    },
  });
  await auditService.record(tx, {
    actorId: context.actorId ?? null,
    actorRole: context.actorRole,
    action: 'COORDINATOR_ASSIGNED',
    resourceType: 'CASE',
    resourceId: caseId,
    requestId: context.requestId,
    before: { coordinatorId: current.coordinatorId, status: current.status },
    after: { coordinatorId, status },
  });
  return { status, coordinatorId };
}

export async function recomputeCaseStatus(
  tx: Prisma.TransactionClient,
  caseId: string,
  context: StatusContext,
) {
  const [record, tasks] = await Promise.all([
    tx.case.findUnique({ where: { id: caseId }, select: { status: true, coordinatorId: true } }),
    tx.task.findMany({ where: { caseId }, select: { status: true } }),
  ]);
  if (!record) throw new AppError('Case not found', 404, 'NOT_FOUND');
  if (
    !['UNDER_REVIEW', 'ASSIGNED', 'IN_PROGRESS', 'READY_TO_CLOSE', 'REOPENED'].includes(
      record.status,
    )
  )
    return record.status;
  const resolved = tasks.filter((task) =>
    ['COMPLETED', 'CANCELLED', 'WAIVED'].includes(task.status),
  );
  const next =
    tasks.length > 0 &&
    resolved.length === tasks.length &&
    tasks.some((task) => task.status === 'COMPLETED')
      ? CaseStatus.READY_TO_CLOSE
      : tasks.some((task) => ['IN_PROGRESS', 'WAITING_FOR_INFORMATION'].includes(task.status))
        ? CaseStatus.IN_PROGRESS
        : CaseStatus.ASSIGNED;
  if (next === record.status) return record.status;
  await applyCaseTransition(tx, caseId, next, { ...context, audience: Audience.CASE_TEAM });
  if (next === CaseStatus.READY_TO_CLOSE && record.coordinatorId) {
    const alreadySent = await tx.notification.findFirst({
      where: { caseId, recipientId: record.coordinatorId, type: 'CASE_READY_TO_CLOSE' },
    });
    if (!alreadySent)
      await tx.notification.create({
        data: {
          recipientId: record.coordinatorId,
          caseId,
          type: 'CASE_READY_TO_CLOSE',
          title: 'Case ready to close',
          body: 'All case tasks are resolved.',
        },
      });
  }
  return next;
}
