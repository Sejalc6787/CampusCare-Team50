import type { Prisma, PrismaClient } from '@prisma/client';
import { prisma } from '../../config/prisma';

type Db = PrismaClient | Prisma.TransactionClient;
export const caseInclude = {
  student: { include: { user: true } },
  coordinator: true,
  supportCategories: { include: { category: true } },
  departments: { include: { department: true } },
  tasks: {
    include: { department: true, assignee: true, notes: { include: { author: true } } },
    orderBy: { createdAt: 'asc' as const },
  },
  activityLogs: { orderBy: { createdAt: 'asc' as const } },
  messages: { include: { sender: true }, orderBy: { createdAt: 'asc' as const } },
  followUps: { orderBy: { createdAt: 'asc' as const } },
};

export const casesRepository = {
  findById(id: string, db: Db = prisma) {
    return db.case.findUnique({ where: { id }, include: caseInclude });
  },
  create(data: Prisma.CaseUncheckedCreateInput, db: Db) {
    return db.case.create({ data, include: caseInclude });
  },
  list(
    where: Prisma.CaseWhereInput,
    page: number,
    limit: number,
    sort: string,
    order: 'asc' | 'desc',
    db: Db = prisma,
  ) {
    return Promise.all([
      db.case.findMany({
        where,
        include: caseInclude,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { [sort]: order },
      }),
      db.case.count({ where }),
    ]);
  },
  listCoordinatorIds(db: Db) {
    return db.user.findMany({
      where: { role: 'COORDINATOR', isActive: true, coordinatorScopes: { some: {} } },
      select: { id: true },
    });
  },
};
