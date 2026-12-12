/* eslint-disable @typescript-eslint/no-explicit-any -- Prisma's nested role DTO is assembled from a role-dependent include graph. */
import { Audience, CaseStatus, MessageType, Prisma, TaskStatus } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { auditService } from '../../services/audit.service';
import {
  canActOnCase,
  canReadCase,
  noteVisibleTo,
  siblingTaskView,
  type CaseAccessContext,
  type PolicyActor,
} from '../../services/access-policy.service';
import {
  applyCaseTransition,
  assignCoordinator,
  recomputeCaseStatus,
} from '../../services/case-status.service';
import { AppError } from '../../utils/AppError';
import { scopeService } from '../../services/scope.service';
import { createForUsers, createNotification } from '../notifications/notifications.service';
import { casesRepository, caseInclude } from './cases.repository';

type Actor = PolicyActor;
type Ctx = { requestId: string };
const isResolved = (s: TaskStatus) => ['COMPLETED', 'CANCELLED', 'WAIVED'].includes(s);
function access(c: any): CaseAccessContext {
  return {
    studentUserId: c.student.userId,
    coordinatorId: c.coordinatorId,
    departmentIds: c.departments.map((x: any) => x.departmentId),
  };
}
async function readableContext(a: Actor, c: any): Promise<CaseAccessContext> {
  const record = access(c);
  if (a.role === 'COORDINATOR') {
    const hasAccess = await scopeService.canReadCase(a.id, c.coordinatorId, record.departmentIds);
    if (hasAccess) record.coordinatorIdsInScope = [a.id];
  }
  return record;
}
function assertOwner(a: Actor, c: any) {
  if (!canActOnCase(a, access(c)))
    throw new AppError('You cannot act on this case', 403, 'FORBIDDEN');
}
function editable(c: any) {
  if (['CLOSED', 'REJECTED'].includes(c.status))
    throw new AppError('This case is read-only', 409, 'INVALID_TRANSITION');
}
function dto(c: any, actor: Actor, policyContext?: CaseAccessContext) {
  const role = actor.role;
  const base = {
    id: c.id,
    caseNumber: c.caseNumber,
    status: c.status,
    priority: c.priority,
    submittedAt: c.submittedAt,
    createdAt: c.createdAt,
    categories: c.supportCategories.map((x: any) => ({ id: x.category.id, name: x.category.name })),
    departments: c.departments.map((x: any) => ({ id: x.department.id, name: x.department.name })),
  };
  const timeline = c.activityLogs
    .filter(
      (x: any) =>
        x.audience === 'STUDENT' ||
        role === 'SUPER_ADMIN' ||
        role === 'COORDINATOR' ||
        (x.audience === 'CASE_TEAM' &&
          actor.departmentIds.some((d) =>
            c.departments.some((cd: any) => cd.departmentId === d),
          )) ||
        (x.audience === 'DEPARTMENT' && actor.departmentIds.includes(x.metadata?.departmentId)),
    )
    .map((x: any) => ({ eventType: x.eventType, metadata: x.metadata, createdAt: x.createdAt }));
  if (role === 'SUPER_ADMIN')
    return {
      ...base,
      coordinator: c.coordinator?.firstName
        ? `${c.coordinator.firstName} ${c.coordinator.lastName}`
        : null,
      taskCount: c.tasks.length,
      timeline,
    };
  if (role === 'STUDENT')
    return {
      ...base,
      statusLabel: {
        SUBMITTED: 'Submitted',
        UNDER_REVIEW: 'Under review',
        WAITING_FOR_STUDENT: 'Action needed from you',
        WAITING_FOR_DEPARTMENT: 'In progress',
        ASSIGNED: 'Assigned to support team',
        IN_PROGRESS: 'In progress',
        READY_TO_CLOSE: 'Ready to close',
        REJECTED: 'Closed',
        CLOSED: 'Closed',
        REOPENED: 'Reopened',
      }[c.status as CaseStatus],
      summary: c.summary,
      description: c.description,
      rejectionReason: c.rejectionReason,
      closingSummary: c.closingSummary,
      coordinator: c.coordinator
        ? { name: `${c.coordinator.firstName} ${c.coordinator.lastName}` }
        : null,
      tasks: c.tasks
        .filter((t: any) => !['CANCELLED', 'WAIVED'].includes(t.status))
        .map((t: any) => ({
          department: t.department.name,
          status:
            t.status === 'PENDING'
              ? 'NOT_STARTED'
              : t.status === 'COMPLETED'
                ? 'COMPLETED'
                : 'IN_PROGRESS',
        })),
      messages: c.messages.map((m: any) => ({
        type: m.messageType,
        body: m.body,
        senderName: `${m.sender.firstName} ${m.sender.lastName}`,
        createdAt: m.createdAt,
      })),
      timeline,
      followUps: c.followUps.map((f: any) => ({
        id: f.id,
        message: f.message,
        status: f.status,
        createdAt: f.createdAt,
      })),
    };
  const policy = policyContext ?? access(c);
  const tasks = c.tasks
    .map((t: any) => {
      const notes = t.notes.filter((n: any) =>
        noteVisibleTo(actor, n.visibility, policy, t.departmentId),
      );
      const raw = {
        taskNumber: t.taskNumber,
        departmentId: t.departmentId,
        departmentName: t.department.name,
        isSensitive: t.department.isSensitive,
        status: t.status,
        dueAt: t.dueAt,
        assigneeName: t.assignee ? `${t.assignee.firstName} ${t.assignee.lastName}` : null,
        completionSummary: t.completionSummary,
        notes: notes.map((n: any) => ({
          visibility: n.visibility,
          content: n.content,
          authorName: `${n.author.firstName} ${n.author.lastName}`,
          departmentName: t.department.name,
        })),
      };
      if (role === 'DEPARTMENT_STAFF' && !actor.departmentIds.includes(t.departmentId))
        return siblingTaskView(actor, raw);
      return {
        id: t.id,
        ...raw,
        notes: notes.map((n: any) => ({
          id: n.id,
          visibility: n.visibility,
          content: n.content,
          authorName: `${n.author.firstName} ${n.author.lastName}`,
          departmentName: t.department.name,
          createdAt: n.createdAt,
        })),
      };
    })
    .filter(Boolean);
  if (role === 'DEPARTMENT_STAFF') {
    const ownTasks = tasks.filter((task: any) => actor.departmentIds.includes(task.departmentId));
    const ownTask =
      ownTasks.find((task: any) => !isResolved(task.status)) ?? ownTasks.at(-1) ?? null;
    const siblingTasks = tasks.filter(
      (task: any) => !actor.departmentIds.includes(task.departmentId),
    );
    return {
      caseContext: {
        caseNumber: c.caseNumber,
        summary: c.summary,
        supportCategories: c.supportCategories.map((x: any) => x.category.name),
        priority: c.priority,
        status: c.status,
      },
      ownTask,
      siblingTasks,
      timeline,
    };
  }
  return {
    ...base,
    summary: c.summary,
    description: c.description,
    coordinator: c.coordinator
      ? { id: c.coordinator.id, name: `${c.coordinator.firstName} ${c.coordinator.lastName}` }
      : null,
    student:
      role === 'COORDINATOR'
        ? { name: `${c.student.user.firstName} ${c.student.user.lastName}` }
        : undefined,
    tasks,
    messages: c.messages.map((m: any) => ({
      id: m.id,
      type: m.messageType,
      body: m.body,
      sender: { id: m.sender.id, name: `${m.sender.firstName} ${m.sender.lastName}` },
      createdAt: m.createdAt,
    })),
    timeline,
    followUps: c.followUps.map((f: any) => ({
      id: f.id,
      message: f.message,
      status: f.status,
      createdAt: f.createdAt,
    })),
  };
}
export const casesService = {
  async create(actor: Actor, input: any, requestId: string) {
    return prisma.$transaction(async (tx) => {
      if (actor.role !== 'STUDENT') throw new AppError('Forbidden', 403, 'FORBIDDEN');
      const student = await tx.student.findUnique({ where: { userId: actor.id } });
      if (!student) throw new AppError('Student profile not found', 409, 'CONFLICT');
      const cats = await tx.supportCategory.findMany({
        where: { id: { in: input.categoryIds }, isActive: true },
      });
      if (cats.length !== input.categoryIds.length)
        throw new AppError('Invalid support category', 400, 'VALIDATION_ERROR');
      if (input.previousCaseId) {
        const prev = await tx.case.findFirst({
          where: { id: input.previousCaseId, studentId: student.id, status: 'CLOSED' },
        });
        if (!prev)
          throw new AppError('Previous case must be your closed case', 400, 'VALIDATION_ERROR');
      }
      const now = new Date();
      const c = await tx.case.create({
        data: {
          studentId: student.id,
          previousCaseId: input.previousCaseId,
          summary: input.summary,
          description: input.description,
          preferredContactMethod: input.preferredContactMethod,
          consent: true,
          consentVersion: 'v1',
          consentedAt: now,
          submittedAt: now,
          supportCategories: {
            create: input.categoryIds.map((categoryId: string) => ({ categoryId })),
          },
        },
        include: caseInclude,
      });
      await tx.activityLog.create({
        data: {
          caseId: c.id,
          actorId: actor.id,
          eventType: 'CASE_SUBMITTED',
          audience: Audience.STUDENT,
          metadata: { caseNumber: c.caseNumber },
        },
      });
      await auditService.record(tx, {
        actorId: actor.id,
        actorRole: actor.role,
        action: 'CASE_SUBMITTED',
        resourceType: 'CASE',
        resourceId: c.id,
        requestId,
        after: { caseNumber: c.caseNumber, status: c.status },
      });
      const coords = await casesRepository.listCoordinatorIds(tx);
      await createForUsers(
        tx,
        coords.map((x) => x.id),
        {
          caseId: c.id,
          type: 'CASE_SUBMITTED',
          title: 'New case submitted',
          body: `${c.caseNumber} is ready for review.`,
        },
      );
      return dto(c, actor);
    });
  },
  async mine(actor: Actor, q: any) {
    const student = await prisma.student.findUnique({ where: { userId: actor.id } });
    if (!student) return { items: [], page: q.page, limit: q.limit, total: 0 };
    const where: Prisma.CaseWhereInput = {
      studentId: student.id,
      ...(q.status ? { status: q.status } : {}),
    };
    const [rows, total] = await casesRepository.list(where, q.page, q.limit, 'createdAt', 'desc');
    return { items: rows.map((x) => dto(x, actor)), page: q.page, limit: q.limit, total };
  },
  async list(actor: Actor, q: any) {
    const where: Prisma.CaseWhereInput = {};
    if (q.view === 'mine') where.coordinatorId = actor.id;
    if (q.view === 'unassigned') where.coordinatorId = null;
    if (q.view === 'closed') where.status = 'CLOSED';
    else if (q.status) where.status = q.status;
    if (q.priority) where.priority = q.priority;
    if (q.departmentId) where.departments = { some: { departmentId: q.departmentId } };
    if (q.dateFrom || q.dateTo)
      where.submittedAt = {
        ...(q.dateFrom ? { gte: q.dateFrom } : {}),
        ...(q.dateTo ? { lte: q.dateTo } : {}),
      };
    if (q.q)
      where.OR = [
        { caseNumber: { contains: q.q, mode: 'insensitive' } },
        { summary: { contains: q.q, mode: 'insensitive' } },
      ];
    if (actor.role === 'COORDINATOR') {
      const scope = await scopeService.departmentIds(actor.id);
      if (!scope.university) {
        where.AND = [
          ...(Array.isArray(where.AND) ? where.AND : where.AND ? [where.AND] : []),
          {
            OR: [
              { coordinatorId: actor.id },
              {
                departments: {
                  some: {
                    departmentId: {
                      in: scope.departmentIds,
                    },
                  },
                },
              },
            ],
          },
        ];
      }
    }
    const [rows, total] = await casesRepository.list(where, q.page, q.limit, q.sort, q.order);
    return {
      items: rows.map((x) => ({
        caseNumber: x.caseNumber,
        ...(actor.role === 'COORDINATOR' ? { summary: x.summary } : {}),
        priority: x.priority,
        status: x.status,
        coordinator: x.coordinator ? `${x.coordinator.firstName} ${x.coordinator.lastName}` : null,
        departments: x.departments.map((y) => y.department.name),
        taskCount: x.tasks.length,
        resolvedTaskCount: x.tasks.filter((t) => isResolved(t.status)).length,
        hasOverdue: x.tasks.some((t) => t.dueAt && t.dueAt < new Date() && !isResolved(t.status)),
        nextAction:
          x.status === 'SUBMITTED'
            ? 'Review'
            : x.status === 'READY_TO_CLOSE'
              ? 'Close case'
              : x.status,
        submittedAt: x.submittedAt,
      })),
      page: q.page,
      limit: q.limit,
      total,
    };
  },
  async get(actor: Actor, id: string) {
    const c = await casesRepository.findById(id);
    if (!c) throw new AppError('Case not found', 404, 'NOT_FOUND');
    if (actor.role === 'COORDINATOR') {
      await scopeService.assertCaseScope(
        actor.id,
        c.coordinatorId,
        c.departments.map((department) => department.departmentId),
      );
    }
    if (
      actor.role === 'DEPARTMENT_STAFF' &&
      !c.tasks.some((t) => actor.departmentIds.includes(t.departmentId))
    )
      throw new AppError('Case not found', 404, 'NOT_FOUND');
    const context = await readableContext(actor, c);
    if (!canReadCase(actor, context)) throw new AppError('Case not found', 404, 'NOT_FOUND');
    return dto(c, actor, context);
  },
  async claim(actor: Actor, id: string, targetId: string | undefined, ctx: Ctx) {
    return prisma.$transaction(async (tx) => {
      const c = await tx.case.findUnique({ where: { id }, include: caseInclude });
      if (!c) throw new AppError('Case not found', 404, 'NOT_FOUND');
      if (['CLOSED', 'REJECTED'].includes(c.status))
        throw new AppError('This case is read-only', 409, 'INVALID_TRANSITION');
      let coordinatorId = actor.id;
      if (actor.role === 'SUPER_ADMIN') {
        if (!targetId) throw new AppError('coordinatorId is required', 400, 'VALIDATION_ERROR');
        coordinatorId = targetId;
      } else if (actor.role !== 'COORDINATOR') throw new AppError('Forbidden', 403, 'FORBIDDEN');
      if (actor.role === 'COORDINATOR') {
        await scopeService.assertCaseScope(
          actor.id,
          c.coordinatorId,
          c.departments.map((department) => department.departmentId),
        );
      }
      if (actor.role === 'COORDINATOR' && c.coordinatorId)
        throw new AppError('Already assigned', 409, 'CONFLICT');
      if (actor.role === 'SUPER_ADMIN' && c.coordinatorId === coordinatorId)
        throw new AppError('Already assigned', 409, 'CONFLICT');
      if (c.coordinatorId && actor.role !== 'SUPER_ADMIN')
        throw new AppError('Already assigned', 409, 'CONFLICT');
      const u = await tx.user.findFirst({
        where: { id: coordinatorId, role: 'COORDINATOR', isActive: true },
      });
      if (!u) throw new AppError('Invalid coordinator', 400, 'VALIDATION_ERROR');
      await assignCoordinator(tx, id, coordinatorId, c.coordinatorId, {
        actorId: actor.id,
        actorRole: actor.role,
        requestId: ctx.requestId,
      });
      await createNotification(tx, {
        recipientId: c.student.userId,
        caseId: id,
        type: 'COORDINATOR_ASSIGNED',
        title: 'Coordinator assigned',
        body: 'A coordinator has been assigned to your case.',
      });
      return dto((await tx.case.findUnique({ where: { id }, include: caseInclude }))!, actor);
    });
  },
  async action(actor: Actor, id: string, action: string, input: any, ctx: Ctx) {
    return prisma.$transaction(async (tx) => {
      const c = await tx.case.findUnique({ where: { id }, include: caseInclude });
      if (!c) throw new AppError('Case not found', 404, 'NOT_FOUND');
      if (action === 'respond') {
        if (actor.role !== 'STUDENT' || actor.id !== c.student.userId)
          throw new AppError('Forbidden', 403, 'FORBIDDEN');
      } else assertOwner(actor, c);
      editable(c);
      let notification: any = null;
      if (action === 'reject') {
        await applyCaseTransition(tx, id, 'REJECTED', {
          actorId: actor.id,
          actorRole: actor.role,
          requestId: ctx.requestId,
          reason: input.reason,
        });
        await tx.case.update({ where: { id }, data: { rejectionReason: input.reason } });
        notification = {
          type: 'CASE_UPDATE',
          title: 'Case decision',
          body: 'Your case was not accepted.',
        };
      }
      if (action === 'request-info') {
        await applyCaseTransition(tx, id, 'WAITING_FOR_STUDENT', {
          actorId: actor.id,
          actorRole: actor.role,
          requestId: ctx.requestId,
        });
        await tx.caseMessage.create({
          data: {
            caseId: id,
            senderId: actor.id,
            messageType: MessageType.INFO_REQUEST,
            body: input.message,
          },
        });
        notification = {
          type: 'INFO_REQUESTED',
          title: 'Information requested',
          body: 'Your coordinator requested more information.',
        };
      }
      if (action === 'updates') {
        await tx.caseMessage.create({
          data: {
            caseId: id,
            senderId: actor.id,
            messageType: MessageType.UPDATE,
            body: input.body,
          },
        });
        notification = {
          type: 'CASE_UPDATE',
          title: 'Case update',
          body: 'Your coordinator sent an update.',
        };
      }
      if (action === 'respond') {
        if (c.status !== 'WAITING_FOR_STUDENT')
          throw new AppError('Case is not waiting for a response', 409, 'INVALID_TRANSITION');
        await tx.caseMessage.create({
          data: {
            caseId: id,
            senderId: actor.id,
            messageType: MessageType.REPLY,
            body: input.body,
          },
        });
        await applyCaseTransition(tx, id, 'UNDER_REVIEW', {
          actorId: actor.id,
          actorRole: actor.role,
          requestId: ctx.requestId,
        });
        if (c.tasks.length)
          await recomputeCaseStatus(tx, id, {
            actorId: actor.id,
            actorRole: actor.role,
            requestId: ctx.requestId,
          });
        if (c.coordinatorId)
          await createNotification(tx, {
            recipientId: c.coordinatorId,
            caseId: id,
            type: 'STUDENT_RESPONDED',
            title: 'Student responded',
            body: 'The student responded to your request.',
          });
      }
      if (action === 'add-department' || action === 'remove-department') {
        if (action === 'add-department') {
          const department = await tx.department.findFirst({
            where: { id: input.departmentId, isActive: true },
          });
          if (!department) throw new AppError('Department not found', 400, 'VALIDATION_ERROR');
          await tx.caseDepartment.upsert({
            where: { caseId_departmentId: { caseId: id, departmentId: input.departmentId } },
            create: { caseId: id, departmentId: input.departmentId },
            update: {},
          });
        } else {
          const unresolved = await tx.task.count({
            where: {
              caseId: id,
              departmentId: input.departmentId,
              status: { notIn: ['COMPLETED', 'CANCELLED', 'WAIVED'] },
            },
          });
          if (unresolved) throw new AppError('Department has an unresolved task', 409, 'CONFLICT');
          await tx.caseDepartment.deleteMany({
            where: { caseId: id, departmentId: input.departmentId },
          });
        }
        await tx.activityLog.create({
          data: {
            caseId: id,
            actorId: actor.id,
            eventType: 'CASE_TEAM_CHANGED',
            audience: Audience.CASE_TEAM,
            metadata: { departmentId: input.departmentId, action },
          },
        });
        await auditService.record(tx, {
          actorId: actor.id,
          actorRole: actor.role,
          action: action === 'add-department' ? 'DEPARTMENT_ADDED' : 'DEPARTMENT_REMOVED',
          resourceType: 'CASE',
          resourceId: id,
          requestId: ctx.requestId,
          after: { departmentId: input.departmentId, action },
        });
      }
      if (notification)
        await createNotification(tx, {
          recipientId: c.student.userId,
          caseId: id,
          ...notification,
        });
      return dto((await tx.case.findUnique({ where: { id }, include: caseInclude }))!, actor);
    });
  },
  async createFollowUp(actor: Actor, id: string, message: string) {
    return prisma.$transaction(async (tx) => {
      const c = await tx.case.findUnique({ where: { id }, include: { student: true } });
      if (!c) throw new AppError('Case not found', 404, 'NOT_FOUND');
      if (actor.role !== 'STUDENT' || c.student.userId !== actor.id)
        throw new AppError('Case not found', 404, 'NOT_FOUND');
      if (c.status !== 'CLOSED')
        throw new AppError('Follow-up requires a closed case', 409, 'INVALID_TRANSITION');
      const f = await tx.followUp.create({ data: { caseId: id, studentId: actor.id, message } });
      await tx.activityLog.create({
        data: {
          caseId: id,
          actorId: actor.id,
          eventType: 'FOLLOW_UP_SUBMITTED',
          audience: Audience.STUDENT,
          metadata: { followUpId: f.id },
        },
      });
      if (c.coordinatorId)
        await createNotification(tx, {
          recipientId: c.coordinatorId,
          caseId: id,
          type: 'FOLLOW_UP_SUBMITTED',
          title: 'Follow-up submitted',
          body: 'A student submitted a follow-up.',
        });
      return { id: f.id, caseId: f.caseId, status: f.status, createdAt: f.createdAt };
    });
  },
  async levelAction(actor: Actor, id: string, action: string, input: any, ctx: Ctx) {
    return prisma.$transaction(async (tx) => {
      const c = await tx.case.findUnique({ where: { id }, include: caseInclude });
      if (!c) throw new AppError('Case not found', 404, 'NOT_FOUND');
      assertOwner(actor, c);
      if (action === 'escalate') {
        if (!['ASSIGNED', 'IN_PROGRESS'].includes(c.status) || c.isEscalated)
          throw new AppError('Case cannot be escalated', 409, 'INVALID_TRANSITION');
        await tx.case.update({
          where: { id },
          data: { isEscalated: true, escalatedAt: new Date(), escalationReason: input.reason },
        });
        await auditService.record(tx, {
          actorId: actor.id,
          actorRole: actor.role,
          action: 'CASE_ESCALATED',
          resourceType: 'CASE',
          resourceId: id,
          requestId: ctx.requestId,
          reason: input.reason,
        });
        await tx.activityLog.create({
          data: {
            caseId: id,
            actorId: actor.id,
            eventType: 'CASE_ESCALATED',
            audience: Audience.CASE_TEAM,
            metadata: { reason: input.reason },
          },
        });
        const overdue = c.tasks.filter(
          (t: any) => t.dueAt && t.dueAt < new Date() && !isResolved(t.status),
        );
        await createForUsers(tx, overdue.map((t: any) => t.assigneeId).filter(Boolean), {
          caseId: id,
          type: 'CASE_ESCALATED',
          title: 'Case escalated',
          body: `${c.caseNumber} was escalated.`,
        });
        const admins = await tx.user.findMany({
          where: { role: 'SUPER_ADMIN', isActive: true },
          select: { id: true },
        });
        await createForUsers(
          tx,
          admins.map((u) => u.id),
          {
            caseId: id,
            type: 'CASE_ESCALATED',
            title: 'Case escalated',
            body: `${c.caseNumber} was escalated.`,
          },
        );
      }
      if (action === 'close') {
        if (c.status !== 'READY_TO_CLOSE')
          throw new AppError(
            'All tasks must be resolved before closing',
            409,
            'INVALID_TRANSITION',
          );
        await tx.case.update({ where: { id }, data: { closingSummary: input.closingSummary } });
        if (input.internalNote)
          await tx.taskNote.create({
            data: {
              caseId: id,
              taskId: c.tasks.find((task: any) => task.status === 'COMPLETED')!.id,
              authorId: actor.id,
              content: input.internalNote,
              visibility: 'CASE_TEAM_INTERNAL',
            },
          });
        await applyCaseTransition(tx, id, 'CLOSED', {
          actorId: actor.id,
          actorRole: actor.role,
          requestId: ctx.requestId,
        });
        await createNotification(tx, {
          recipientId: c.student.userId,
          caseId: id,
          type: 'CASE_CLOSED',
          title: 'Case closed',
          body: input.closingSummary,
        });
        const team = await tx.departmentMember.findMany({
          where: {
            departmentId: { in: c.departments.map((d: any) => d.departmentId) },
            isActive: true,
            user: { isActive: true },
          },
          select: { userId: true },
        });
        await createForUsers(
          tx,
          [...team.map((member) => member.userId), ...(c.coordinatorId ? [c.coordinatorId] : [])],
          {
            caseId: id,
            type: 'CASE_CLOSED',
            title: 'Case closed',
            body: `${c.caseNumber} has been closed.`,
          },
        );
      }
      if (action === 'reopen') {
        if (c.status !== 'CLOSED')
          throw new AppError('Only closed cases can be reopened', 409, 'INVALID_TRANSITION');
        if (input.followUpId) {
          const f = await tx.followUp.findFirst({
            where: { id: input.followUpId, caseId: id, status: 'OPEN' },
          });
          if (!f) throw new AppError('Follow-up not found', 404, 'NOT_FOUND');
          await tx.followUp.update({
            where: { id: f.id },
            data: { status: 'HANDLED', handledAt: new Date() },
          });
        }
        await applyCaseTransition(tx, id, 'REOPENED', {
          actorId: actor.id,
          actorRole: actor.role,
          requestId: ctx.requestId,
          reason: input.reason,
        });
        await createNotification(tx, {
          recipientId: c.student.userId,
          caseId: id,
          type: 'CASE_REOPENED',
          title: 'Case reopened',
          body: 'Your case has been reopened.',
        });
        const team = await tx.departmentMember.findMany({
          where: {
            departmentId: { in: c.departments.map((d: any) => d.departmentId) },
            isActive: true,
            user: { isActive: true },
          },
          select: { userId: true },
        });
        await createForUsers(
          tx,
          [...team.map((member) => member.userId), ...(c.coordinatorId ? [c.coordinatorId] : [])],
          {
            caseId: id,
            type: 'CASE_REOPENED',
            title: 'Case reopened',
            body: `${c.caseNumber} has been reopened.`,
          },
        );
      }
      return dto((await tx.case.findUnique({ where: { id }, include: caseInclude }))!, actor);
    });
  },
  async taskAction() {
    return null;
  },
};
