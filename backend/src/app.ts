import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import { randomUUID } from 'crypto';
import { appConfig } from './config/app.config';
import { errorHandler } from './middleware/errorHandler';
import { notFoundHandler } from './middleware/notFound';
import { apiV1Router } from './routes';

export function createApp(): express.Express {
  const app = express();

  // Security headers and cross-origin configuration
  app.use(helmet());
  app.use(cors(appConfig.cors));
  app.use(pinoHttp({
    level: process.env.LOG_LEVEL ?? 'info',
    serializers: {
      req: (req) => ({ id: req.id, method: req.method, url: req.url.split('?')[0] }),
      res: (res) => ({ statusCode: res.statusCode }),
    },
    genReqId: (req, res) => {
      const supplied = req.headers['x-request-id'];
      const requestId = typeof supplied === 'string' && /^[A-Za-z0-9._:-]{1,128}$/.test(supplied) ? supplied : randomUUID();
      res.setHeader('X-Request-Id', requestId);
      return requestId;
    },
    redact: ['req.headers.authorization', 'req.headers.cookie'],
  }));
  app.use((req, _res, next) => {
    req.requestId = String((req as express.Request & { id?: string }).id ?? randomUUID());
    next();
  });

  // Request parsing middleware
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  // Versioned REST API routes
  app.use(appConfig.apiPrefix, apiV1Router);

  // Unknown route & centralized error handling
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export const app = createApp();
