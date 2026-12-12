/* eslint-disable @typescript-eslint/no-explicit-any -- the access context is assembled from role-dependent Prisma relations. */
import { Audience, NoteVisibility, Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { auditService } from '../../services/audit.service';
import {
  canActOnCase,
  canReadTask,
  canWriteTask,
  noteVisibleTo,
} from '../../services/access-policy.service';
import { applyTaskTransition } from '../../services/task-status.service';
import { recomputeCaseStatus } from '../../services/case-status.service';
import { AppError } from '../../utils/AppError';
import { createForUsers, createNotification } from '../notifications/notifications.service';
import { tasksRepository } from './tasks.repository';
async function access(t: any, actor: any) {
  const record = {
    studentUserId: t.case.student.userId,
    coordinatorId: t.case.coordinatorId,
    departmentIds: t.case.departments.map((d: any) => d.departmentId),
  };
  if (actor.role === 'COORDINATOR') {
    const scopes = await prisma.coordinatorScope.findMany({ where: { userId: actor.id } });
    if (
      scopes.some(
        (scope) =>
          scope.scopeType === 'UNIVERSITY' ||
          (!!scope.departmentId && record.departmentIds.includes(scope.departmentId)),
      )
    ) {
      return { ...record, coordinatorIdsInScope: [actor.id] };
    }
  }
  return record;
}
function dto(
  t: any,
  actor: any,
  caseContext = {
    studentUserId: t.case.student.userId,
    coordinatorId: t.case.coordinatorId,
    departmentIds: t.case.departments.map((d: any) => d.departmentId),
  },
) {
  return {
    id: t.id,
    taskNumber: t.taskNumber,
    title: t.title,
    instructions: t.instructions,
    status: t.status,
    priority: t.priority,
    dueAt: t.dueAt,
    startedAt: t.startedAt,
    completedAt: t.completedAt,
    completionSummary: actor.role === 'STUDENT' ? undefined : t.completionSummary,
    department: { id: t.department.id, name: t.department.name },
    assignee: t.assignee
      ? { id: t.assignee.id, name: `${t.assignee.firstName} ${t.assignee.lastName}` }
      : null,
    case: {
      id: t.case.id,
      caseNumber: t.case.caseNumber,
      status: t.case.status,
      summary: actor.role === 'STUDENT' ? undefined : t.case.summary,
    },
    notes: t.notes
      .filter((n: any) => noteVisibleTo(actor, n.visibility, caseContext, t.departmentId))
      .map((n: any) => ({
        id: n.id,
        content: n.content,
        visibility: n.visibility,
        authorName: `${n.author.firstName} ${n.author.lastName}`,
        departmentName: t.department.name,
        createdAt: n.createdAt,
      })),
  };
}
function assertOpen(c: any) {
  if (['CLOSED', 'REJECTED'].includes(c.status))
    throw new AppError('This case is read-only', 409, 'INVALID_TRANSITION');
}
export const tasksService = {
  async create(actor: any, caseId: string, input: any, requestId: string) {
    try {
      return await prisma.$transaction(async (tx) => {
        const c = await tx.case.findUnique({
          where: { id: caseId },
          include: { student: true, departments: true },
        });
        if (!c) throw new AppError('Case not found', 404, 'NOT_FOUND');
        if (
          !canActOnCase(actor, {
            studentUserId: c.student.userId,
            coordinatorId: c.coordinatorId,
            departmentIds: c.departments.map((d) => d.departmentId),
          })
        )
          throw new AppError('Forbidden', 403, 'FORBIDDEN');
        if (
          !['UNDER_REVIEW', 'ASSIGNED', 'IN_PROGRESS', 'READY_TO_CLOSE', 'REOPENED'].includes(
            c.status,
          )
        )
          throw new AppError('Tasks cannot be added in this case state', 409, 'INVALID_TRANSITION');
        const ids: string[] = [];
        for (const item of input.tasks) {
          if (item.dueAt <= new Date())
            throw new AppError('Due date must be in the future', 400, 'VALIDATION_ERROR');
          const dep = await tx.department.findFirst({
            where: { id: item.departmentId, isActive: true },
          });
          if (!dep) throw new AppError('Invalid department', 400, 'VALIDATION_ERROR');
          const open = await tx.task.findFirst({
            where: {
              caseId,
              departmentId: item.departmentId,
              status: { notIn: ['COMPLETED', 'CANCELLED', 'WAIVED'] },
            },
          });
          if (open)
            throw new AppError('An open task already exists for this department', 409, 'CONFLICT');
          await tx.caseDepartment.upsert({
            where: { caseId_departmentId: { caseId, departmentId: item.departmentId } },
            create: { caseId, departmentId: item.departmentId },
            update: {},
          });
          const t = await tx.task.create({
            data: {
              caseId,
              departmentId: item.departmentId,
              title: item.title,
              instructions: item.instructions,
              priority: item.priority,
              dueAt: item.dueAt,
            },
          });
          await auditService.record(tx, {
            actorId: actor.id,
            actorRole: actor.role,
            action: 'TASK_CREATED',
            resourceType: 'TASK',
            resourceId: t.id,
            requestId,
            after: { caseId, departmentId: item.departmentId, taskNumber: t.taskNumber },
          });
          ids.push(t.id);
          await tx.activityLog.create({
            data: {
              caseId,
              taskId: t.id,
              actorId: actor.id,
              eventType: 'TASK_ASSIGNED',
              audience: Audience.CASE_TEAM,
              metadata: { departmentId: item.departmentId, taskNumber: t.taskNumber },
            },
          });
          await tx.activityLog.create({
            data: {
              caseId,
              taskId: t.id,
              actorId: actor.id,
              eventType: 'TASK_ASSIGNED',
              audience: Audience.STUDENT,
              metadata: { departmentName: dep.name },
            },
          });
          const members = await tx.departmentMember.findMany({
            where: { departmentId: item.departmentId, isActive: true, user: { isActive: true } },
            select: { userId: true },
          });
          await createForUsers(
            tx,
            members.map((m) => m.userId),
            {
              caseId,
              taskId: t.id,
              type: 'TASK_ASSIGNED',
              title: 'Task assigned',
              body: `A task has been assigned to ${dep.name}.`,
            },
          );
        }
        await recomputeCaseStatus(tx, caseId, {
          actorId: actor.id,
          actorRole: actor.role,
          requestId,
        });
        const result = [];
        for (const id of ids) {
          const task = await tasksRepository.findById(id, tx);
          if (task) result.push(dto(task, actor));
        }
        return result;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new AppError('An open task already exists for this department', 409, 'CONFLICT');
      }
      throw error;
    }
  },
  async listMine(actor: any, q: any) {
    const where: Prisma.TaskWhereInput = {
      departmentId: { in: actor.departmentIds },
      ...(q.status ? { status: q.status } : {}),
      ...(q.assigned === 'me'
        ? { assigneeId: actor.id }
        : q.assigned === 'unassigned'
          ? { assigneeId: null }
          : {}),
      ...(q.q
        ? {
            OR: [
              { taskNumber: { contains: q.q, mode: 'insensitive' } },
              { title: { contains: q.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const effectiveWhere: Prisma.TaskWhereInput = q.overdue
      ? {
          AND: [
            where,
            { dueAt: { lt: new Date() }, status: { notIn: ['COMPLETED', 'CANCELLED', 'WAIVED'] } },
          ],
        }
      : where;
    const [rows, total] = await Promise.all([
      prisma.task.findMany({
        where: effectiveWhere,
        include: {
          department: true,
          case: { select: { id: true, caseNumber: true, status: true } },
        },
        skip: (q.page - 1) * q.limit,
        take: q.limit,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.task.count({ where: effectiveWhere }),
    ]);
    return {
      items: rows.map((t) => ({
        id: t.id,
        taskNumber: t.taskNumber,
        title: t.title,
        status: t.status,
        priority: t.priority,
        dueAt: t.dueAt,
        department: t.department.name,
        case: { id: t.case.id, caseNumber: t.case.caseNumber, status: t.case.status },
      })),
      page: q.page,
      limit: q.limit,
      total,
    };
  },
  async get(actor: any, id: string) {
    const t = await tasksRepository.findById(id);
    if (!t) throw new AppError('Task not found', 404, 'NOT_FOUND');
    const caseContext = await access(t, actor);
    if (
      !canReadTask(actor, {
        departmentId: t.departmentId,
        assigneeId: t.assigneeId,
        case: caseContext,
      })
    )
      throw new AppError('Task not found', 404, 'NOT_FOUND');
    return dto(t, actor, caseContext);
  },
  async act(actor: any, id: string, action: string, input: any, requestId: string) {
    return prisma.$transaction(async (tx) => {
      const t = await tasksRepository.findById(id, tx);
      if (!t) throw new AppError('Task not found', 404, 'NOT_FOUND');
      const caseContext = await access(t, actor);
      if (
        !canReadTask(actor, {
          departmentId: t.departmentId,
          assigneeId: t.assigneeId,
          case: caseContext,
        })
      )
        throw new AppError('Task not found', 404, 'NOT_FOUND');
      if (
        !canWriteTask(actor, {
          departmentId: t.departmentId,
          assigneeId: t.assigneeId,
          case: caseContext,
        })
      )
        throw new AppError('Forbidden', 403, 'FORBIDDEN');
      assertOpen(t.case);
      const owner = actor.role !== 'DEPARTMENT_STAFF';
      if (owner && actor.role === 'COORDINATOR' && t.case.coordinatorId !== actor.id)
        throw new AppError('Forbidden', 403, 'FORBIDDEN');
      if (!owner && t.assigneeId !== actor.id && action !== 'claim')
        throw new AppError('Only the assignee may update this task', 403, 'FORBIDDEN');
      if (action === 'claim') {
        const changed = await tx.task.updateMany({
          where: {
            id,
            departmentId: { in: actor.departmentIds },
            assigneeId: null,
            status: 'PENDING',
          },
          data: { assigneeId: actor.id },
        });
        if (!changed.count) throw new AppError('Task already claimed', 409, 'CONFLICT');
        await applyTaskTransition(tx, id, 'ASSIGNED', {
          actorId: actor.id,
          actorRole: actor.role,
          requestId,
        });
        if (t.case.coordinatorId)
          await createNotification(tx, {
            recipientId: t.case.coordinatorId,
            caseId: t.caseId,
            taskId: id,
            type: 'TASK_CLAIMED',
            title: 'Task claimed',
            body: `${t.taskNumber} has been claimed.`,
          });
      } else if (action === 'status') {
        if (input.status === 'WAITING_FOR_INFORMATION' && !input.note)
          throw new AppError('A note is required', 400, 'VALIDATION_ERROR');
        if (t.status === 'PENDING') throw new AppError('Claim this task first', 409, 'CONFLICT');
        await applyTaskTransition(tx, id, input.status, {
          actorId: actor.id,
          actorRole: actor.role,
          requestId,
          reason: input.note,
        });
        if (input.note)
          await tx.taskNote.create({
            data: {
              caseId: t.caseId,
              taskId: id,
              authorId: actor.id,
              content: input.note,
              visibility: NoteVisibility.CASE_TEAM_INTERNAL,
            },
          });
        if (t.case.coordinatorId)
          await createNotification(tx, {
            recipientId: t.case.coordinatorId,
            caseId: t.caseId,
            taskId: id,
            type:
              input.status === 'WAITING_FOR_INFORMATION'
                ? 'TASK_NEEDS_INFO'
                : 'TASK_STATUS_CHANGED',
            title:
              input.status === 'WAITING_FOR_INFORMATION'
                ? 'Task needs information'
                : 'Task status updated',
            body: `${t.taskNumber} is now ${input.status}.`,
          });
      } else if (action === 'complete') {
        if (t.status === 'PENDING') throw new AppError('Claim this task first', 409, 'CONFLICT');
        await tx.task.update({
          where: { id },
          data: { completionSummary: input.completionSummary },
        });
        await applyTaskTransition(tx, id, 'COMPLETED', {
          actorId: actor.id,
          actorRole: actor.role,
          requestId,
        });
        if (t.case.coordinatorId)
          await createNotification(tx, {
            recipientId: t.case.coordinatorId,
            caseId: t.caseId,
            taskId: id,
            type: 'TASK_COMPLETED',
            title: 'Task completed',
            body: `${t.taskNumber} was completed.`,
          });
      } else if (action === 'note') {
        if (input.visibility === 'STUDENT_VISIBLE' && actor.role !== 'COORDINATOR')
          throw new AppError(
            'Only the owner coordinator may create student-visible notes',
            403,
            'FORBIDDEN',
          );
        if (input.visibility === 'RESTRICTED')
          throw new AppError('Restricted notes are not allowed', 400, 'VALIDATION_ERROR');
        await tx.taskNote.create({
          data: {
            caseId: t.caseId,
            taskId: id,
            authorId: actor.id,
            content: input.content,
            visibility: input.visibility,
          },
        });
        await tx.activityLog.create({
          data: {
            caseId: t.caseId,
            taskId: id,
            actorId: actor.id,
            eventType: 'TASK_NOTE_ADDED',
            audience:
              input.visibility === 'DEPARTMENT_INTERNAL'
                ? Audience.DEPARTMENT
                : input.visibility === 'STUDENT_VISIBLE'
                  ? Audience.STUDENT
                  : Audience.CASE_TEAM,
            metadata: { departmentId: t.departmentId },
          },
        });
      } else if (action === 'edit') {
        if (input.dueAt && input.dueAt <= new Date())
          throw new AppError('Due date must be in the future', 400, 'VALIDATION_ERROR');
        await tx.task.update({ where: { id }, data: input });
        await tx.activityLog.create({
          data: {
            caseId: t.caseId,
            taskId: id,
            actorId: actor.id,
            eventType: 'TASK_UPDATED',
            audience: Audience.CASE_TEAM,
            metadata: { departmentId: t.departmentId },
          },
        });
        await auditService.record(tx, {
          actorId: actor.id,
          actorRole: actor.role,
          action: 'TASK_UPDATED',
          resourceType: 'TASK',
          resourceId: id,
          requestId,
          after: input,
        });
      } else if (['cancel', 'waive', 'reopen'].includes(action)) {
        if (action === 'reopen' && t.status !== 'COMPLETED')
          throw new AppError('Only completed tasks can be reopened', 409, 'INVALID_TRANSITION');
        const to =
          action === 'cancel' ? 'CANCELLED' : action === 'waive' ? 'WAIVED' : 'IN_PROGRESS';
        await applyTaskTransition(tx, id, to, {
          actorId: actor.id,
          actorRole: actor.role,
          requestId,
          reason: input.reason,
        });
      } else if (action === 'respond') {
        await applyTaskTransition(tx, id, 'IN_PROGRESS', {
          actorId: actor.id,
          actorRole: actor.role,
          requestId,
          reason: input.message,
        });
        if (t.assigneeId)
          await createNotification(tx, {
            recipientId: t.assigneeId,
            caseId: t.caseId,
            taskId: id,
            type: 'TASK_INFO_ANSWERED',
            title: 'Task information answered',
            body: 'The coordinator responded to your question.',
          });
      }
      const updated = await tasksRepository.findById(id, tx);
      return dto(updated, actor, caseContext);
    });
  },
};
