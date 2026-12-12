export const USER_ROLES = [
  'STUDENT',
  'COORDINATOR',
  'DEPARTMENT_STAFF',
  'SUPER_ADMIN',
] as const;

export type UserRole = (typeof USER_ROLES)[number];

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  message?: string;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface HealthStatus {
  status: string;
  service: string;
  environment: string;
  database: 'connected' | 'disconnected';
  uptimeSeconds: number;
  timestamp: string;
}
