import type { Prisma } from '@prisma/client';
import { usersRepository } from '../users/users.repository';

export const authRepository = {
  createStudent(tx: Prisma.TransactionClient, data: { email: string; passwordHash: string; firstName: string; lastName: string; studentNumber: string; phone?: string }) {
    return usersRepository.create({
      email: data.email,
      passwordHash: data.passwordHash,
      firstName: data.firstName,
      lastName: data.lastName,
      role: 'STUDENT',
      student: { create: { studentNumber: data.studentNumber, ...(data.phone ? { phone: data.phone } : {}) } },
    } satisfies Prisma.UserCreateInput, tx);
  },
};
