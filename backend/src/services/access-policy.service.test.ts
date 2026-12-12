import { describe, expect, it } from 'vitest';
import { canActOnCase, canReadCase, canReadTask, canWriteTask, noteVisibleTo, siblingTaskView, type CaseAccessContext, type PolicyActor, type TaskAccessContext } from './access-policy.service';

const student: PolicyActor = { id: 'student-1', role: 'STUDENT', departmentIds: [] };
const coordinator: PolicyActor = { id: 'coord-1', role: 'COORDINATOR', departmentIds: [] };
const otherCoordinator: PolicyActor = { id: 'coord-2', role: 'COORDINATOR', departmentIds: [] };
const staff: PolicyActor = { id: 'staff-1', role: 'DEPARTMENT_STAFF', departmentIds: ['dept-a'] };
const unrelatedStaff: PolicyActor = { id: 'staff-2', role: 'DEPARTMENT_STAFF', departmentIds: ['dept-b'] };
const admin: PolicyActor = { id: 'admin-1', role: 'SUPER_ADMIN', departmentIds: [] };
const ownedCase: CaseAccessContext = {
  studentUserId: student.id,
  coordinatorId: coordinator.id,
  coordinatorIdsInScope: [otherCoordinator.id],
  departmentIds: ['dept-a'],
};

describe('case and task access policy', () => {
  it.each([
    ['student reads own case', student, ownedCase, true],
    ['student cannot read another student case', { ...student, id: 'student-else' }, ownedCase, false],
    ['owner coordinator reads case', coordinator, ownedCase, true],
    ['coordinator in scope reads case', otherCoordinator, ownedCase, true],
    ['unassigned case is readable by coordinator', coordinator, { ...ownedCase, coordinatorId: null }, true],
    ['staff reads a case with own department task', staff, ownedCase, true],
    ['uninvolved staff cannot read case', unrelatedStaff, ownedCase, false],
    ['super admin reads case', admin, ownedCase, true],
  ])('%s', (_name, actor, record, expected) => expect(canReadCase(actor, record)).toBe(expected));

  it.each([
    ['owner coordinator acts', coordinator, ownedCase, true],
    ['another coordinator cannot act', otherCoordinator, ownedCase, false],
    ['unassigned case cannot be acted on until claimed', coordinator, { ...ownedCase, coordinatorId: null }, false],
    ['super admin acts', admin, ownedCase, true],
  ])('%s', (_name, actor, record, expected) => expect(canActOnCase(actor, record)).toBe(expected));

  const task: TaskAccessContext = { departmentId: 'dept-a', assigneeId: 'staff-1', case: ownedCase };
  it.each([
    ['department task visible to member', staff, true],
    ['department task hidden from uninvolved staff', unrelatedStaff, false],
    ['student reads task on own case', student, true],
    ['owner coordinator reads task', coordinator, true],
    ['super admin reads task', admin, true],
  ])('can read task: %s', (_name, actor, expected) => expect(canReadTask(actor, task)).toBe(expected));

  it.each([
    ['staff can write own department task', staff, true],
    ['staff cannot write sibling department task', unrelatedStaff, false],
    ['owner coordinator can write task', coordinator, true],
    ['other coordinator cannot write task', otherCoordinator, false],
    ['super admin can write task', admin, true],
  ])('can write task: %s', (_name, actor, expected) => expect(canWriteTask(actor, task)).toBe(expected));
});

describe('note visibility matrix', () => {
  const rows: Array<[string, PolicyActor, string, string | undefined, boolean]> = [
    ['student-visible for case student', student, 'STUDENT_VISIBLE', undefined, true],
    ['team note hidden from student', student, 'CASE_TEAM_INTERNAL', undefined, false],
    ['department note hidden from student', student, 'DEPARTMENT_INTERNAL', 'dept-a', false],
    ['restricted hidden from student', student, 'RESTRICTED', undefined, false],
    ['student-visible for owner coordinator', coordinator, 'STUDENT_VISIBLE', undefined, true],
    ['team note for owner coordinator', coordinator, 'CASE_TEAM_INTERNAL', undefined, true],
    ['department note for owner coordinator', coordinator, 'DEPARTMENT_INTERNAL', 'dept-a', true],
    ['restricted hidden from coordinator', coordinator, 'RESTRICTED', undefined, false],
    ['student-visible for case staff', staff, 'STUDENT_VISIBLE', undefined, true],
    ['team note for case staff', staff, 'CASE_TEAM_INTERNAL', undefined, true],
    ['own department note for case staff', staff, 'DEPARTMENT_INTERNAL', 'dept-a', true],
    ['other department note hidden from staff', staff, 'DEPARTMENT_INTERNAL', 'dept-c', false],
    ['restricted hidden from staff', staff, 'RESTRICTED', undefined, false],
    ['super admin does not receive student-visible note', admin, 'STUDENT_VISIBLE', undefined, false],
    ['super admin does not receive team note', admin, 'CASE_TEAM_INTERNAL', undefined, false],
    ['super admin does not receive department note', admin, 'DEPARTMENT_INTERNAL', 'dept-a', false],
    ['restricted hidden from super admin', admin, 'RESTRICTED', undefined, false],
  ];
  it.each(rows)('%s', (_name, actor, visibility, authorDept, expected) => {
    expect(noteVisibleTo(actor, visibility as never, ownedCase, authorDept)).toBe(expected);
  });
});

describe('sibling task projection', () => {
  const sibling = {
    taskNumber: 'TASK-101', departmentId: 'dept-c', departmentName: 'Counselling', isSensitive: true,
    status: 'IN_PROGRESS', dueAt: null, assigneeName: 'Hidden Name', completionSummary: 'Hidden detail',
    notes: [{ visibility: 'CASE_TEAM_INTERNAL' as const, content: 'Sensitive note' }],
  };
  it('returns only the allowed four fields for a sensitive sibling department', () => {
    expect(siblingTaskView(staff, sibling)).toEqual({ departmentName: 'Counselling', taskNumber: 'TASK-101', status: 'IN_PROGRESS', dueAt: null });
  });
  it('includes safe summary and case-team notes for a non-sensitive sibling', () => {
    expect(siblingTaskView(staff, { ...sibling, isSensitive: false })).toMatchObject({
      assigneeName: 'Hidden Name', completionSummary: 'Hidden detail', notes: [{ content: 'Sensitive note' }],
    });
  });
  it('does not project own-department task as a sibling', () => expect(siblingTaskView(staff, { ...sibling, departmentId: 'dept-a' })).toBeNull());
});
