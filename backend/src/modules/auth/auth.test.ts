import express from 'express';
import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { prisma } from '../../config/prisma';
import { env } from '../../config/env';
import { authenticate } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { errorHandler } from '../../middleware/errorHandler';
import { app } from '../../app';
import { authInternals } from './auth.service';

const testId = randomUUID();
const email = `auth-${testId}@example.test`;
const password = 'StudySafe123';
const registration = {
  email,
  password,
  firstName: 'Auth',
  lastName: 'Tester',
  studentNumber: `AUTH-${testId}`,
};
let userId: string | undefined;

async function requireDatabase(context: { skip: () => never }) {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch {
    context.skip();
    return false;
  }
}

async function registerIfNeeded() {
  if (userId) return;
  const response = await request(app).post('/api/v1/auth/register').send(registration);
  if (response.status === 201) userId = response.body.data.user.id as string;
  else throw new Error(`Could not register unique auth test user: ${response.status}`);
}

async function login(agent = request.agent(app)) {
  const response = await agent.post('/api/v1/auth/login').send({ email, password });
  expect(response.status).toBe(200);
  expect(response.body.data.accessToken).toBeTypeOf('string');
  return { agent, response, token: response.body.data.accessToken as string };
}

function cookieValue(response: request.Response): string {
  const header = response.headers['set-cookie'];
  const cookie = (Array.isArray(header) ? header : [header]).find((entry) => entry?.startsWith('campuscare_refresh='));
  if (!cookie) throw new Error('Refresh cookie missing');
  return cookie.split(';')[0].slice('campuscare_refresh='.length);
}

describe('authentication routes', () => {
  it('registers a student, rejects role injection, and conflicts on duplicate email', async (context) => {
    if (!(await requireDatabase(context))) return;
    const injected = await request(app).post('/api/v1/auth/register').send({ ...registration, role: 'SUPER_ADMIN' });
    expect(injected.status).toBe(400);
    expect(injected.body.error.code).toBe('VALIDATION_ERROR');
    expect(injected.body.error.details).toEqual(expect.arrayContaining([expect.objectContaining({ field: 'role' })]));

    const created = await request(app).post('/api/v1/auth/register').send(registration);
    expect(created.status).toBe(201);
    expect(created.body.data.user.role).toBe('STUDENT');
    expect(created.body.data.accessToken).toBeUndefined();
    expect(created.body.data.user.email).toBe(email.toLowerCase());
    userId = created.body.data.user.id as string;
    expect(await prisma.student.findUnique({ where: { userId }, select: { id: true } })).not.toBeNull();

    const duplicate = await request(app).post('/api/v1/auth/register').send(registration);
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('CONFLICT');
  });

  it('logs in and gives the same failure for unknown email and wrong password', async (context) => {
    if (!(await requireDatabase(context))) return;
    await registerIfNeeded();
    const valid = await login();
    expect(valid.response.body.data.user.role).toBe('STUDENT');
    expect(valid.response.headers['set-cookie'][0]).toContain('HttpOnly');
    expect(valid.response.headers['set-cookie'][0]).toContain('SameSite=Lax');
    expect(valid.response.body.data.refreshToken).toBeUndefined();

    const wrongPassword = await request(app).post('/api/v1/auth/login').send({ email, password: 'WrongPassword1' });
    const unknownEmail = await request(app).post('/api/v1/auth/login').send({ email: `missing-${testId}@example.test`, password });
    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.error.message).toBe(unknownEmail.body.error.message);
  });

  it('rejects missing, expired and tampered tokens and enforces route roles', async (context) => {
    if (!(await requireDatabase(context))) return;
    await registerIfNeeded();
    const missing = await request(app).get('/api/v1/auth/me');
    expect(missing.status).toBe(401);
    const valid = await login();
    const tampered = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${valid.token.slice(0, -1)}x`);
    expect(tampered.status).toBe(401);
    const expiredToken = jwt.sign({}, env.JWT_ACCESS_SECRET, {
      algorithm: 'HS256', subject: userId!, issuer: 'campuscare-api', audience: 'campuscare-client', expiresIn: -1,
    });
    const expired = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${expiredToken}`);
    expect(expired.status).toBe(401);

    const protectedProbe = express();
    protectedProbe.use((req, _res, next) => { req.requestId = 'role-test'; next(); });
    protectedProbe.get('/admin-only', authenticate, authorize('SUPER_ADMIN'), (_req, res) => res.sendStatus(204));
    protectedProbe.use(errorHandler);
    const forbidden = await request(protectedProbe).get('/admin-only').set('Authorization', `Bearer ${valid.token}`);
    expect(forbidden.status).toBe(403);

    const me = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${valid.token}`);
    expect(me.status).toBe(200);
    expect(me.body.data).toMatchObject({ id: userId, email, role: 'STUDENT', departmentIds: [], permissions: expect.any(Array) });
    const departments = await request(app).get('/api/v1/lookups/departments').set('Authorization', `Bearer ${valid.token}`);
    expect(departments.status).toBe(200);
    expect(departments.body.data.every((item: { id: string; name: string; [key: string]: unknown }) => Object.keys(item).sort().join(',') === 'id,name')).toBe(true);
  });

  it('blocks login, refresh and me for a disabled account', async (context) => {
    if (!(await requireDatabase(context))) return;
    await registerIfNeeded();
    const valid = await login();
    await prisma.user.update({ where: { id: userId }, data: { isActive: false } });
    const loginResponse = await request(app).post('/api/v1/auth/login').send({ email, password });
    const refreshResponse = await request(app).post('/api/v1/auth/refresh').set('Cookie', `campuscare_refresh=${cookieValue(valid.response)}`);
    const meResponse = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${valid.token}`);
    const apiResponse = await request(app).get('/api/v1/notifications').set('Authorization', `Bearer ${valid.token}`);
    expect(loginResponse.status).toBe(401);
    expect(refreshResponse.status).toBe(401);
    expect(meResponse.status).toBe(401);
    expect(apiResponse.status).toBe(401);
    await prisma.user.update({ where: { id: userId }, data: { isActive: true } });
  });

  it('rotates refresh tokens and revokes every session when a rotated token is reused', async (context) => {
    if (!(await requireDatabase(context))) return;
    await registerIfNeeded();
    const first = await login();
    const second = await login();
    const oldToken = cookieValue(first.response);
    const rotated = await first.agent.post('/api/v1/auth/refresh');
    expect(rotated.status).toBe(200);
    expect(cookieValue(rotated)).not.toBe(oldToken);
    expect(rotated.body.data.refreshToken).toBeUndefined();

    const reuse = await request(app).post('/api/v1/auth/refresh').set('Cookie', `campuscare_refresh=${oldToken}`);
    expect(reuse.status).toBe(401);
    const otherSession = await second.agent.post('/api/v1/auth/refresh');
    expect(otherSession.status).toBe(401);
    const currentSession = await first.agent.post('/api/v1/auth/refresh');
    expect(currentSession.status).toBe(401);
  });

  it('invalidates the refresh session on logout', async (context) => {
    if (!(await requireDatabase(context))) return;
    await registerIfNeeded();
    const session = await login();
    const rawToken = cookieValue(session.response);
    const logout = await session.agent.post('/api/v1/auth/logout');
    expect(logout.status).toBe(200);
    const refresh = await request(app).post('/api/v1/auth/refresh').set('Cookie', `campuscare_refresh=${rawToken}`);
    expect(refresh.status).toBe(401);
  });

  it('rejects an expired refresh token and revokes its session', async (context) => {
    if (!(await requireDatabase(context))) return;
    await registerIfNeeded();
    const token = `expired-${testId}`;
    const session = await prisma.refreshSession.create({
      data: { userId: userId!, tokenHash: authInternals.hashRefreshToken(token), expiresAt: new Date(Date.now() - 1000) },
    });
    const response = await request(app).post('/api/v1/auth/refresh').set('Cookie', `campuscare_refresh=${token}`);
    expect(response.status).toBe(401);
    expect((await prisma.refreshSession.findUnique({ where: { id: session.id } }))?.revokedAt).not.toBeNull();
  });

  it('rate limits repeated login attempts', async (context) => {
    if (!(await requireDatabase(context))) return;
    await registerIfNeeded();
    const results = await Promise.all(Array.from({ length: 11 }, () => request(app).post('/api/v1/auth/login').send({ email, password: 'WrongPassword1' })));
    expect(results.some((response) => response.status === 429 && response.body.error.code === 'RATE_LIMITED')).toBe(true);
  });
});

afterAll(async () => {
  if (userId) {
    await prisma.refreshSession.deleteMany({ where: { userId } });
    await prisma.auditLog.deleteMany({ where: { actorId: userId } });
    await prisma.user.deleteMany({ where: { id: userId, email } });
  }
  await prisma.$disconnect();
});
