import type { CorsOptions } from 'cors';
import { env } from './env';

export const appConfig = {
  apiPrefix: '/api/v1',
  serviceName: 'campuscare-backend',
  port: env.PORT,
  nodeEnv: env.NODE_ENV,
  cors: {
    origin: env.FRONTEND_URL,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
  } satisfies CorsOptions,
  cookies: {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
  },
};
