import { UserRole } from '@prisma/client';

export { UserRole, CaseStatus, TaskStatus, Priority } from '@prisma/client';

export const USER_ROLES = [
  'STUDENT',
  'COORDINATOR',
  'DEPARTMENT_STAFF',
  'SUPER_ADMIN',
] as const;

export interface AuthenticatedUser {
  id: string;
  role: UserRole;
  departmentIds: string[];
}

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  message?: string;
}

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    requestId: string;
    details?: unknown;
  };
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
      requestId: string;
    }
  }
}
