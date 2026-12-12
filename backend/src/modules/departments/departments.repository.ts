import { prisma } from '../../config/prisma';

export const departmentsRepository = {
  membershipsForUser(userId: string) {
    return prisma.departmentMember.findMany({
      where: { userId, isActive: true, department: { isActive: true } },
      select: { departmentId: true },
    });
  },
  activeDepartments() {
    return prisma.department.findMany({ where: { isActive: true }, select: { id: true, name: true }, orderBy: { name: 'asc' } });
  },
};
