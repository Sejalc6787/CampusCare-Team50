import { prisma } from '../../config/prisma';
export const notificationsRepository = {
  list(userId: string, unread: boolean | undefined, page: number, limit: number) {
    const where = { recipientId: userId, ...(unread ? { readAt: null } : {}) };
    return Promise.all([
      prisma.notification.findMany({ where, select: { id: true, caseId: true, taskId: true, type: true, title: true, body: true, readAt: true, createdAt: true }, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
      prisma.notification.count({ where }),
      prisma.notification.count({ where: { recipientId: userId, readAt: null } }),
    ]);
  },
};
