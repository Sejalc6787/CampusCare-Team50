import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { validate } from '../../middleware/validate';
import { caseIdParams } from '../cases/cases.schemas';
import { tasksController } from './tasks.controller';
import {
  completeSchema,
  createTasksSchema,
  editTaskSchema,
  messageSchema,
  noteSchema,
  reasonSchema,
  statusSchema,
  taskIdParams,
  taskListQuery,
} from './tasks.schemas';

export const tasksRouter = Router();
tasksRouter.use(authenticate);
tasksRouter.post(
  '/cases/:id/tasks',
  authorize('COORDINATOR', 'SUPER_ADMIN'),
  validate({ params: caseIdParams, body: createTasksSchema }),
  tasksController.create,
);
tasksRouter.get(
  '/tasks/mine',
  authorize('DEPARTMENT_STAFF'),
  validate({ query: taskListQuery }),
  tasksController.mine,
);
tasksRouter.get(
  '/tasks/:id',
  authorize('DEPARTMENT_STAFF', 'COORDINATOR', 'SUPER_ADMIN'),
  validate({ params: taskIdParams }),
  tasksController.get,
);
tasksRouter.post(
  '/tasks/:id/claim',
  authorize('DEPARTMENT_STAFF'),
  validate({ params: taskIdParams }),
  tasksController.claim,
);
tasksRouter.patch(
  '/tasks/:id/status',
  authorize('DEPARTMENT_STAFF'),
  validate({ params: taskIdParams, body: statusSchema }),
  tasksController.status,
);
tasksRouter.post(
  '/tasks/:id/complete',
  authorize('DEPARTMENT_STAFF'),
  validate({ params: taskIdParams, body: completeSchema }),
  tasksController.complete,
);
tasksRouter.post(
  '/tasks/:id/notes',
  authorize('DEPARTMENT_STAFF', 'COORDINATOR', 'SUPER_ADMIN'),
  validate({ params: taskIdParams, body: noteSchema }),
  tasksController.note,
);
tasksRouter.patch(
  '/tasks/:id',
  authorize('COORDINATOR', 'SUPER_ADMIN'),
  validate({ params: taskIdParams, body: editTaskSchema }),
  tasksController.edit,
);
for (const action of ['cancel', 'waive', 'reopen']) {
  tasksRouter.post(
    `/tasks/:id/${action}`,
    authorize('COORDINATOR', 'SUPER_ADMIN'),
    validate({ params: taskIdParams, body: reasonSchema }),
    tasksController.action(action),
  );
}
tasksRouter.post(
  '/tasks/:id/respond',
  authorize('COORDINATOR', 'SUPER_ADMIN'),
  validate({ params: taskIdParams, body: messageSchema }),
  tasksController.action('respond'),
);
