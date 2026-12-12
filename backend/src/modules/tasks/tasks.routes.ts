import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { validate } from '../../middleware/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/apiResponse';
import { completeSchema, createTasksSchema, editTaskSchema, messageSchema, noteSchema, reasonSchema, statusSchema, taskIdParams, taskListQuery } from './tasks.schemas';
import { tasksService } from './tasks.service';
import { caseIdParams } from '../cases/cases.schemas';

export const tasksRouter = Router();
tasksRouter.use(authenticate);
const ctx = (req: { requestId: string }) => req.requestId;
tasksRouter.post('/cases/:id/tasks', authorize('COORDINATOR', 'SUPER_ADMIN'), validate({ params: caseIdParams, body: createTasksSchema }), asyncHandler(async (req, res) => sendSuccess(res, await tasksService.create(req.user, req.params.id, req.body, ctx(req)), 201)));
tasksRouter.get('/tasks/mine', authorize('DEPARTMENT_STAFF'), validate({ query: taskListQuery }), asyncHandler(async (req, res) => sendSuccess(res, await tasksService.listMine(req.user, req.query))));
tasksRouter.get('/tasks/:id', authorize('DEPARTMENT_STAFF', 'COORDINATOR', 'SUPER_ADMIN'), validate({ params: taskIdParams }), asyncHandler(async (req, res) => sendSuccess(res, await tasksService.get(req.user, req.params.id))));
tasksRouter.post('/tasks/:id/claim', authorize('DEPARTMENT_STAFF'), validate({ params: taskIdParams }), asyncHandler(async (req, res) => sendSuccess(res, await tasksService.act(req.user, req.params.id, 'claim', {}, ctx(req)))));
tasksRouter.patch('/tasks/:id/status', authorize('DEPARTMENT_STAFF'), validate({ params: taskIdParams, body: statusSchema }), asyncHandler(async (req, res) => sendSuccess(res, await tasksService.act(req.user, req.params.id, 'status', req.body, ctx(req)))));
tasksRouter.post('/tasks/:id/complete', authorize('DEPARTMENT_STAFF'), validate({ params: taskIdParams, body: completeSchema }), asyncHandler(async (req, res) => sendSuccess(res, await tasksService.act(req.user, req.params.id, 'complete', req.body, ctx(req)))));
tasksRouter.post('/tasks/:id/notes', authorize('DEPARTMENT_STAFF', 'COORDINATOR', 'SUPER_ADMIN'), validate({ params: taskIdParams, body: noteSchema }), asyncHandler(async (req, res) => sendSuccess(res, await tasksService.act(req.user, req.params.id, 'note', req.body, ctx(req)), 201)));
tasksRouter.patch('/tasks/:id', authorize('COORDINATOR', 'SUPER_ADMIN'), validate({ params: taskIdParams, body: editTaskSchema }), asyncHandler(async (req, res) => sendSuccess(res, await tasksService.act(req.user, req.params.id, 'edit', req.body, ctx(req)))));
for (const action of ['cancel', 'waive', 'reopen']) {
  tasksRouter.post(`/tasks/:id/${action}`, authorize('COORDINATOR', 'SUPER_ADMIN'), validate({ params: taskIdParams, body: reasonSchema }), asyncHandler(async (req, res) => sendSuccess(res, await tasksService.act(req.user, req.params.id, action, req.body, ctx(req)))));
}
tasksRouter.post('/tasks/:id/respond', authorize('COORDINATOR', 'SUPER_ADMIN'), validate({ params: taskIdParams, body: messageSchema }), asyncHandler(async (req, res) => sendSuccess(res, await tasksService.act(req.user, req.params.id, 'respond', req.body, ctx(req)))));
