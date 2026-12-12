import type { Prisma, PrismaClient } from '@prisma/client';
import { prisma } from '../../config/prisma';

type DbClient = PrismaClient | Prisma.TransactionClient;

const userInclude = {
  memberships: { where: { isActive: true, department: { isActive: true } }, select: { departmentId: true } },
} satisfies Prisma.UserInclude;

export const usersRepository = {
  findByEmail(email: string, db: DbClient = prisma) {
    return db.user.findUnique({ where: { email }, include: userInclude });
  },
  findById(id: string, db: DbClient = prisma) {
    return db.user.findUnique({ where: { id }, include: userInclude });
  },
  create(data: Prisma.UserCreateInput, db: DbClient = prisma) {
    return db.user.create({ data, include: userInclude });
  },
};
