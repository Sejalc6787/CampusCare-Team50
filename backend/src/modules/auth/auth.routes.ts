import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { authenticate } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';
import { AppError } from '../../utils/AppError';
import * as controller from './auth.controller';
import { loginSchema, registerSchema } from './auth.schemas';

const rateLimitHandler = (_req: unknown, _res: unknown, next: (error: Error) => void) => next(new AppError('Too many attempts. Try again later.', 429, 'RATE_LIMITED'));
const createAuthLimit = (max: number) => rateLimit({ windowMs: 15 * 60 * 1000, limit: max, standardHeaders: true, legacyHeaders: false, handler: rateLimitHandler });

export const authRouter = Router();
authRouter.post('/register', createAuthLimit(10), validate({ body: registerSchema }), controller.register);
authRouter.post('/login', createAuthLimit(10), validate({ body: loginSchema }), controller.login);
authRouter.post('/refresh', createAuthLimit(30), controller.refresh);
authRouter.post('/logout', controller.logout);
authRouter.get('/me', authenticate, controller.me);
