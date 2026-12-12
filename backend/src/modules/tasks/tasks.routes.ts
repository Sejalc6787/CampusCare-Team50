import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { validate } from '../../middleware/validate';
import { caseIdParams } from '../cases/cases.schemas';
import { tasksController } from './tasks.controller';
import { asyncHandler } from '../../utils/asyncHandler';
import { prisma } from '../../config/prisma';
import { sendSuccess } from '../../utils/apiResponse';
import { TaskStatus } from '@prisma/client';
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
tasksRouter.get('/tasks/stats', authorize('DEPARTMENT_STAFF'), asyncHandler(async(req,res)=>{
  const memberships=await prisma.departmentMember.findMany({where:{userId:req.user!.id,isActive:true,department:{isActive:true}},select:{departmentId:true}});
  const departmentIds=memberships.map(x=>x.departmentId);const now=new Date();const base={departmentId:{in:departmentIds},status:{notIn:[TaskStatus.COMPLETED,TaskStatus.CANCELLED,TaskStatus.WAIVED]}};
  const [assignedToMe,unassigned,inProgress,overdue]=await Promise.all([
    prisma.task.count({where:{...base,assigneeId:req.user!.id}}),prisma.task.count({where:{...base,assigneeId:null}}),
    prisma.task.count({where:{...base,status:'IN_PROGRESS'}}),prisma.task.count({where:{...base,dueAt:{lt:now}}}),
  ]);sendSuccess(res,{assignedToMe,unassigned,inProgress,overdue});
}));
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
