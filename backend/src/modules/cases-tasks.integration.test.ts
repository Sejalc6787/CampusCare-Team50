import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { Prisma } from '@prisma/client';
import { app } from '../app';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { seedBase } from '../../prisma/seed';
import { runOverdueReminders } from '../jobs/overdue-reminders.job';

const tokenFor = (id: string) =>
  jwt.sign({}, env.JWT_ACCESS_SECRET, {
    algorithm: 'HS256',
    subject: id,
    issuer: 'campuscare-api',
    audience: 'campuscare-client',
    expiresIn: '10m',
  });
const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
const unique = randomUUID().replaceAll('-', '').slice(0, 14);
const email = (name: string) => `${name}-${unique}@integration.test`;
const testUserIds: string[] = [];
const caseIds: string[] = [];
let firstStudent: { id: string; token: string };
let otherStudent: { id: string; token: string };
let owner: { id: string; token: string };
let otherCoordinator: { id: string; token: string };
let academicCoordinator: { id: string; token: string };
let careerCoordinator: { id: string; token: string };
let admin: { id: string; token: string };
let staff: Record<string, { id: string; token: string }>;
let categories: string[];
let departments: Record<string, string>;
let prefix: string;

async function makeUser(name: string, role: 'STUDENT' | 'COORDINATOR' | 'DEPARTMENT_STAFF') {
  const id = randomUUID();
  await prisma.user.create({
    data: {
      id,
      email: email(name),
      passwordHash: bcrypt.hashSync('TestPassword1', 4),
      firstName: name,
      lastName: 'Integration',
      role,
    },
  });
  testUserIds.push(id);
  return { id, token: tokenFor(id) };
}

async function makeStudent(name: string) {
  const user = await makeUser(name, 'STUDENT');
  await prisma.student.create({
    data: { userId: user.id, studentNumber: `IT-${unique}-${testUserIds.length}` },
  });
  return user;
}

async function postCase(
  student = firstStudent,
  summary = `${prefix} case ${randomUUID().slice(0, 6)}`,
) {
  const response = await request(app)
    .post('/api/v1/cases')
    .set(bearer(student.token))
    .send({
      summary,
      description: 'Integration test case description',
      categoryIds: [categories[0]],
      consent: true,
    });
  expect(response.status).toBe(201);
  const id = response.body.data.id as string;
  caseIds.push(id);
  return { id, data: response.body.data };
}

async function claim(caseId: string, user = owner) {
  return request(app)
    .patch(`/api/v1/cases/${caseId}/assign-coordinator`)
    .set(bearer(user.token))
    .send({});
}

async function createTasks(caseId: string) {
  return request(app)
    .post(`/api/v1/cases/${caseId}/tasks`)
    .set(bearer(owner.token))
    .send({
      tasks: [
        {
          departmentId: departments.ACAD,
          title: 'Academic plan',
          dueAt: new Date(Date.now() + 86400000).toISOString(),
        },
        {
          departmentId: departments.FIN,
          title: 'Financial options',
          dueAt: new Date(Date.now() + 86400000).toISOString(),
        },
        {
          departmentId: departments.COUNS,
          title: 'Wellbeing check-in',
          dueAt: new Date(Date.now() + 86400000).toISOString(),
        },
      ],
    });
}

describe('Cases and tasks API integration', () => {
  let dbReady = false;

  beforeAll(async () => {
    try {
      await prisma.$queryRaw`SELECT 1`;
    } catch {
      return;
    }
    dbReady = true;
    await seedBase();
    prefix = `IT-${unique}`;
    firstStudent = await makeStudent('PrimaryStudent');
    otherStudent = await makeStudent('OtherStudent');
    owner = await makeUser('OwnerCoordinator', 'COORDINATOR');
    otherCoordinator = await makeUser('OtherCoordinator', 'COORDINATOR');
    academicCoordinator = await makeUser('AcademicCoordinator', 'COORDINATOR');
    careerCoordinator = await makeUser('CareerCoordinator', 'COORDINATOR');
    const departmentStaff = {
      ACAD: await makeUser('AcademicStaff', 'DEPARTMENT_STAFF'),
      ACAD2: await makeUser('AcademicStaffTwo', 'DEPARTMENT_STAFF'),
      FIN: await makeUser('FinanceStaff', 'DEPARTMENT_STAFF'),
      COUNS: await makeUser('CounsellingStaff', 'DEPARTMENT_STAFF'),
      CAREER: await makeUser('UninvolvedStaff', 'DEPARTMENT_STAFF'),
    };
    staff = departmentStaff;
    const seededAdmin = await prisma.user.findUniqueOrThrow({
      where: { email: 'admin@campuscare.test' },
      select: { id: true },
    });
    admin = { id: seededAdmin.id, token: tokenFor(seededAdmin.id) };
    const seededDepartments = await prisma.department.findMany({
      where: { code: { in: ['ACAD', 'FIN', 'COUNS', 'CAREER'] } },
      select: { id: true, code: true },
    });
    departments = Object.fromEntries(
      seededDepartments.map((department) => [department.code, department.id]),
    );
    const categoryRows = await prisma.supportCategory.findMany({
      where: { isActive: true },
      select: { id: true },
    });
    categories = categoryRows.map((category) => category.id);
    const scopeRows: Prisma.CoordinatorScopeCreateManyInput[] = [
      { userId: owner.id, scopeType: 'UNIVERSITY' },
      { userId: otherCoordinator.id, scopeType: 'UNIVERSITY' },
      { userId: academicCoordinator.id, scopeType: 'DEPARTMENT', departmentId: departments.ACAD },
      { userId: careerCoordinator.id, scopeType: 'DEPARTMENT', departmentId: departments.CAREER },
    ];
    await prisma.coordinatorScope.createMany({ data: scopeRows });
    await prisma.departmentMember.createMany({
      data: [
        { userId: departmentStaff.ACAD.id, departmentId: departments.ACAD },
        { userId: departmentStaff.ACAD2.id, departmentId: departments.ACAD },
        { userId: departmentStaff.FIN.id, departmentId: departments.FIN },
        { userId: departmentStaff.COUNS.id, departmentId: departments.COUNS },
        { userId: departmentStaff.CAREER.id, departmentId: departments.CAREER },
      ],
    });
  });

  beforeEach((ctx) => {
    if (!dbReady) {
      ctx.skip();
    }
  });

  it.each([
    ['POST /cases', () => request(app).post('/api/v1/cases').set(bearer(owner.token)).send({})],
    ['GET /cases/mine', () => request(app).get('/api/v1/cases/mine').set(bearer(owner.token))],
    ['GET /cases', () => request(app).get('/api/v1/cases').set(bearer(firstStudent.token))],
    [
      'PATCH assign coordinator',
      () =>
        request(app)
          .patch(`/api/v1/cases/${randomUUID()}/assign-coordinator`)
          .set(bearer(firstStudent.token))
          .send({}),
    ],
    [
      'POST reject',
      () =>
        request(app)
          .post(`/api/v1/cases/${randomUUID()}/reject`)
          .set(bearer(firstStudent.token))
          .send({ reason: 'No' }),
    ],
    [
      'POST request info',
      () =>
        request(app)
          .post(`/api/v1/cases/${randomUUID()}/request-info`)
          .set(bearer(firstStudent.token))
          .send({ message: 'No' }),
    ],
    [
      'POST updates',
      () =>
        request(app)
          .post(`/api/v1/cases/${randomUUID()}/updates`)
          .set(bearer(firstStudent.token))
          .send({ body: 'No' }),
    ],
    [
      'POST student respond',
      () =>
        request(app)
          .post(`/api/v1/cases/${randomUUID()}/respond`)
          .set(bearer(owner.token))
          .send({ body: 'No' }),
    ],
    [
      'POST add department',
      () =>
        request(app)
          .post(`/api/v1/cases/${randomUUID()}/departments`)
          .set(bearer(firstStudent.token))
          .send({ departmentId: randomUUID() }),
    ],
    [
      'DELETE department',
      () =>
        request(app)
          .delete(`/api/v1/cases/${randomUUID()}/departments/${randomUUID()}`)
          .set(bearer(firstStudent.token)),
    ],
    [
      'POST create tasks',
      () =>
        request(app)
          .post(`/api/v1/cases/${randomUUID()}/tasks`)
          .set(bearer(firstStudent.token))
          .send({ tasks: [] }),
    ],
    [
      'POST escalate',
      () =>
        request(app)
          .post(`/api/v1/cases/${randomUUID()}/escalate`)
          .set(bearer(firstStudent.token))
          .send({ reason: 'No' }),
    ],
    [
      'POST close',
      () =>
        request(app)
          .post(`/api/v1/cases/${randomUUID()}/close`)
          .set(bearer(firstStudent.token))
          .send({ closingSummary: 'No summary' }),
    ],
    [
      'POST follow-up',
      () =>
        request(app)
          .post(`/api/v1/cases/${randomUUID()}/follow-ups`)
          .set(bearer(owner.token))
          .send({ message: 'No' }),
    ],
    [
      'POST reopen case',
      () =>
        request(app)
          .post(`/api/v1/cases/${randomUUID()}/reopen`)
          .set(bearer(firstStudent.token))
          .send({ reason: 'No' }),
    ],
    ['GET task queue', () => request(app).get('/api/v1/tasks/mine').set(bearer(owner.token))],
    [
      'GET task detail',
      () => request(app).get(`/api/v1/tasks/${randomUUID()}`).set(bearer(firstStudent.token)),
    ],
    [
      'POST task claim',
      () =>
        request(app).post(`/api/v1/tasks/${randomUUID()}/claim`).set(bearer(owner.token)).send({}),
    ],
    [
      'PATCH task status',
      () =>
        request(app)
          .patch(`/api/v1/tasks/${randomUUID()}/status`)
          .set(bearer(owner.token))
          .send({ status: 'IN_PROGRESS' }),
    ],
    [
      'POST task complete',
      () =>
        request(app)
          .post(`/api/v1/tasks/${randomUUID()}/complete`)
          .set(bearer(owner.token))
          .send({ completionSummary: 'No' }),
    ],
    [
      'POST task notes',
      () =>
        request(app)
          .post(`/api/v1/tasks/${randomUUID()}/notes`)
          .set(bearer(firstStudent.token))
          .send({ content: 'No' }),
    ],
    [
      'PATCH task edit',
      () =>
        request(app)
          .patch(`/api/v1/tasks/${randomUUID()}`)
          .set(bearer(firstStudent.token))
          .send({ title: 'No' }),
    ],
    [
      'POST task cancel',
      () =>
        request(app)
          .post(`/api/v1/tasks/${randomUUID()}/cancel`)
          .set(bearer(firstStudent.token))
          .send({ reason: 'No' }),
    ],
    [
      'POST task waive',
      () =>
        request(app)
          .post(`/api/v1/tasks/${randomUUID()}/waive`)
          .set(bearer(firstStudent.token))
          .send({ reason: 'No' }),
    ],
    [
      'POST task respond',
      () =>
        request(app)
          .post(`/api/v1/tasks/${randomUUID()}/respond`)
          .set(bearer(firstStudent.token))
          .send({ message: 'No' }),
    ],
    [
      'POST task reopen',
      () =>
        request(app)
          .post(`/api/v1/tasks/${randomUUID()}/reopen`)
          .set(bearer(firstStudent.token))
          .send({ reason: 'No' }),
    ],
  ])('denies the wrong role on %s', async (_label, call) => {
    expect((await call()).status).toBe(403);
  });

  it('validates case consent and categories, and limits students to their own cases', async () => {
    const invalidConsent = await request(app)
      .post('/api/v1/cases')
      .set(bearer(firstStudent.token))
      .send({ summary: 'Valid enough summary', categoryIds: [categories[0]], consent: false });
    expect(invalidConsent.status).toBe(400);
    const invalidCategory = await request(app)
      .post('/api/v1/cases')
      .set(bearer(firstStudent.token))
      .send({ summary: 'Valid enough summary', categoryIds: [randomUUID()], consent: true });
    expect(invalidCategory.status).toBe(400);
    const ownCase = await postCase();
    const anotherCase = await postCase(otherStudent, `${prefix} other student case`);
    const hidden = await request(app)
      .get(`/api/v1/cases/${ownCase.id}`)
      .set(bearer(otherStudent.token));
    expect(hidden.status).toBe(404);
    const mine = await request(app).get('/api/v1/cases/mine').set(bearer(firstStudent.token));
    expect(mine.status).toBe(200);
    expect(mine.body.data.items.map((item: { id: string }) => item.id)).toContain(ownCase.id);
    expect(mine.body.data.items.map((item: { id: string }) => item.id)).not.toContain(
      anotherCase.id,
    );
    expect((await request(app).get('/api/v1/cases')).status).toBe(401);
  });

  it('links a new case only to the submitting student’s own closed case', async () => {
    const profile = await prisma.student.findUniqueOrThrow({ where: { userId: firstStudent.id } });
    const previous = await prisma.case.create({
      data: {
        studentId: profile.id,
        summary: `${prefix} previous closed case`,
        status: 'CLOSED',
        consent: true,
      },
    });
    caseIds.push(previous.id);
    const linked = await request(app)
      .post('/api/v1/cases')
      .set(bearer(firstStudent.token))
      .send({
        summary: `${prefix} linked follow-up case`,
        categoryIds: [categories[0]],
        consent: true,
        previousCaseId: previous.id,
      });
    expect(linked.status).toBe(201);
    caseIds.push(linked.body.data.id);
    const invalidPrevious = await request(app)
      .post('/api/v1/cases')
      .set(bearer(otherStudent.token))
      .send({
        summary: `${prefix} invalid linked case`,
        categoryIds: [categories[0]],
        consent: true,
        previousCaseId: previous.id,
      });
    expect(invalidPrevious.status).toBe(400);
  });

  it('atomically permits one coordinator claim and enforces owner-only decisions', async () => {
    const created = await postCase();
    const results = await Promise.all([
      claim(created.id, owner),
      claim(created.id, otherCoordinator),
    ]);
    expect(results.map((result) => result.status).sort()).toEqual([200, 409]);
    const winner = results[0].status === 200 ? owner : otherCoordinator;
    const nonOwner = winner.id === owner.id ? otherCoordinator : owner;
    expect(
      (await request(app).get(`/api/v1/cases/${created.id}`).set(bearer(nonOwner.token))).status,
    ).toBe(200);
    for (const [path, body] of [
      ['reject', { reason: 'not eligible' }],
      ['request-info', { message: 'Please clarify' }],
      ['updates', { body: 'We are reviewing' }],
      ['departments', { departmentId: departments.ACAD }],
    ] as const) {
      const result = await request(app)
        .post(`/api/v1/cases/${created.id}/${path}`)
        .set(bearer(nonOwner.token))
        .send(body);
      expect(result.status).toBe(403);
    }
    const rejectMissingReason = await request(app)
      .post(`/api/v1/cases/${created.id}/reject`)
      .set(bearer(winner.token))
      .send({});
    expect(rejectMissingReason.status).toBe(400);
    const studentCoordinatorAction = await request(app)
      .post(`/api/v1/cases/${created.id}/request-info`)
      .set(bearer(firstStudent.token))
      .send({ message: 'Info' });
    expect(studentCoordinatorAction.status).toBe(403);
  });

  it('limits department coordinators to matching teams for list, detail and claims', async () => {
    const created = await postCase();
    await prisma.caseDepartment.create({
      data: { caseId: created.id, departmentId: departments.ACAD },
    });
    const matchingDetail = await request(app)
      .get(`/api/v1/cases/${created.id}`)
      .set(bearer(academicCoordinator.token));
    expect(matchingDetail.status).toBe(200);
    const outsideDetail = await request(app)
      .get(`/api/v1/cases/${created.id}`)
      .set(bearer(careerCoordinator.token));
    expect(outsideDetail.status).toBe(404);
    const outsideClaim = await claim(created.id, careerCoordinator);
    expect(outsideClaim.status).toBe(404);
    const matchingClaim = await claim(created.id, academicCoordinator);
    expect(matchingClaim.status).toBe(200);
    const matchingList = await request(app)
      .get(`/api/v1/cases?view=mine&q=${encodeURIComponent(prefix)}`)
      .set(bearer(academicCoordinator.token));
    expect(
      matchingList.body.data.items.some(
        (item: { caseNumber: string }) => item.caseNumber === created.data.caseNumber,
      ),
    ).toBe(true);
  });

  it('filters coordinator views and removes summary text from the super-admin DTO', async () => {
    const unassigned = await postCase(firstStudent, `${prefix} view unassigned`);
    const mine = await postCase(firstStudent, `${prefix} view mine`);
    expect((await claim(mine.id)).status).toBe(200);
    const closed = await prisma.case.create({
      data: {
        studentId: (await prisma.student.findUniqueOrThrow({ where: { userId: firstStudent.id } }))
          .id,
        summary: `${prefix} view closed`,
        status: 'CLOSED',
        consent: true,
        closingSummary: 'Already closed test case',
      },
    });
    caseIds.push(closed.id);
    const getView = (view: string) =>
      request(app)
        .get(`/api/v1/cases?view=${view}&q=${encodeURIComponent(prefix)}`)
        .set(bearer(owner.token));
    expect(
      (await getView('unassigned')).body.data.items.map(
        (item: { caseNumber: string }) => item.caseNumber,
      ),
    ).toContain(unassigned.data.caseNumber);
    expect(
      (await getView('mine')).body.data.items.map(
        (item: { caseNumber: string }) => item.caseNumber,
      ),
    ).toContain(mine.data.caseNumber);
    expect(
      (await getView('closed')).body.data.items.map(
        (item: { caseNumber: string }) => item.caseNumber,
      ),
    ).toContain(closed.caseNumber);
    const all = await getView('all');
    expect(all.body.data.items.length).toBeGreaterThanOrEqual(3);
    const adminCase = await request(app).get(`/api/v1/cases/${mine.id}`).set(bearer(admin.token));
    expect(adminCase.status).toBe(200);
    expect(adminCase.body.data).not.toHaveProperty('summary');
    expect(adminCase.body.data).not.toHaveProperty('description');
    const adminList = await request(app)
      .get(`/api/v1/cases?view=all&q=${encodeURIComponent(prefix)}`)
      .set(bearer(admin.token));
    expect(
      adminList.body.data.items.every((item: Record<string, unknown>) => !('summary' in item)),
    ).toBe(true);
    const reassign = await postCase(firstStudent, `${prefix} admin assignment`);
    expect(
      (
        await request(app)
          .patch(`/api/v1/cases/${reassign.id}/assign-coordinator`)
          .set(bearer(admin.token))
          .send({ coordinatorId: owner.id })
      ).status,
    ).toBe(200);
    expect(
      (
        await request(app)
          .patch(`/api/v1/cases/${reassign.id}/assign-coordinator`)
          .set(bearer(admin.token))
          .send({ coordinatorId: otherCoordinator.id })
      ).status,
    ).toBe(200);
    expect(
      await prisma.auditLog.count({
        where: { caseId: reassign.id, eventType: 'COORDINATOR_ASSIGNED' },
      }),
    ).toBe(2);
  });

  it('covers coordinator rejection, team management, and one-time escalation', async () => {
    const rejected = await postCase(firstStudent, `${prefix} rejection`);
    await claim(rejected.id);
    const missingReason = await request(app)
      .post(`/api/v1/cases/${rejected.id}/reject`)
      .set(bearer(owner.token))
      .send({});
    expect(missingReason.status).toBe(400);
    const rejectedResponse = await request(app)
      .post(`/api/v1/cases/${rejected.id}/reject`)
      .set(bearer(owner.token))
      .send({ reason: 'The request is outside the support scope.' });
    expect(rejectedResponse.status).toBe(200);
    expect(
      (
        await prisma.case.findUniqueOrThrow({
          where: { id: rejected.id },
          select: { status: true },
        })
      ).status,
    ).toBe('REJECTED');
    expect(
      (
        await request(app)
          .post(`/api/v1/cases/${rejected.id}/updates`)
          .set(bearer(owner.token))
          .send({ body: 'Closed with a decision.' })
      ).status,
    ).toBe(409);

    const teamCase = await postCase(firstStudent, `${prefix} department management`);
    await claim(teamCase.id);
    expect(
      (
        await request(app)
          .post(`/api/v1/cases/${teamCase.id}/updates`)
          .set(bearer(owner.token))
          .send({ body: 'A student-visible update.' })
      ).status,
    ).toBe(200);
    expect(
      (
        await request(app)
          .post(`/api/v1/cases/${teamCase.id}/departments`)
          .set(bearer(owner.token))
          .send({ departmentId: departments.CAREER })
      ).status,
    ).toBe(200);
    expect(
      (
        await request(app)
          .delete(`/api/v1/cases/${teamCase.id}/departments/${departments.CAREER}`)
          .set(bearer(owner.token))
      ).status,
    ).toBe(200);
    const escalation = await postCase(firstStudent, `${prefix} escalation`);
    await claim(escalation.id);
    const taskResponse = await createTasks(escalation.id);
    const academicTask = taskResponse.body.data.find(
      (task: { department: { id: string } }) => task.department.id === departments.ACAD,
    );
    const financeTask = taskResponse.body.data.find(
      (task: { department: { id: string } }) => task.department.id === departments.FIN,
    );
    await prisma.task.update({
      where: { id: financeTask.id },
      data: { dueAt: new Date(Date.now() - 86400000) },
    });
    const overdueQueue = await request(app)
      .get('/api/v1/tasks/mine?overdue=true')
      .set(bearer(staff.FIN.token));
    expect(
      overdueQueue.body.data.items.some((task: { id: string }) => task.id === financeTask.id),
    ).toBe(true);
    expect(
      (
        await request(app)
          .delete(`/api/v1/cases/${escalation.id}/departments/${departments.ACAD}`)
          .set(bearer(owner.token))
      ).status,
    ).toBe(409);
    await request(app)
      .post(`/api/v1/tasks/${academicTask.id}/claim`)
      .set(bearer(staff.ACAD.token))
      .send({});
    await request(app)
      .patch(`/api/v1/tasks/${academicTask.id}/status`)
      .set(bearer(staff.ACAD.token))
      .send({ status: 'IN_PROGRESS' });
    const firstEscalation = await request(app)
      .post(`/api/v1/cases/${escalation.id}/escalate`)
      .set(bearer(owner.token))
      .send({ reason: 'A department task is at risk.' });
    expect(firstEscalation.status).toBe(200);
    const repeated = await request(app)
      .post(`/api/v1/cases/${escalation.id}/escalate`)
      .set(bearer(owner.token))
      .send({ reason: 'Escalate again.' });
    expect(repeated.status).toBe(409);
    expect(
      await prisma.auditLog.count({
        where: { caseId: escalation.id, eventType: 'CASE_ESCALATED' },
      }),
    ).toBe(1);
    expect(
      await prisma.notification.count({
        where: { caseId: escalation.id, type: 'CASE_ESCALATED', recipientId: admin.id },
      }),
    ).toBe(1);
  });

  it('runs submission through request-info, tasks, department view, closure, follow-up, and reopen', async () => {
    const submitted = await postCase();
    expect(submitted.data.caseNumber).toMatch(/^CASE-\d+$/);
    expect((await claim(submitted.id)).status).toBe(200);
    expect(
      (
        await request(app)
          .post(`/api/v1/cases/${submitted.id}/respond`)
          .set(bearer(firstStudent.token))
          .send({ body: 'Not requested yet' })
      ).status,
    ).toBe(409);
    expect(
      (
        await request(app)
          .post(`/api/v1/cases/${submitted.id}/request-info`)
          .set(bearer(owner.token))
          .send({ message: 'Please share your schedule.' })
      ).status,
    ).toBe(200);
    const responseOutsideWait = await request(app)
      .post(`/api/v1/cases/${submitted.id}/respond`)
      .set(bearer(firstStudent.token))
      .send({ body: 'My schedule is open.' });
    expect(responseOutsideWait.status).toBe(200);
    const tasksResponse = await createTasks(submitted.id);
    expect(tasksResponse.status).toBe(201);
    const tasks = tasksResponse.body.data as Array<{
      id: string;
      taskNumber: string;
      department: { id: string };
    }>;
    expect(tasks).toHaveLength(3);
    expect(tasks.map((task) => task.taskNumber)).toEqual(
      [...tasks.map((task) => task.taskNumber)].sort(
        (a, b) => Number(a.slice(5)) - Number(b.slice(5)),
      ),
    );
    expect(
      (
        await prisma.case.findUniqueOrThrow({
          where: { id: submitted.id },
          select: { status: true },
        })
      ).status,
    ).toBe('ASSIGNED');
    const duplicate = await request(app)
      .post(`/api/v1/cases/${submitted.id}/tasks`)
      .set(bearer(owner.token))
      .send({
        tasks: [
          {
            departmentId: departments.CAREER,
            title: 'First duplicate department task',
            dueAt: new Date(Date.now() + 86400000).toISOString(),
          },
          {
            departmentId: departments.CAREER,
            title: 'Second duplicate department task',
            dueAt: new Date(Date.now() + 86400000).toISOString(),
          },
        ],
      });
    expect(duplicate.status).toBe(409);
    expect(
      await prisma.task.count({
        where: { caseId: submitted.id, departmentId: departments.CAREER },
      }),
    ).toBe(0);
    const invalidSecondItem = await request(app)
      .post(`/api/v1/cases/${submitted.id}/tasks`)
      .set(bearer(owner.token))
      .send({
        tasks: [
          {
            departmentId: departments.CAREER,
            title: 'Should roll back too',
            dueAt: new Date(Date.now() + 86400000).toISOString(),
          },
          {
            departmentId: randomUUID(),
            title: 'Missing department',
            dueAt: new Date(Date.now() + 86400000).toISOString(),
          },
        ],
      });
    expect(invalidSecondItem.status).toBe(400);
    expect(
      await prisma.task.count({
        where: { caseId: submitted.id, departmentId: departments.CAREER },
      }),
    ).toBe(0);
    const pastDue = await request(app)
      .post(`/api/v1/cases/${submitted.id}/tasks`)
      .set(bearer(owner.token))
      .send({
        tasks: [
          {
            departmentId: departments.CAREER,
            title: 'Past due task',
            dueAt: new Date(Date.now() - 1000).toISOString(),
          },
        ],
      });
    expect(pastDue.status).toBe(400);

    const finance = tasks.find((task) => task.department.id === departments.FIN)!;
    const counselling = tasks.find((task) => task.department.id === departments.COUNS)!;
    const academic = tasks.find((task) => task.department.id === departments.ACAD)!;
    const noSummary = await request(app)
      .post(`/api/v1/tasks/${academic.id}/complete`)
      .set(bearer(staff.ACAD.token))
      .send({ completionSummary: 'short' });
    expect(noSummary.status).toBe(400);
    const staffClaim = await Promise.all([
      request(app)
        .post(`/api/v1/tasks/${academic.id}/claim`)
        .set(bearer(staff.ACAD.token))
        .send({}),
      request(app)
        .post(`/api/v1/tasks/${academic.id}/claim`)
        .set(bearer(staff.ACAD2.token))
        .send({}),
    ]);
    expect(staffClaim.map((result) => result.status).sort()).toEqual([200, 409]);
    const academicAssignee = staffClaim[0].status === 200 ? staff.ACAD : staff.ACAD2;
    expect(
      (
        await request(app).get('/api/v1/tasks/mine?assigned=me').set(bearer(academicAssignee.token))
      ).body.data.items.some((task: { id: string }) => task.id === academic.id),
    ).toBe(true);
    expect(
      (
        await request(app)
          .post(`/api/v1/tasks/${finance.id}/claim`)
          .set(bearer(staff.FIN.token))
          .send({})
      ).status,
    ).toBe(200);
    expect(
      (
        await request(app)
          .post(`/api/v1/tasks/${counselling.id}/claim`)
          .set(bearer(staff.COUNS.token))
          .send({})
      ).status,
    ).toBe(200);

    await request(app)
      .post(`/api/v1/tasks/${finance.id}/notes`)
      .set(bearer(owner.token))
      .send({ content: 'Team shared progress', visibility: 'CASE_TEAM_INTERNAL' });
    await request(app)
      .post(`/api/v1/tasks/${finance.id}/notes`)
      .set(bearer(owner.token))
      .send({ content: 'Finance internal note', visibility: 'DEPARTMENT_INTERNAL' });
    const restricted = await request(app)
      .post(`/api/v1/tasks/${finance.id}/notes`)
      .set(bearer(owner.token))
      .send({ content: 'Never return this', visibility: 'RESTRICTED' });
    expect(restricted.status).toBe(400);
    const studentVisibleByStaff = await request(app)
      .post(`/api/v1/tasks/${academic.id}/notes`)
      .set(bearer(academicAssignee.token))
      .send({ content: 'Staff cannot use student visibility', visibility: 'STUDENT_VISIBLE' });
    expect(studentVisibleByStaff.status).toBe(403);
    await prisma.taskNote.create({
      data: {
        caseId: submitted.id,
        taskId: finance.id,
        authorId: owner.id,
        content: 'Restricted fixture note',
        visibility: 'RESTRICTED',
      },
    });
    await request(app)
      .patch(`/api/v1/tasks/${academic.id}/status`)
      .set(bearer(academicAssignee.token))
      .send({ status: 'IN_PROGRESS' });
    const spoofedDepartment = await request(app)
      .patch(`/api/v1/tasks/${academic.id}/status`)
      .set(bearer(academicAssignee.token))
      .send({ status: 'IN_PROGRESS', departmentId: departments.FIN });
    expect(spoofedDepartment.status).toBe(400);
    await request(app)
      .post(`/api/v1/tasks/${academic.id}/notes`)
      .set(bearer(academicAssignee.token))
      .send({ content: 'Academic private note', visibility: 'DEPARTMENT_INTERNAL' });
    expect(
      (
        await request(app)
          .patch(`/api/v1/tasks/${academic.id}/status`)
          .set(bearer(academicAssignee.token))
          .send({ status: 'WAITING_FOR_INFORMATION' })
      ).status,
    ).toBe(400);
    expect(
      (
        await request(app)
          .patch(`/api/v1/tasks/${academic.id}/status`)
          .set(bearer(academicAssignee.token))
          .send({ status: 'WAITING_FOR_INFORMATION', note: 'Please clarify the available hours.' })
      ).status,
    ).toBe(200);
    expect(
      (
        await request(app)
          .post(`/api/v1/tasks/${academic.id}/respond`)
          .set(bearer(owner.token))
          .send({ message: 'Offer two appointment options.' })
      ).status,
    ).toBe(200);
    const block = await request(app)
      .get(`/api/v1/cases/${submitted.id}`)
      .set(bearer(academicAssignee.token));
    expect(block.status).toBe(200);
    expect(block.body.data.caseContext).toMatchObject({
      caseNumber: submitted.data.caseNumber,
      summary: submitted.data.summary,
    });
    expect(block.body.data.ownTask.id).toBe(academic.id);
    expect(block.body.data).not.toHaveProperty('student');
    const siblingFinance = block.body.data.siblingTasks.find(
      (task: { departmentName: string }) => task.departmentName === 'Financial Assistance',
    );
    expect(siblingFinance.notes.map((note: { content: string }) => note.content)).toContain(
      'Team shared progress',
    );
    expect(siblingFinance.notes.map((note: { content: string }) => note.content)).not.toContain(
      'Finance internal note',
    );
    expect(siblingFinance.notes.map((note: { content: string }) => note.content)).not.toContain(
      'Restricted fixture note',
    );
    const ownTaskDetail = await request(app)
      .get(`/api/v1/tasks/${academic.id}`)
      .set(bearer(academicAssignee.token));
    expect(ownTaskDetail.status).toBe(200);
    expect(
      ownTaskDetail.body.data.notes.map((note: { content: string }) => note.content),
    ).toContain('Academic private note');
    const coordinatorBlock = await request(app)
      .get(`/api/v1/cases/${submitted.id}`)
      .set(bearer(owner.token));
    const coordinatorFinance = coordinatorBlock.body.data.tasks.find(
      (task: { departmentName: string }) => task.departmentName === 'Financial Assistance',
    );
    expect(coordinatorFinance.notes.map((note: { content: string }) => note.content)).toContain(
      'Finance internal note',
    );
    expect(coordinatorFinance.notes.map((note: { content: string }) => note.content)).not.toContain(
      'Restricted fixture note',
    );
    const sensitiveSibling = block.body.data.siblingTasks.find(
      (task: { departmentName: string }) => task.departmentName === 'Counselling and Wellbeing',
    );
    expect(Object.keys(sensitiveSibling).sort()).toEqual([
      'departmentName',
      'dueAt',
      'status',
      'taskNumber',
    ]);
    const outsideCase = await request(app)
      .get(`/api/v1/cases/${submitted.id}`)
      .set(bearer(staff.CAREER.token));
    expect(outsideCase.status).toBe(404);
    const outsideTask = await request(app)
      .get(`/api/v1/tasks/${finance.id}`)
      .set(bearer(staff.ACAD.token));
    expect(outsideTask.status).toBe(404);
    const outsideWrite = await request(app)
      .post(`/api/v1/tasks/${finance.id}/notes`)
      .set(bearer(academicAssignee.token))
      .send({ content: 'Cross-department write', visibility: 'CASE_TEAM_INTERNAL' });
    expect(outsideWrite.status).toBe(404);

    await request(app)
      .post(`/api/v1/tasks/${academic.id}/complete`)
      .set(bearer(academicAssignee.token))
      .send({ completionSummary: 'Academic tasks finished.' });
    await request(app)
      .patch(`/api/v1/tasks/${finance.id}/status`)
      .set(bearer(staff.FIN.token))
      .send({ status: 'IN_PROGRESS' });
    await request(app)
      .post(`/api/v1/tasks/${finance.id}/complete`)
      .set(bearer(staff.FIN.token))
      .send({ completionSummary: 'Financial review finished.' });
    const premature = await request(app)
      .post(`/api/v1/cases/${submitted.id}/close`)
      .set(bearer(owner.token))
      .send({ closingSummary: 'Close too early' });
    expect(premature.status).toBe(409);
    expect(
      (
        await prisma.case.findUniqueOrThrow({
          where: { id: submitted.id },
          select: { status: true },
        })
      ).status,
    ).toBe('ASSIGNED');
    await request(app)
      .post(`/api/v1/tasks/${counselling.id}/cancel`)
      .set(bearer(owner.token))
      .send({ reason: 'Student no longer needs counselling' });
    expect(
      (
        await prisma.task.findUniqueOrThrow({
          where: { id: counselling.id },
          select: { statusReason: true },
        })
      ).statusReason,
    ).toBe('Student no longer needs counselling');
    const ready = await prisma.case.findUniqueOrThrow({
      where: { id: submitted.id },
      select: { status: true },
    });
    expect(ready.status).toBe('READY_TO_CLOSE');
    expect(
      (
        await request(app)
          .patch(`/api/v1/tasks/${finance.id}`)
          .set(bearer(owner.token))
          .send({ instructions: 'Updated safe instructions' })
      ).status,
    ).toBe(200);
    const addedAfterReady = await request(app)
      .post(`/api/v1/cases/${submitted.id}/tasks`)
      .set(bearer(owner.token))
      .send({
        tasks: [
          {
            departmentId: departments.CAREER,
            title: 'Career planning follow-up',
            dueAt: new Date(Date.now() + 86400000).toISOString(),
          },
        ],
      });
    expect(addedAfterReady.status).toBe(201);
    const waived = addedAfterReady.body.data[0] as { id: string };
    expect(
      (
        await prisma.case.findUniqueOrThrow({
          where: { id: submitted.id },
          select: { status: true },
        })
      ).status,
    ).toBe('ASSIGNED');
    expect(
      (
        await request(app)
          .post(`/api/v1/tasks/${waived.id}/waive`)
          .set(bearer(owner.token))
          .send({ reason: 'No longer required' })
      ).status,
    ).toBe(200);
    expect(
      (
        await prisma.case.findUniqueOrThrow({
          where: { id: submitted.id },
          select: { status: true },
        })
      ).status,
    ).toBe('READY_TO_CLOSE');
    const studentDto = await request(app)
      .get(`/api/v1/cases/${submitted.id}`)
      .set(bearer(firstStudent.token));
    expect(JSON.stringify(studentDto.body.data)).not.toContain('Academic tasks finished.');
    expect(JSON.stringify(studentDto.body.data)).not.toContain('Academic private note');
    expect(JSON.stringify(studentDto.body.data)).not.toContain('Finance internal note');
    expect(JSON.stringify(studentDto.body.data)).not.toContain('notes');
    expect(
      (
        await request(app)
          .post(`/api/v1/cases/${submitted.id}/close`)
          .set(bearer(owner.token))
          .send({
            closingSummary: 'All requested support has been completed.',
            internalNote: 'Coordinator handoff note.',
          })
      ).status,
    ).toBe(200);
    expect(
      (
        await request(app)
          .post(`/api/v1/tasks/${academic.id}/notes`)
          .set(bearer(academicAssignee.token))
          .send({ content: 'Should be read only', visibility: 'CASE_TEAM_INTERNAL' })
      ).status,
    ).toBe(409);
    const followUp = await request(app)
      .post(`/api/v1/cases/${submitted.id}/follow-ups`)
      .set(bearer(firstStudent.token))
      .send({ message: 'I have a follow-up question.' });
    expect(followUp.status).toBe(201);
    expect(
      (
        await request(app)
          .post(`/api/v1/cases/${submitted.id}/reopen`)
          .set(bearer(owner.token))
          .send({ reason: 'Follow-up needs more work', followUpId: followUp.body.data.id })
      ).status,
    ).toBe(200);
    expect(
      (
        await prisma.case.findUniqueOrThrow({
          where: { id: submitted.id },
          select: { status: true },
        })
      ).status,
    ).toBe('REOPENED');
    expect(
      (
        await request(app)
          .post(`/api/v1/tasks/${academic.id}/reopen`)
          .set(bearer(owner.token))
          .send({ reason: 'Additional work required' })
      ).status,
    ).toBe(200);
    expect(
      await prisma.auditLog.count({ where: { taskId: academic.id, eventType: 'TASK_REOPENED' } }),
    ).toBe(1);
    expect(
      await prisma.notification.count({
        where: { caseId: submitted.id, type: 'CASE_READY_TO_CLOSE' },
      }),
    ).toBe(1);
    expect(
      await prisma.notification.count({
        where: {
          caseId: submitted.id,
          type: 'TASK_ASSIGNED',
          recipientId: { in: [staff.ACAD.id, staff.ACAD2.id, staff.FIN.id, staff.COUNS.id] },
        },
      }),
    ).toBe(4);
    expect(
      await prisma.notification.count({
        where: { caseId: submitted.id, type: 'TASK_NEEDS_INFO', recipientId: owner.id },
      }),
    ).toBe(1);
    expect(
      await prisma.notification.count({
        where: {
          caseId: submitted.id,
          type: 'TASK_INFO_ANSWERED',
          recipientId: academicAssignee.id,
        },
      }),
    ).toBe(1);
    expect(
      await prisma.notification.count({
        where: { caseId: submitted.id, type: 'CASE_CLOSED', recipientId: firstStudent.id },
      }),
    ).toBe(1);
    expect(
      await prisma.notification.count({
        where: { caseId: submitted.id, type: 'CASE_REOPENED', recipientId: firstStudent.id },
      }),
    ).toBe(1);
    expect(
      await prisma.notification.count({
        where: {
          caseId: submitted.id,
          type: {
            in: [
              'CASE_SUBMITTED',
              'COORDINATOR_ASSIGNED',
              'TASK_ASSIGNED',
              'CASE_READY_TO_CLOSE',
              'CASE_CLOSED',
              'CASE_REOPENED',
              'FOLLOW_UP_SUBMITTED',
            ],
          },
        },
      }),
    ).toBeGreaterThan(0);
  });

  it('returns 404 for uninvolved task queues and 403 for an in-scope non-owner coordinator', async () => {
    const created = await postCase();
    await claim(created.id);
    const create = await createTasks(created.id);
    const taskId = create.body.data[0].id as string;
    const wrongOwner = await request(app)
      .post(`/api/v1/tasks/${taskId}/cancel`)
      .set(bearer(otherCoordinator.token))
      .send({ reason: 'Not owner' });
    expect(wrongOwner.status).toBe(403);
    const queue = await request(app).get('/api/v1/tasks/mine').set(bearer(staff.CAREER.token));
    expect(queue.status).toBe(200);
    expect(
      queue.body.data.items.every(
        (item: { case?: { id: string } }) => item.case?.id !== created.id,
      ),
    ).toBe(true);
    expect((await request(app).get('/api/v1/tasks/mine')).status).toBe(401);
  });

  it('keeps notifications private and enforces admin creation and last-admin guards', async () => {
    const mine = await prisma.notification.create({
      data: { recipientId: firstStudent.id, type: 'CASE_UPDATE', title: 'Private test', body: 'Only for this student.' },
    });
    const own = await request(app).get('/api/v1/notifications?unread=true').set(bearer(firstStudent.token));
    expect(own.status).toBe(200);
    expect(own.body.data.items.some((item: { id: string }) => item.id === mine.id)).toBe(true);
    expect(own.body.data.unreadCount).toBeGreaterThan(0);
    const other = await request(app).patch(`/api/v1/notifications/${mine.id}/read`).set(bearer(otherStudent.token));
    expect(other.status).toBe(404);
    const read = await request(app).patch(`/api/v1/notifications/${mine.id}/read`).set(bearer(firstStudent.token));
    expect(read.status).toBe(200);
    const readAll = await request(app).patch('/api/v1/notifications/read-all').set(bearer(firstStudent.token));
    expect(readAll.status).toBe(200);
    expect((await prisma.notification.findUnique({ where: { id: mine.id } }))?.readAt).not.toBeNull();

    const forbiddenCreate = await request(app).post('/api/v1/admin/users').set(bearer(admin.token)).send({ email: email('bad-admin'), firstName: 'Bad', lastName: 'Admin', role: 'SUPER_ADMIN', password: 'Password1234' });
    expect(forbiddenCreate.status).toBe(400);
    const selfPromotion = await request(app).patch(`/api/v1/admin/users/${admin.id}`).set(bearer(admin.token)).send({ role: 'COORDINATOR', reason: 'test demotion' });
    expect(selfPromotion.status).toBe(409);
    const selfDeactivation = await request(app).patch(`/api/v1/admin/users/${admin.id}`).set(bearer(admin.token)).send({ is_active: false });
    expect(selfDeactivation.status).toBe(409);
    const missingReason = await request(app).patch(`/api/v1/admin/users/${otherCoordinator.id}`).set(bearer(admin.token)).send({ role: 'DEPARTMENT_STAFF' });
    expect(missingReason.status).toBe(400);
    const roleChange = await request(app).patch(`/api/v1/admin/users/${otherCoordinator.id}`).set(bearer(admin.token)).send({ role: 'DEPARTMENT_STAFF', reason: 'Integration security test' });
    expect(roleChange.status).toBe(200);
    expect(await prisma.auditLog.count({ where: { actorId: admin.id, eventType: 'ROLE_CHANGED', metadata: { path: ['resourceId'], equals: otherCoordinator.id } } })).toBeGreaterThan(0);
    const deactivateTarget = await makeUser('DeactivatedByAdmin', 'DEPARTMENT_STAFF');
    await prisma.refreshSession.create({ data: { userId: deactivateTarget.id, tokenHash: `test-${unique}-refresh-hash`, expiresAt: new Date(Date.now() + 3600000) } });
    const deactivated = await request(app).patch(`/api/v1/admin/users/${deactivateTarget.id}`).set(bearer(admin.token)).send({ is_active: false });
    expect(deactivated.status).toBe(200);
    expect(await prisma.refreshSession.findFirst({ where: { userId: deactivateTarget.id } })).toMatchObject({ revokedAt: expect.any(Date) });
    const studentDenied = await request(app).get('/api/v1/admin/departments').set(bearer(firstStudent.token));
    expect(studentDenied.status).toBe(403);
    const overview = await request(app).get('/api/v1/admin/analytics/overview').set(bearer(admin.token));
    expect(overview.status).toBe(200);
    expect(overview.body.data).not.toHaveProperty('summaries');
    expect(overview.body.data).not.toHaveProperty('notes');
  });

  it('creates overdue reminders once per task and recipient within 24 hours', async () => {
    const submitted = await postCase();
    await claim(submitted.id);
    const task = await prisma.task.create({ data: { caseId: submitted.id, departmentId: departments.ACAD, assigneeId: staff.ACAD.id, title: 'Overdue idempotency test', dueAt: new Date(Date.now() - 60000) } });
    await prisma.caseDepartment.create({ data: { caseId: submitted.id, departmentId: departments.ACAD } });
    const first = await runOverdueReminders();
    const second = await runOverdueReminders();
    expect(first.created).toBeGreaterThanOrEqual(2);
    expect(second.created).toBe(0);
    expect(await prisma.notification.count({ where: { taskId: task.id, type: 'TASK_OVERDUE' } })).toBe(2);
  });

  it('covers admin audit/overview and scoped coordinator and department dashboard counts', async () => {
    const beforeKpis = await request(app).get('/api/v1/analytics/coordinator-kpis').set(bearer(academicCoordinator.token));
    expect(beforeKpis.status).toBe(200);
    const academicCase = await postCase(firstStudent, `${prefix} dashboard academic`);
    const careerCase = await postCase(firstStudent, `${prefix} dashboard career`);
    const activeCase = await postCase(firstStudent, `${prefix} dashboard active`);
    const waitingCase = await postCase(firstStudent, `${prefix} dashboard waiting`);
    const readyCase = await postCase(firstStudent, `${prefix} dashboard ready`);
    await prisma.caseDepartment.createMany({ data: [
      { caseId: academicCase.id, departmentId: departments.ACAD },
      { caseId: careerCase.id, departmentId: departments.CAREER },
      { caseId: activeCase.id, departmentId: departments.ACAD },
      { caseId: waitingCase.id, departmentId: departments.ACAD },
      { caseId: readyCase.id, departmentId: departments.ACAD },
    ] });
    await prisma.case.update({where:{id:activeCase.id},data:{status:'IN_PROGRESS'}});
    await prisma.case.update({where:{id:waitingCase.id},data:{status:'WAITING_FOR_STUDENT'}});
    await prisma.case.update({where:{id:readyCase.id},data:{status:'READY_TO_CLOSE'}});
    await prisma.task.create({data:{caseId:activeCase.id,departmentId:departments.ACAD,title:'Dashboard overdue task',dueAt:new Date(Date.now()-60000)}});
    const scopedKpis = await request(app).get('/api/v1/analytics/coordinator-kpis').set(bearer(academicCoordinator.token));
    expect(scopedKpis.status).toBe(200);
    expect(scopedKpis.body.data.unassigned).toBe(beforeKpis.body.data.unassigned + 4);
    expect(scopedKpis.body.data.inReview).toBe(beforeKpis.body.data.inReview + 1);
    expect(scopedKpis.body.data.active).toBe(beforeKpis.body.data.active + 1);
    expect(scopedKpis.body.data.waiting).toBe(beforeKpis.body.data.waiting + 1);
    expect(scopedKpis.body.data.readyToClose).toBe(beforeKpis.body.data.readyToClose + 1);
    expect(scopedKpis.body.data.overdue).toBe(beforeKpis.body.data.overdue + 1);
    expect(Object.keys(scopedKpis.body.data).sort()).toEqual(['active','inReview','overdue','readyToClose','unassigned','waiting']);

    const taskCase = await postCase();
    await claim(taskCase.id);
    const createdTasks = await createTasks(taskCase.id);
    expect(createdTasks.status).toBe(201);
    const academicTask = (createdTasks.body.data as Array<{id:string;department:{id:string}}>).find(t=>t.department.id===departments.ACAD)!;
    const beforeTaskStats = await request(app).get('/api/v1/tasks/stats').set(bearer(staff.ACAD.token));
    expect(beforeTaskStats.status).toBe(200);
    await request(app).post(`/api/v1/tasks/${academicTask.id}/claim`).set(bearer(staff.ACAD.token)).send({});
    await request(app).patch(`/api/v1/tasks/${academicTask.id}/status`).set(bearer(staff.ACAD.token)).send({status:'IN_PROGRESS'});
    await prisma.task.update({where:{id:academicTask.id},data:{dueAt:new Date(Date.now()-60000)}});
    const taskStats = await request(app).get('/api/v1/tasks/stats').set(bearer(staff.ACAD.token));
    expect(taskStats.status).toBe(200);
    expect(taskStats.body.data.assignedToMe).toBe(beforeTaskStats.body.data.assignedToMe + 1);
    expect(taskStats.body.data.unassigned).toBe(beforeTaskStats.body.data.unassigned - 1);
    expect(taskStats.body.data.inProgress).toBe(beforeTaskStats.body.data.inProgress + 1);
    expect(taskStats.body.data.overdue).toBe(beforeTaskStats.body.data.overdue + 1);

    await request(app).patch(`/api/v1/admin/users/${staff.CAREER.id}`).set(bearer(admin.token)).send({firstName:'AuditTargetUpdated'});
    const from = new Date(Date.now()-60_000).toISOString();
    const until = new Date(Date.now()+60_000).toISOString();
    const logs = await request(app).get(`/api/v1/admin/audit-logs?actor=${admin.id}&action=USER_UPDATED&resourceType=USER&dateFrom=${encodeURIComponent(from)}&dateTo=${encodeURIComponent(until)}&page=1&limit=5`).set(bearer(admin.token));
    expect(logs.status).toBe(200);
    expect(logs.body.data).toMatchObject({page:1,limit:5});
    expect(logs.body.data.items.some((entry:{eventType:string})=>entry.eventType==='USER_UPDATED')).toBe(true);
    expect(await prisma.auditLog.count({where:{actorId:admin.id,eventType:'AUDIT_LOGS_VIEWED'}})).toBeGreaterThan(0);

    const privateMarker = `PRIVATE_ANALYTICS_${unique}`;
    const markerCase = await request(app).post('/api/v1/cases').set(bearer(firstStudent.token)).send({summary:privateMarker,description:`${privateMarker} description`,categoryIds:categories.slice(0,3),consent:true});
    expect(markerCase.status).toBe(201);
    caseIds.push(markerCase.body.data.id as string);
    const overview = await request(app).get('/api/v1/admin/analytics/overview').set(bearer(admin.token));
    expect(overview.status).toBe(200);
    expect(overview.body.data).toHaveProperty('casesByStatus');
    expect(overview.body.data).toHaveProperty('workloadByDepartment');
    expect(overview.body.data.casesSubmittedPerDay).toHaveLength(30);
    expect(JSON.stringify(overview.body.data)).not.toContain(privateMarker);
    expect(JSON.stringify(overview.body.data)).not.toContain('description');
    expect(JSON.stringify(overview.body.data)).not.toContain('notes');
  });

  it('runs the Prompt 5 demo statuses, privacy checks, close guard, notifications and audit trail', async () => {
    const named = await prisma.supportCategory.findMany({where:{name:{in:['Academic','Financial','Wellbeing']}},select:{id:true}});
    const response = await request(app).post('/api/v1/cases').set(bearer(firstStudent.token)).send({summary:`${prefix} Rahul live demo`,description:'Private demo details',categoryIds:named.map(x=>x.id),consent:true});
    expect(response.status).toBe(201);
    const caseId = response.body.data.id as string;
    caseIds.push(caseId);
    expect((await claim(caseId)).status).toBe(200);
    const taskResponse = await createTasks(caseId);
    expect(taskResponse.status).toBe(201);
    const tasks = taskResponse.body.data as Array<{id:string;department:{id:string}}>;
    const academic=tasks.find(t=>t.department.id===departments.ACAD)!;
    const finance=tasks.find(t=>t.department.id===departments.FIN)!;
    const wellbeing=tasks.find(t=>t.department.id===departments.COUNS)!;
    for (const [task,member] of [[academic,staff.ACAD],[finance,staff.FIN],[wellbeing,staff.COUNS]] as const) {
      expect((await request(app).post(`/api/v1/tasks/${task.id}/claim`).set(bearer(member.token)).send({})).status).toBe(200);
    }
    expect((await request(app).patch(`/api/v1/tasks/${academic.id}/status`).set(bearer(staff.ACAD.token)).send({status:'IN_PROGRESS'})).status).toBe(200);
    expect((await request(app).patch(`/api/v1/tasks/${finance.id}/status`).set(bearer(staff.FIN.token)).send({status:'IN_PROGRESS'})).status).toBe(200);
    expect((await request(app).post(`/api/v1/tasks/${finance.id}/complete`).set(bearer(staff.FIN.token)).send({completionSummary:'Financial options reviewed and shared.'})).status).toBe(200);
    const current = await prisma.task.findMany({where:{id:{in:[academic.id,finance.id,wellbeing.id]}},select:{id:true,status:true}});
    expect(Object.fromEntries(current.map(t=>[t.id,t.status]))).toEqual({[academic.id]:'IN_PROGRESS',[finance.id]:'COMPLETED',[wellbeing.id]:'ASSIGNED'});
    const coordinatorDto=await request(app).get(`/api/v1/cases/${caseId}`).set(bearer(owner.token));
    expect(coordinatorDto.status).toBe(200);
    expect(coordinatorDto.body.data.tasks).toHaveLength(3);
    expect(coordinatorDto.body.data.tasks.find((t:{id:string})=>t.id===finance.id).completionSummary).toBe('Financial options reviewed and shared.');
    const studentDto=await request(app).get(`/api/v1/cases/${caseId}`).set(bearer(firstStudent.token));
    expect(studentDto.body.data.tasks).toEqual(expect.arrayContaining([expect.objectContaining({status:'IN_PROGRESS'}),expect.objectContaining({status:'COMPLETED'})]));
    expect(studentDto.body.data.tasks.every((t:{status:string})=>['NOT_STARTED','IN_PROGRESS','COMPLETED'].includes(t.status))).toBe(true);
    expect(studentDto.body.data.tasks.every((t:Record<string,unknown>)=>!('completionSummary' in t))).toBe(true);
    expect(JSON.stringify(studentDto.body.data)).not.toContain('Financial options reviewed and shared.');
    const academicBlock=await request(app).get(`/api/v1/cases/${caseId}`).set(bearer(staff.ACAD.token));
    const sibling=academicBlock.body.data.siblingTasks.find((t:{departmentName:string})=>t.departmentName==='Counselling and Wellbeing');
    expect(Object.keys(sibling).sort()).toEqual(['departmentName','dueAt','status','taskNumber']);
    const premature=await request(app).post(`/api/v1/cases/${caseId}/close`).set(bearer(owner.token)).send({closingSummary:'This case is not ready yet.'});
    expect(premature.status).toBe(409);
    expect((await request(app).post(`/api/v1/tasks/${academic.id}/complete`).set(bearer(staff.ACAD.token)).send({completionSummary:'Academic support plan completed.'})).status).toBe(200);
    expect((await request(app).patch(`/api/v1/tasks/${wellbeing.id}/status`).set(bearer(staff.COUNS.token)).send({status:'IN_PROGRESS'})).status).toBe(200);
    expect((await request(app).post(`/api/v1/tasks/${wellbeing.id}/complete`).set(bearer(staff.COUNS.token)).send({completionSummary:'Wellbeing follow-up completed.'})).status).toBe(200);
    const closed=await request(app).post(`/api/v1/cases/${caseId}/close`).set(bearer(owner.token)).send({closingSummary:'Rahul received support from all three departments.'});
    expect(closed.status).toBe(200);
    expect(await prisma.notification.count({where:{caseId,recipientId:firstStudent.id,type:'CASE_CLOSED'}})).toBe(1);
    const demoOverview=await request(app).get('/api/v1/admin/analytics/overview').set(bearer(admin.token));
    expect(demoOverview.status).toBe(200);
    expect(demoOverview.body.data.casesByStatus.CLOSED).toBeGreaterThan(0);
    expect(JSON.stringify(demoOverview.body.data)).not.toContain(`${prefix} Rahul live demo`);
    expect(JSON.stringify(demoOverview.body.data)).not.toContain('Private demo details');
    const auditEvents=await prisma.auditLog.findMany({where:{OR:[{caseId},{taskId:{in:tasks.map(t=>t.id)}}]},select:{eventType:true}});
    expect(auditEvents.map(x=>x.eventType)).toEqual(expect.arrayContaining(['CASE_SUBMITTED','COORDINATOR_ASSIGNED','TASK_CREATED','TASK_STATUS_CHANGED','CASE_CLOSED']));
  });
});

afterAll(async () => {
  if (testUserIds.length) {
    const studentProfiles = await prisma.student.findMany({
      where: { userId: { in: testUserIds } },
      select: { id: true },
    });
    await prisma.case.deleteMany({
      where: { studentId: { in: studentProfiles.map((student) => student.id) } },
    });
    await prisma.activityLog.deleteMany({ where: { actorId: { in: testUserIds } } });
    await prisma.auditLog.deleteMany({ where: { actorId: { in: testUserIds } } });
    await prisma.notification.deleteMany({ where: { recipientId: { in: testUserIds } } });
    await prisma.refreshSession.deleteMany({ where: { userId: { in: testUserIds } } });
    await prisma.departmentMember.deleteMany({ where: { userId: { in: testUserIds } } });
    await prisma.coordinatorScope.deleteMany({ where: { userId: { in: testUserIds } } });
    await prisma.student.deleteMany({ where: { userId: { in: testUserIds } } });
    await prisma.user.deleteMany({ where: { id: { in: testUserIds } } });
  }
  await prisma.$disconnect();
});
