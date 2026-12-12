import { Router } from 'express';
import { apiV1Router as healthRouter } from '../modules';
import { authRouter } from '../modules/auth/auth.routes';
import { lookupsRouter } from '../modules/lookups/lookups.routes';
import { casesRouter } from '../modules/cases/cases.routes';
import { tasksRouter } from '../modules/tasks/tasks.routes';
import { notificationsRouter } from '../modules/notifications/notifications.routes';
import { adminRouter } from '../modules/admin/admin.routes';
import { analyticsRouter } from '../modules/analytics/analytics.routes';

export const apiV1Router = Router();
apiV1Router.use(healthRouter);
apiV1Router.use('/auth', authRouter);
apiV1Router.use('/lookups', lookupsRouter);
apiV1Router.use('/cases', casesRouter);
apiV1Router.use('/', tasksRouter);
apiV1Router.use('/notifications', notificationsRouter);
apiV1Router.use('/admin', adminRouter);
apiV1Router.use('/analytics', analyticsRouter);
