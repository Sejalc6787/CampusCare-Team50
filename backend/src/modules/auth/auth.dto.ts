import type { UserRole } from '@prisma/client';

export interface AuthUserDto {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  departmentIds: string[];
  permissions: string[];
}

const rolePermissions: Record<UserRole, string[]> = {
  STUDENT: ['CASE_CREATE', 'CASE_READ_OWN', 'FOLLOW_UP_CREATE'],
  COORDINATOR: ['CASE_READ_ASSIGNED', 'CASE_COORDINATE', 'TASK_COORDINATE'],
  DEPARTMENT_STAFF: ['TASK_READ_DEPARTMENT', 'TASK_WRITE_DEPARTMENT'],
  SUPER_ADMIN: ['UNIVERSITY_READ', 'UNIVERSITY_ADMINISTER', 'AUDIT_READ'],
};

export function toAuthUserDto(user: {
  id: string; firstName: string; lastName: string; email: string; role: UserRole;
  memberships: Array<{ departmentId: string }>;
}): AuthUserDto {
  return {
    id: user.id,
    name: `${user.firstName} ${user.lastName}`,
    email: user.email,
    role: user.role,
    departmentIds: user.memberships.map(({ departmentId }) => departmentId),
    permissions: rolePermissions[user.role],
  };
}
