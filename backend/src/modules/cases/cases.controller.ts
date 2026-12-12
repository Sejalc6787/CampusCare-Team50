import type { Request, RequestHandler } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/apiResponse';
import { casesService } from './cases.service';

const controller = (
  run: (req: Request, res: Parameters<RequestHandler>[1]) => Promise<unknown>,
): RequestHandler => asyncHandler(async (req, res) => run(req, res));
const actor = (req: Request) => req.user!;
const context = (req: Request) => ({ requestId: req.requestId });

export const casesController = {
  create: controller(async (req, res) =>
    sendSuccess(res, await casesService.create(actor(req), req.body, req.requestId), 201),
  ),
  mine: controller(async (req, res) =>
    sendSuccess(res, await casesService.mine(actor(req), req.query)),
  ),
  list: controller(async (req, res) =>
    sendSuccess(res, await casesService.list(actor(req), req.query)),
  ),
  get: controller(async (req, res) =>
    sendSuccess(res, await casesService.get(actor(req), req.params.id)),
  ),
  claim: controller(async (req, res) =>
    sendSuccess(
      res,
      await casesService.claim(actor(req), req.params.id, req.body.coordinatorId, context(req)),
    ),
  ),
  reject: controller(async (req, res) =>
    sendSuccess(
      res,
      await casesService.action(actor(req), req.params.id, 'reject', req.body, context(req)),
    ),
  ),
  requestInfo: controller(async (req, res) =>
    sendSuccess(
      res,
      await casesService.action(actor(req), req.params.id, 'request-info', req.body, context(req)),
    ),
  ),
  update: controller(async (req, res) =>
    sendSuccess(
      res,
      await casesService.action(actor(req), req.params.id, 'updates', req.body, context(req)),
    ),
  ),
  respond: controller(async (req, res) =>
    sendSuccess(
      res,
      await casesService.action(actor(req), req.params.id, 'respond', req.body, context(req)),
    ),
  ),
  addDepartment: controller(async (req, res) =>
    sendSuccess(
      res,
      await casesService.action(
        actor(req),
        req.params.id,
        'add-department',
        req.body,
        context(req),
      ),
    ),
  ),
  removeDepartment: controller(async (req, res) =>
    sendSuccess(
      res,
      await casesService.action(
        actor(req),
        req.params.id,
        'remove-department',
        req.params,
        context(req),
      ),
    ),
  ),
  followUp: controller(async (req, res) =>
    sendSuccess(
      res,
      await casesService.createFollowUp(actor(req), req.params.id, req.body.message),
      201,
    ),
  ),
  escalate: controller(async (req, res) =>
    sendSuccess(
      res,
      await casesService.levelAction(actor(req), req.params.id, 'escalate', req.body, context(req)),
    ),
  ),
  close: controller(async (req, res) =>
    sendSuccess(
      res,
      await casesService.levelAction(actor(req), req.params.id, 'close', req.body, context(req)),
    ),
  ),
  reopen: controller(async (req, res) =>
    sendSuccess(
      res,
      await casesService.levelAction(actor(req), req.params.id, 'reopen', req.body, context(req)),
    ),
  ),
};
