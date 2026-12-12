import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { usersRepository } from '../modules/users/users.repository';
import { AppError } from '../utils/AppError';

const JWT_ISSUER = 'campuscare-api';
const JWT_AUDIENCE = 'campuscare-client';

export async function authenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const authorization = req.get('authorization');
  const match = authorization?.match(/^Bearer ([^\s]+)$/i);
  if (!match) {
    next(new AppError('Authentication required', 401, 'UNAUTHENTICATED'));
    return;
  }

  let subject: string;
  try {
    const payload = jwt.verify(match[1], env.JWT_ACCESS_SECRET, {
      algorithms: ['HS256'],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    });
    if (typeof payload === 'string' || typeof payload.sub !== 'string') throw new Error('Missing subject');
    subject = payload.sub;
  } catch {
    next(new AppError('Authentication required', 401, 'UNAUTHENTICATED'));
    return;
  }

  try {
    const user = await usersRepository.findById(subject);
    if (!user || !user.isActive) {
      next(new AppError('Authentication required', 401, 'UNAUTHENTICATED'));
      return;
    }
    req.user = {
      id: user.id,
      role: user.role,
      departmentIds: user.memberships.map(({ departmentId }) => departmentId),
    };
    next();
  } catch (error) {
    next(error);
  }
}
