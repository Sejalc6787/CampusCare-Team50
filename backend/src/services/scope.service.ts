import { prisma } from '../config/prisma';
import { AppError } from '../utils/AppError';

export const scopeService = {
  async departmentIds(userId: string) {
    const scopes = await prisma.coordinatorScope.findMany({ where: { userId } });
    return {
      university: scopes.some((scope) => scope.scopeType === 'UNIVERSITY'),
      departmentIds: scopes.map((scope) => scope.departmentId).filter((id): id is string => !!id),
    };
  },
  async canReadCase(userId: string, coordinatorId: string | null, caseDepartmentIds: string[]) {
    if (coordinatorId === userId) return true;
    const scope = await this.departmentIds(userId);
    return scope.university || caseDepartmentIds.some((id) => scope.departmentIds.includes(id));
  },
  async assertCaseScope(userId: string, coordinatorId: string | null, departmentIds: string[]) {
    if (!(await this.canReadCase(userId, coordinatorId, departmentIds)))
      throw new AppError('Case not found', 404, 'NOT_FOUND');
  },
};
