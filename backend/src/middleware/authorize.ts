import type { NextFunction, Request, Response } from 'express';
import type { UserRole } from '../types';
import { AppError } from '../utils/AppError';

/**
 * Foundational Role-Based Access Control (RBAC) middleware.
 * Server-side authorization enforces role access before reaching module handlers.
 */
export function authorize(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError('Authentication required', 401, 'UNAUTHENTICATED'));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(new AppError('Insufficient permissions for this resource', 403, 'FORBIDDEN'));
      return;
    }

    next();
  };
}
