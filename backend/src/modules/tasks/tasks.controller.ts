import type { Request, RequestHandler } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/apiResponse';
import { tasksService } from './tasks.service';

const controller = (
  run: (req: Request, res: Parameters<RequestHandler>[1]) => Promise<unknown>,
): RequestHandler => asyncHandler(async (req, res) => run(req, res));
const requestId = (req: Request) => req.requestId;

export const tasksController = {
  create: controller(async (req, res) =>
    sendSuccess(
      res,
      await tasksService.create(req.user, req.params.id, req.body, requestId(req)),
      201,
    ),
  ),
  mine: controller(async (req, res) =>
    sendSuccess(res, await tasksService.listMine(req.user, req.query)),
  ),
  get: controller(async (req, res) =>
    sendSuccess(res, await tasksService.get(req.user, req.params.id)),
  ),
  claim: controller(async (req, res) =>
    sendSuccess(res, await tasksService.act(req.user, req.params.id, 'claim', {}, requestId(req))),
  ),
  status: controller(async (req, res) =>
    sendSuccess(
      res,
      await tasksService.act(req.user, req.params.id, 'status', req.body, requestId(req)),
    ),
  ),
  complete: controller(async (req, res) =>
    sendSuccess(
      res,
      await tasksService.act(req.user, req.params.id, 'complete', req.body, requestId(req)),
    ),
  ),
  note: controller(async (req, res) =>
    sendSuccess(
      res,
      await tasksService.act(req.user, req.params.id, 'note', req.body, requestId(req)),
      201,
    ),
  ),
  edit: controller(async (req, res) =>
    sendSuccess(
      res,
      await tasksService.act(req.user, req.params.id, 'edit', req.body, requestId(req)),
    ),
  ),
  action: (action: string): RequestHandler =>
    controller(async (req, res) =>
      sendSuccess(
        res,
        await tasksService.act(req.user, req.params.id, action, req.body, requestId(req)),
      ),
    ),
};
