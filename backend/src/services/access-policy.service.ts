import type { NoteVisibility, UserRole } from '@prisma/client';

export interface PolicyActor {
  id: string;
  role: UserRole;
  departmentIds: string[];
}

export interface CaseAccessContext {
  studentUserId: string;
  coordinatorId: string | null;
  coordinatorIdsInScope?: string[];
  departmentIds: string[];
}

export interface TaskAccessContext {
  departmentId: string;
  assigneeId: string | null;
  case: CaseAccessContext;
}

export function canReadCase(actor: PolicyActor, record: CaseAccessContext): boolean {
  if (actor.role === 'SUPER_ADMIN') return true;
  if (actor.role === 'STUDENT') return actor.id === record.studentUserId;
  if (actor.role === 'COORDINATOR') {
    return record.coordinatorId === null || record.coordinatorId === actor.id || record.coordinatorIdsInScope?.includes(actor.id) === true;
  }
  return actor.role === 'DEPARTMENT_STAFF' && record.departmentIds.some((id) => actor.departmentIds.includes(id));
}

export function canActOnCase(actor: PolicyActor, record: CaseAccessContext): boolean {
  return actor.role === 'SUPER_ADMIN' || (actor.role === 'COORDINATOR' && record.coordinatorId === actor.id);
}

export function canReadTask(actor: PolicyActor, task: TaskAccessContext): boolean {
  if (actor.role === 'SUPER_ADMIN') return true;
  if (actor.role === 'DEPARTMENT_STAFF') return actor.departmentIds.includes(task.departmentId);
  if (actor.role === 'STUDENT') return actor.id === task.case.studentUserId;
  return actor.role === 'COORDINATOR' && canReadCase(actor, task.case);
}

export function canWriteTask(actor: PolicyActor, task: TaskAccessContext): boolean {
  if (actor.role === 'SUPER_ADMIN') return true;
  if (actor.role === 'DEPARTMENT_STAFF') return actor.departmentIds.includes(task.departmentId);
  return actor.role === 'COORDINATOR' && task.case.coordinatorId === actor.id;
}

export function noteVisibleTo(
  actor: PolicyActor,
  visibility: NoteVisibility,
  record: CaseAccessContext,
  authorDepartmentId?: string | null,
): boolean {
  if (visibility === 'RESTRICTED') return false;
  if (visibility === 'STUDENT_VISIBLE') {
    if (actor.role === 'SUPER_ADMIN') return false;
    return canReadCase(actor, record);
  }
  if (actor.role === 'COORDINATOR') return canReadCase(actor, record);
  if (visibility === 'CASE_TEAM_INTERNAL') {
    return actor.role === 'DEPARTMENT_STAFF' && record.departmentIds.some((id) => actor.departmentIds.includes(id));
  }
  return visibility === 'DEPARTMENT_INTERNAL'
    && actor.role === 'DEPARTMENT_STAFF'
    && !!authorDepartmentId
    && actor.departmentIds.includes(authorDepartmentId)
    && record.departmentIds.includes(authorDepartmentId);
}

export interface SiblingTaskInput {
  taskNumber: string;
  departmentId: string;
  departmentName: string;
  isSensitive: boolean;
  status: string;
  dueAt: Date | null;
  assigneeName?: string | null;
  completionSummary?: string | null;
  notes?: Array<{ visibility: NoteVisibility; content: string; authorName?: string; departmentName?: string }>;
}

export function siblingTaskView(actor: PolicyActor, task: SiblingTaskInput) {
  if (actor.role !== 'DEPARTMENT_STAFF' || actor.departmentIds.includes(task.departmentId)) return null;
  const minimal = {
    departmentName: task.departmentName,
    taskNumber: task.taskNumber,
    status: task.status,
    dueAt: task.dueAt,
  };
  if (task.isSensitive) return minimal;
  return {
    ...minimal,
    assigneeName: task.assigneeName ?? null,
    completionSummary: task.completionSummary ?? null,
    notes: (task.notes ?? []).filter((note) => note.visibility === 'CASE_TEAM_INTERNAL'),
  };
}
