import { createHmac, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { Prisma, type User } from '@prisma/client';
import { env } from '../../config/env';
import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/AppError';
import { authRepository } from './auth.repository';
import { refreshSessionsRepository } from './refresh-sessions.repository';
import { usersRepository } from '../users/users.repository';
import { toAuthUserDto } from './auth.dto';
import type { LoginInput, RegisterInput } from './auth.schemas';
import { auditService } from '../../services/audit.service';

export const REFRESH_COOKIE = 'campuscare_refresh';
export const REFRESH_COOKIE_PATH = '/api/v1/auth';
const JWT_ISSUER = 'campuscare-api';
const JWT_AUDIENCE = 'campuscare-client';
const INVALID_LOGIN = 'Email or password is incorrect';
const dummyHash = bcrypt.hashSync('not-a-real-user-password', env.BCRYPT_COST);

function hashRefreshToken(token: string): string {
  return createHmac('sha256', env.JWT_REFRESH_SECRET).update(token).digest('hex');
}

function makeRefreshToken(): string {
  return randomBytes(64).toString('base64url');
}

function issueAccessToken(user: User): string {
  const options: SignOptions = {
    algorithm: 'HS256',
    subject: user.id,
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
    expiresIn: env.JWT_ACCESS_TTL as SignOptions['expiresIn'],
  };
  return jwt.sign({}, env.JWT_ACCESS_SECRET, options);
}

function unauthorized(): AppError {
  return new AppError('Authentication required', 401, 'UNAUTHENTICATED');
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

function toUserDto(user: NonNullable<Awaited<ReturnType<typeof usersRepository.findById>>>) {
  return toAuthUserDto(user);
}

export const authService = {
  async register(input: RegisterInput, requestId: string) {
    const passwordHash = await bcrypt.hash(input.password, env.BCRYPT_COST);
    try {
      return await prisma.$transaction(async (tx) => {
        const user = await authRepository.createStudent(tx, { ...input, email: input.email.toLowerCase(), passwordHash });
        await auditService.record(tx, {
          actorId: user.id,
          actorRole: user.role,
          action: 'USER_CREATED',
          resourceType: 'USER',
          resourceId: user.id,
          requestId,
        });
        return toUserDto(user);
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw new AppError('Email or student number is already registered', 409, 'CONFLICT');
      throw error;
    }
  },

  async login(input: LoginInput, meta: { userAgent?: string; ip?: string }) {
    const user = await usersRepository.findByEmail(input.email.toLowerCase());
    const passwordMatches = await bcrypt.compare(input.password, user?.passwordHash ?? dummyHash);
    if (!user || !user.isActive || !passwordMatches) throw new AppError(INVALID_LOGIN, 401, 'UNAUTHENTICATED');

    const refreshToken = makeRefreshToken();
    await refreshSessionsRepository.create({
      userId: user.id,
      tokenHash: hashRefreshToken(refreshToken),
      expiresAt: refreshExpiry(),
      userAgent: meta.userAgent,
      ip: meta.ip,
    });
    return { accessToken: issueAccessToken(user), user: toUserDto(user), refreshToken };
  },

  async refresh(token: string | undefined, meta: { userAgent?: string; ip?: string }) {
    if (!token) throw unauthorized();
    const oldHash = hashRefreshToken(token);
    const newToken = makeRefreshToken();
    const result = await prisma.$transaction(async (tx) => {
      const session = await refreshSessionsRepository.findByTokenHash(oldHash, tx);
      if (!session) return { outcome: 'invalid' as const };
      if (session.revokedAt) {
        await refreshSessionsRepository.revokeAllForUser(session.userId, new Date(), tx);
        return { outcome: 'reused' as const };
      }
      const now = new Date();
      if (session.expiresAt <= now || !session.user.isActive) {
        await refreshSessionsRepository.revokeAllForUser(session.userId, now, tx);
        return { outcome: 'invalid' as const };
      }
      const currentUser = await usersRepository.findById(session.userId, tx);
      if (!currentUser || !currentUser.isActive) {
        await refreshSessionsRepository.revokeAllForUser(session.userId, now, tx);
        return { outcome: 'invalid' as const };
      }
      const replacement = await refreshSessionsRepository.create({
        userId: currentUser.id,
        tokenHash: hashRefreshToken(newToken),
        expiresAt: refreshExpiry(now),
        userAgent: meta.userAgent,
        ip: meta.ip,
      }, tx);
      const rotation = await refreshSessionsRepository.rotateIfActive(session.id, now, replacement.id, tx);
      if (rotation.count === 0) {
        await refreshSessionsRepository.remove(replacement.id, tx);
        await refreshSessionsRepository.revokeAllForUser(session.userId, now, tx);
        return { outcome: 'reused' as const };
      }
      return { outcome: 'ok' as const, user: currentUser };
    });

    if (result.outcome !== 'ok') throw unauthorized();
    return { accessToken: issueAccessToken(result.user), user: toUserDto(result.user), refreshToken: newToken };
  },

  async logout(token: string | undefined) {
    if (!token) return;
    const session = await refreshSessionsRepository.findByTokenHash(hashRefreshToken(token));
    if (session && !session.revokedAt) await refreshSessionsRepository.revoke(session.id, new Date());
  },

  async me(userId: string) {
    const user = await usersRepository.findById(userId);
    if (!user || !user.isActive) throw unauthorized();
    return toUserDto(user);
  },
};

function refreshExpiry(from = new Date()): Date {
  return new Date(from.getTime() + env.REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000);
}

export const authInternals = { hashRefreshToken, JWT_ISSUER, JWT_AUDIENCE, INVALID_LOGIN };
