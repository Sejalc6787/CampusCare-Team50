import type { NotificationType, Prisma, PrismaClient } from '@prisma/client';

type Tx = Prisma.TransactionClient | PrismaClient;
type CreateNotificationInput = { recipientId: string; type: NotificationType; title: string; body: string; caseId?: string; taskId?: string };

export async function createNotification(tx: Tx, input: CreateNotificationInput) {
  return tx.notification.create({ data: input });
}

export async function createForUsers(tx: Tx, recipientIds: string[], input: Omit<CreateNotificationInput, 'recipientId'>) {
  const distinctIds = [...new Set(recipientIds)];
  if (distinctIds.length === 0) return [];
  return tx.notification.createMany({ data: distinctIds.map((recipientId) => ({ ...input, recipientId })) });
}
