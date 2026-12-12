import { Router } from 'express';
import { apiV1Router as healthRouter } from '../modules';
import { authRouter } from '../modules/auth/auth.routes';
import { lookupsRouter } from '../modules/lookups/lookups.routes';

export const apiV1Router = Router();
apiV1Router.use(healthRouter);
apiV1Router.use('/auth', authRouter);
apiV1Router.use('/lookups', lookupsRouter);
