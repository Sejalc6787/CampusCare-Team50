import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/AppError';

/**
 * Foundational authentication middleware placeholder.
 * JWT access-token verification and HTTP-only cookie handling will be
 * implemented in the Authentication & RBAC phase.
 */
export function authenticate(_req: Request, _res: Response, next: NextFunction): void {
  next(
    new AppError(
      'Authentication middleware is not yet enabled in this initialization phase.',
      501,
      'AUTH_NOT_IMPLEMENTED',
    ),
  );
}
