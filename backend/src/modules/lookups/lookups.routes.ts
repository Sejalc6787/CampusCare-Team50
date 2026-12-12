import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { departmentsRepository } from '../departments/departments.repository';
import { prisma } from '../../config/prisma';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/apiResponse';

export const lookupsRouter = Router();
lookupsRouter.use(authenticate);

lookupsRouter.get('/support-categories', asyncHandler(async (_req, res) => {
  const items = await prisma.supportCategory.findMany({ where: { isActive: true }, select: { id: true, name: true }, orderBy: { name: 'asc' } });
  sendSuccess(res, items);
}));

lookupsRouter.get('/departments', asyncHandler(async (_req, res) => {
  sendSuccess(res, await departmentsRepository.activeDepartments());
}));
