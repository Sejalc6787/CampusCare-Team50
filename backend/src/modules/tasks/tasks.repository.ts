import type { Prisma, PrismaClient } from '@prisma/client';
import { prisma } from '../../config/prisma';
type Db=PrismaClient|Prisma.TransactionClient;
export const tasksRepository={findById(id:string,db:Db=prisma){return db.task.findUnique({where:{id},include:{department:true,assignee:true,notes:{include:{author:true}},case:{include:{student:{include:{user:true}},coordinator:true,departments:{include:{department:true}}}}}});}};
