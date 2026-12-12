import { describe, expect, it, vi } from 'vitest';
import type { Prisma } from '@prisma/client';
import { auditService } from './audit.service';

describe('auditService', () => {
  it('strips password/token fields and note text before writing the audit row', async () => {
    const create = vi.fn().mockResolvedValue({ id: 'audit-id' });
    const tx = { auditLog: { create } } as unknown as Prisma.TransactionClient;
    await auditService.record(tx, {
      actorId: '00000000-0000-4000-8000-000000000001',
      actorRole: 'COORDINATOR',
      action: 'CASE_CLOSED',
      resourceType: 'CASE',
      resourceId: '00000000-0000-4000-8000-000000000002',
      requestId: 'request-id',
      before: { status: 'IN_PROGRESS', password_hash: 'never-store', token: 'never-store', notes: [{ content: 'private note text' }] },
      after: { status: 'CLOSED', refreshToken: 'never-store', noteText: 'private note text' },
    });

    const data = create.mock.calls[0][0].data;
    expect(data.caseId).toBe('00000000-0000-4000-8000-000000000002');
    expect(JSON.stringify(data.metadata)).not.toContain('never-store');
    expect(JSON.stringify(data.metadata)).not.toContain('private note text');
    expect(JSON.stringify(data.metadata)).toContain('IN_PROGRESS');
  });
});
