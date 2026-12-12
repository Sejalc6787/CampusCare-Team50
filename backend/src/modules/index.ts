import { Router } from 'express';
import { appConfig } from '../config/app.config';
import { prisma, checkDatabaseConnection } from '../config/database';
import { sendSuccess } from '../utils/apiResponse';

export const apiV1Router = Router();

apiV1Router.get('/health', async (_req, res, next) => {
  try {
    const dbConnected = await checkDatabaseConnection();

    sendSuccess(res, {
      status: 'ok',
      service: appConfig.serviceName,
      environment: appConfig.nodeEnv,
      database: dbConnected ? 'connected' : 'disconnected',
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

apiV1Router.get('/ready', async (_req, res, next) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    sendSuccess(res, { status: 'ready' });
  } catch (error) {
    next(error);
  }
});

// Feature module routers will be mounted below in subsequent phases:
// apiV1Router.use('/auth', authRouter);
// apiV1Router.use('/users', usersRouter);
// apiV1Router.use('/students', studentsRouter);
// apiV1Router.use('/departments', departmentsRouter);
// apiV1Router.use('/cases', casesRouter);
// apiV1Router.use('/tasks', tasksRouter);
// apiV1Router.use('/notifications', notificationsRouter);
// apiV1Router.use('/activity', activityRouter);
// apiV1Router.use('/analytics', analyticsRouter);
// apiV1Router.use('/audit-logs', auditLogsRouter);
