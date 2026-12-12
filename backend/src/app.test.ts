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

  it('seeds the expected records idempotently', async (context) => {
    try { await prisma.$queryRaw`SELECT 1`; } catch { context.skip(); }
    await seedBase();
    await seedSampleCases();
    await seedBase();
    await seedSampleCases();
    expect(await prisma.user.count()).toBe(12);
    expect(await prisma.department.count()).toBe(5);
    expect(await prisma.case.count()).toBe(3);
    expect(await prisma.task.count()).toBe(3);
    const seededCases = await prisma.case.findMany({ include: { student: { include: { user: true } } } });
    expect(seededCases.every((caseRecord) => caseRecord.student.user.role === 'STUDENT')).toBe(true);
  });
});

afterAll(async () => { await prisma.$disconnect(); });
