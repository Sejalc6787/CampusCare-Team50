import type {
  AdminDepartment,
  AdminOverview,
  AdminUser,
  AuditLogItem,
  PaginatedResponse,
  UserRole,
} from '@/types';
import { apiFetch, buildQueryString } from './api';

export const adminService = {
  getOverview(): Promise<AdminOverview> {
    return apiFetch<AdminOverview>('/admin/analytics/overview');
  },

  listDepartments(): Promise<AdminDepartment[]> {
    return apiFetch<AdminDepartment[]>('/admin/departments');
  },

  createDepartment(payload: {
    code: string;
    name: string;
    description?: string | null;
    is_active?: boolean;
    is_sensitive?: boolean;
  }): Promise<AdminDepartment> {
    return apiFetch<AdminDepartment>('/admin/departments', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateDepartment(
    id: string,
    payload: {
      name?: string;
      description?: string | null;
      is_active?: boolean;
      is_sensitive?: boolean;
    },
  ): Promise<AdminDepartment> {
    return apiFetch<AdminDepartment>(`/admin/departments/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  addDepartmentMember(departmentId: string, userId: string): Promise<unknown> {
    return apiFetch(`/admin/departments/${departmentId}/members`, {
      method: 'POST',
      body: JSON.stringify({ userId }),
    });
  },

  removeDepartmentMember(departmentId: string, userId: string): Promise<{ removed: boolean }> {
    return apiFetch<{ removed: boolean }>(`/admin/departments/${departmentId}/members`, {
      method: 'DELETE',
      body: JSON.stringify({ userId }),
    });
  },

  listUsers(
    params: {
      page?: number;
      limit?: number;
      q?: string;
      role?: UserRole;
      active?: boolean;
      departmentId?: string;
    } = {},
  ): Promise<PaginatedResponse<AdminUser>> {
    return apiFetch<PaginatedResponse<AdminUser>>(
      `/admin/users${buildQueryString(params)}`,
    );
  },

  createUser(payload: {
    email: string;
    firstName: string;
    lastName: string;
    role: 'COORDINATOR' | 'DEPARTMENT_STAFF';
    password: string;
    departmentIds?: string[];
  }): Promise<AdminUser> {
    return apiFetch<AdminUser>('/admin/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateUser(
    id: string,
    payload: {
      firstName?: string;
      lastName?: string;
      role?: UserRole;
      is_active?: boolean;
      reason?: string;
    },
  ): Promise<AdminUser> {
    return apiFetch<AdminUser>(`/admin/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  setCoordinatorScope(
    id: string,
    payload: { scopeType: 'UNIVERSITY' | 'DEPARTMENT'; departmentIds?: string[] },
  ): Promise<unknown> {
    return apiFetch(`/admin/users/${id}/coordinator-scope`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  listAuditLogs(
    params: {
      page?: number;
      limit?: number;
      actor?: string;
      action?: string;
      resourceType?: string;
      dateFrom?: string;
      dateTo?: string;
    } = {},
  ): Promise<PaginatedResponse<AuditLogItem>> {
    return apiFetch<PaginatedResponse<AuditLogItem>>(
      `/admin/audit-logs${buildQueryString(params)}`,
    );
  },
};
