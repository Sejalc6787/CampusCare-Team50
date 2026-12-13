import { afterAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from './app';
import { prisma } from './config/prisma';
import { validateEnv } from './config/env';
import { seedBase, seedSampleCases } from '../prisma/seed';

describe('API foundation', () => {
  it('serves health with an echoed or generated request id', async () => {
    const response = await request(app).get('/api/v1/health').set('X-Request-Id', 'test-request-42');
    expect(response.status).toBe(200);
    expect(response.headers['x-request-id']).toBe('test-request-42');
  });

  it('reports ready when PostgreSQL responds to SELECT 1', async (context) => {
    try { await prisma.$queryRaw`SELECT 1`; } catch { context.skip(); }
    const response = await request(app).get('/api/v1/ready');
    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe('ready');
  });

  it('rejects missing required JWT secrets', () => {
    const result = validateEnv({ ...process.env, JWT_ACCESS_SECRET: undefined, JWT_REFRESH_SECRET: undefined });
    expect(result.success).toBe(false);
  });

  it('accepts incoming backend environment names as aliases', () => {
    const result = validateEnv({
      DATABASE_URL: 'postgresql://example:example@localhost:5432/campuscare?schema=public',
      JWT_ACCESS_SECRET: 'a'.repeat(48),
      JWT_REFRESH_SECRET: 'b'.repeat(48),
      BACKEND_PORT: '4100',
      JWT_ACCESS_EXPIRES_IN: '20m',
      JWT_REFRESH_EXPIRES_IN: '14d',
    });
    expect(result.success).toBe(true);
    if (result.success)
      expect(result.data).toMatchObject({ PORT: 4100, JWT_ACCESS_TTL: '20m', REFRESH_TTL_DAYS: 14 });
  });

  it('seeds the expected records idempotently', async (context) => {
    try { await prisma.$queryRaw`SELECT 1`; } catch { context.skip(); }
    await seedBase();
    await seedSampleCases();
    await seedBase();
    await seedSampleCases();
    const seededCaseIds = [
      '30000000-0000-4000-8000-000000000001',
      '30000000-0000-4000-8000-000000000002',
      '30000000-0000-4000-8000-000000000003',
    ];
    expect(await prisma.user.count({ where: { email: { endsWith: '@campuscare.test' } } })).toBe(12);
    expect(await prisma.department.count({ where: { code: { in: ['ACAD', 'COUNS', 'FIN', 'CAREER', 'WELF'] } } })).toBe(5);
    expect(await prisma.supportCategory.count({ where: { name: { in: ['Academic', 'Financial', 'Wellbeing', 'Career', 'Welfare', 'Other'] } } })).toBe(6);
    expect(await prisma.case.count({ where: { id: { in: seededCaseIds } } })).toBe(3);
    expect(await prisma.task.count({ where: { caseId: seededCaseIds[1] } })).toBe(3);
    const seededCases = await prisma.case.findMany({ include: { student: { include: { user: true } } } });
    expect(seededCases.every((caseRecord) => caseRecord.student.user.role === 'STUDENT')).toBe(true);
  });
});

afterAll(async () => { await prisma.$disconnect(); });
