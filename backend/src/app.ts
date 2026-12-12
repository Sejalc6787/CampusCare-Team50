import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { appConfig } from './config/app.config';
import { errorHandler } from './middleware/errorHandler';
import { notFoundHandler } from './middleware/notFound';
import { apiV1Router } from './modules';

export function createApp(): express.Express {
  const app = express();

  // Security headers and cross-origin configuration
  app.use(helmet());
  app.use(cors(appConfig.cors));

  // Request parsing middleware
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());

  // Versioned REST API routes
  app.use(appConfig.apiPrefix, apiV1Router);

  // Unknown route & centralized error handling
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export const app = createApp();
