import type { Prisma, PrismaClient } from '@prisma/client';
import { prisma } from '../../config/prisma';

type DbClient = PrismaClient | Prisma.TransactionClient;

export const refreshSessionsRepository = {
  findByTokenHash(tokenHash: string, db: DbClient = prisma) {
    return db.refreshSession.findUnique({ where: { tokenHash }, include: { user: true } });
  },
  create(data: Prisma.RefreshSessionUncheckedCreateInput, db: DbClient = prisma) {
    return db.refreshSession.create({ data });
  },
  revoke(id: string, revokedAt: Date, replacedBy?: string, db: DbClient = prisma) {
    return db.refreshSession.update({ where: { id }, data: { revokedAt, replacedBy } });
  },
  rotateIfActive(id: string, revokedAt: Date, replacedBy: string, db: DbClient = prisma) {
    return db.refreshSession.updateMany({ where: { id, revokedAt: null }, data: { revokedAt, replacedBy } });
  },
  remove(id: string, db: DbClient = prisma) {
    return db.refreshSession.delete({ where: { id } });
  },
  revokeAllForUser(userId: string, revokedAt: Date, db: DbClient = prisma) {
    return db.refreshSession.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt } });
  },
};
