import { Prisma } from '@prisma/client';

type AuditTx = Prisma.TransactionClient;
type AuditValue = unknown;

export interface AuditRecord {
  actorId: string | null;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId: string;
  requestId: string;
  reason?: string;
  before?: AuditValue;
  after?: AuditValue;
}

const privateKey = /(password|token|secret|cookie|note|content|body)/i;

function safeValue(value: AuditValue, root = false): Prisma.InputJsonValue | undefined {
  if (value === null || value === undefined) return undefined;
  if (typeof value === 'string') return root ? '[redacted]' : value;
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map((entry) => safeValue(entry) ?? null);
  if (typeof value === 'object') {
    const output: Record<string, Prisma.InputJsonValue> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (privateKey.test(key)) continue;
      const sanitized = safeValue(entry);
      if (sanitized !== undefined) output[key] = sanitized;
    }
    return output;
  }
  return undefined;
}

export const auditService = {
  async record(tx: AuditTx, entry: AuditRecord) {
    const metadata = {
      actorRole: entry.actorRole,
      resourceType: entry.resourceType,
      resourceId: entry.resourceId,
      requestId: entry.requestId,
      ...(entry.reason ? { reason: entry.reason } : {}),
      ...(entry.before !== undefined ? { before: safeValue(entry.before) } : {}),
      ...(entry.after !== undefined ? { after: safeValue(entry.after) } : {}),
    } as Prisma.InputJsonObject;
    return tx.auditLog.create({
      data: {
        actorId: entry.actorId,
        caseId: entry.resourceType.toLowerCase() === 'case' ? entry.resourceId : null,
        taskId: entry.resourceType.toLowerCase() === 'task' ? entry.resourceId : null,
        eventType: entry.action,
        metadata,
      },
    });
  },
};
