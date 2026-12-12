import { Router } from 'express';
import { prisma } from '../../config/prisma';
import { authenticate } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { scopeService } from '../../services/scope.service';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/apiResponse';

export const analyticsRouter = Router();
analyticsRouter.use(authenticate, authorize('COORDINATOR'));
analyticsRouter.get('/coordinator-kpis', asyncHandler(async(req,res)=>{
 const scope=await scopeService.departmentIds(req.user!.id);const scopeWhere=scope.university?{}:{OR:[{coordinatorId:req.user!.id},{departments:{some:{departmentId:{in:scope.departmentIds}}}}]};const cases=await prisma.case.findMany({where:scopeWhere,select:{id:true,status:true,coordinatorId:true}});const ids=cases.map(c=>c.id);const count=(statuses:string[])=>cases.filter(c=>statuses.includes(c.status)).length;const now=new Date();const overdue=await prisma.task.count({where:{caseId:{in:ids},dueAt:{lt:now},status:{notIn:['COMPLETED','CANCELLED','WAIVED']}}});sendSuccess(res,{unassigned:cases.filter(c=>!c.coordinatorId).length,inReview:count(['SUBMITTED','UNDER_REVIEW']),active:count(['ASSIGNED','IN_PROGRESS','WAITING_FOR_DEPARTMENT','REOPENED']),waiting:count(['WAITING_FOR_STUDENT']),overdue,readyToClose:count(['READY_TO_CLOSE'])});
}));
