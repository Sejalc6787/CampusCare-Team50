import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { validate } from '../../middleware/validate';
import { casesController } from './cases.controller';
import * as s from './cases.schemas';

export const casesRouter = Router();
casesRouter.use(authenticate);
casesRouter.post(
  '/',
  authorize('STUDENT'),
  validate({ body: s.createCaseSchema }),
  casesController.create,
);
casesRouter.get(
  '/mine',
  authorize('STUDENT'),
  validate({ query: s.mineQuery }),
  casesController.mine,
);
casesRouter.get(
  '/',
  authorize('COORDINATOR', 'SUPER_ADMIN'),
  validate({ query: s.caseListQuery }),
  casesController.list,
);
casesRouter.get('/:id', validate({ params: s.caseIdParams }), casesController.get);
casesRouter.patch(
  '/:id/assign-coordinator',
  authorize('COORDINATOR', 'SUPER_ADMIN'),
  validate({ params: s.caseIdParams, body: s.claimSchema }),
  casesController.claim,
);
casesRouter.post(
  '/:id/reject',
  authorize('COORDINATOR', 'SUPER_ADMIN'),
  validate({ params: s.caseIdParams, body: s.reasonSchema }),
  casesController.reject,
);
casesRouter.post(
  '/:id/request-info',
  authorize('COORDINATOR', 'SUPER_ADMIN'),
  validate({ params: s.caseIdParams, body: s.messageSchema }),
  casesController.requestInfo,
);
casesRouter.post(
  '/:id/updates',
  authorize('COORDINATOR', 'SUPER_ADMIN'),
  validate({ params: s.caseIdParams, body: s.updateSchema }),
  casesController.update,
);
casesRouter.post(
  '/:id/respond',
  authorize('STUDENT'),
  validate({ params: s.caseIdParams, body: s.responseSchema }),
  casesController.respond,
);
casesRouter.post(
  '/:id/departments',
  authorize('COORDINATOR', 'SUPER_ADMIN'),
  validate({ params: s.caseIdParams, body: s.departmentSchema }),
  casesController.addDepartment,
);
casesRouter.delete(
  '/:id/departments/:departmentId',
  authorize('COORDINATOR', 'SUPER_ADMIN'),
  validate({ params: s.departmentParams }),
  casesController.removeDepartment,
);
casesRouter.post(
  '/:id/follow-ups',
  authorize('STUDENT'),
  validate({ params: s.caseIdParams, body: s.followUpSchema }),
  casesController.followUp,
);
casesRouter.post(
  '/:id/escalate',
  authorize('COORDINATOR', 'SUPER_ADMIN'),
  validate({ params: s.caseIdParams, body: s.reasonSchema }),
  casesController.escalate,
);
casesRouter.post(
  '/:id/close',
  authorize('COORDINATOR', 'SUPER_ADMIN'),
  validate({ params: s.caseIdParams, body: s.closeSchema }),
  casesController.close,
);
casesRouter.post(
  '/:id/reopen',
  authorize('COORDINATOR', 'SUPER_ADMIN'),
  validate({ params: s.caseIdParams, body: s.reopenSchema }),
  casesController.reopen,
);
