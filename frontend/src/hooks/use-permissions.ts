'use client';

import { useAuth } from '@/context/auth-context';
import type { UserRole } from '@/types';

export function usePermissions() {
  const { user } = useAuth();

  return {
    role: user?.role ?? null,
    hasRole: (...roles: UserRole[]) => Boolean(user && roles.includes(user.role)),
    hasPermission: (permission: string) => Boolean(user?.permissions.includes(permission)),
    departmentIds: user?.departmentIds ?? [],
  };
}

