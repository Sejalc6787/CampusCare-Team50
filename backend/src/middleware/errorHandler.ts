import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { env } from '../config/env';
import type { ApiErrorResponse } from '../types';
import { AppError } from '../utils/AppError';

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response<ApiErrorResponse>,
  _next: NextFunction,
): Response<ApiErrorResponse> {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed',
        requestId: req.requestId,
        details: err.issues.map((issue) => ({
          field: issue.path.join('.') || ('keys' in issue ? issue.keys.join(', ') : ''),
          message: issue.message,
        })),
      },
    });
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        requestId: req.requestId,
      },
    });
  }

  const unexpectedMessage =
    env.NODE_ENV === 'production'
      ? 'An unexpected error occurred'
      : err instanceof Error
        ? err.message
        : 'An unexpected error occurred';

  if (env.NODE_ENV !== 'test') {
    console.error('[CampusCare Backend] Unhandled error');
  }

  return res.status(500).json({
    error: {
      code: 'INTERNAL',
      message: unexpectedMessage,
      requestId: req.requestId,
    },
  });
}
