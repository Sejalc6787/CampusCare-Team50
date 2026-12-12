import type { Request, Response } from 'express';
import { appConfig } from '../../config/app.config';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/apiResponse';
import { authService, REFRESH_COOKIE, REFRESH_COOKIE_PATH } from './auth.service';
import { env } from '../../config/env';

function cookieOptions(maxAge?: number) {
  return { ...appConfig.cookies, path: REFRESH_COOKIE_PATH, ...(maxAge ? { maxAge } : {}) };
}

function setRefreshCookie(res: Response, token: string) {
  res.cookie(REFRESH_COOKIE, token, cookieOptions(24 * 60 * 60 * 1000 * env.REFRESH_TTL_DAYS));
}

function requestMeta(req: Request) {
  return { userAgent: req.get('user-agent'), ip: req.ip };
}

export const register = asyncHandler(async (req, res) => {
  const user = await authService.register(req.body, req.requestId);
  sendSuccess(res, { user }, 201);
});

export const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body, requestMeta(req));
  setRefreshCookie(res, result.refreshToken);
  sendSuccess(res, { accessToken: result.accessToken, user: result.user });
});

export const refresh = asyncHandler(async (req, res) => {
  const result = await authService.refresh(req.cookies[REFRESH_COOKIE], requestMeta(req));
  setRefreshCookie(res, result.refreshToken);
  sendSuccess(res, { accessToken: result.accessToken, user: result.user });
});

export const logout = asyncHandler(async (req, res) => {
  await authService.logout(req.cookies[REFRESH_COOKIE]);
  res.clearCookie(REFRESH_COOKIE, cookieOptions());
  sendSuccess(res, { loggedOut: true });
});

export const me = asyncHandler(async (req, res) => {
  const user = await authService.me(req.user!.id);
  sendSuccess(res, user);
});
