import bcrypt from 'bcryptjs';
import { PrismaClient, Prisma, Audience, CaseStatus, MessageType, NoteVisibility, Priority, TaskStatus, UserRole, CoordinatorScopeType } from '@prisma/client';
import { env } from '../src/config/env';

const prisma = new PrismaClient();
type SeedClient = PrismaClient | Prisma.TransactionClient;
const passwordHash = bcrypt.hashSync('Password@123', env.BCRYPT_COST);
const ids = {
  departments: ['10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000004','10000000-0000-4000-8000-000000000005'],
  admin: '20000000-0000-4000-8000-000000000001', coordinator: '20000000-0000-4000-8000-000000000002', coordinator2: '20000000-0000-4000-8000-000000000003',
  students: ['20000000-0000-4000-8000-000000000020','20000000-0000-4000-8000-000000000021','20000000-0000-4000-8000-000000000022'],
  staff: ['20000000-0000-4000-8000-000000000010','20000000-0000-4000-8000-000000000011','20000000-0000-4000-8000-000000000012','20000000-0000-4000-8000-000000000013','20000000-0000-4000-8000-000000000014','20000000-0000-4000-8000-000000000015'],
  cases: ['30000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000003'],
  tasks: ['40000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000002','40000000-0000-4000-8000-000000000003'],
  categories: ['50000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000002','50000000-0000-4000-8000-000000000003','50000000-0000-4000-8000-000000000004','50000000-0000-4000-8000-000000000005','50000000-0000-4000-8000-000000000006'],
};
const departments = [
  ['ACAD','Academic Support',false],['COUNS','Counselling and Wellbeing',true],['FIN','Financial Assistance',false],['CAREER','Career Guidance',false],['WELF','Student Welfare',false],
] as const;
const categoryNames = ['Academic','Financial','Wellbeing','Career','Welfare','Other'];

export async function seedBase(db: SeedClient = prisma) {
  for (const [index,[code,name,isSensitive]] of departments.entries()) await db.department.upsert({ where:{code}, update:{name,isSensitive,isActive:true}, create:{id:ids.departments[index],code,name,isSensitive} });
  const users = [
    [ids.admin,'admin@campuscare.test','Super','Admin',UserRole.SUPER_ADMIN], [ids.coordinator,'priya@campuscare.test','Priya','Sharma',UserRole.COORDINATOR], [ids.coordinator2,'rohan@campuscare.test','Rohan','Mehta',UserRole.COORDINATOR],
    ...ids.staff.map((id,index)=>[id,['academic@','counselling@','finance@','career@','welfare@','academic2@'][index]+'campuscare.test',['Aarav','Meera','Kabir','Isha','Dev','Nisha'][index],'Staff',UserRole.DEPARTMENT_STAFF] as const),
    ...ids.students.map((id,index)=>[id,['rahul@','ananya@','karan@'][index]+'campuscare.test',['Rahul','Ananya','Karan'][index],'Student',UserRole.STUDENT] as const),
  ] as const;
  for (const [id,email,firstName,lastName,role] of users) await db.user.upsert({where:{email},update:{firstName,lastName,role,passwordHash,isActive:true},create:{id,email,firstName,lastName,role,passwordHash}});
  for (let i=0;i<ids.students.length;i++) await db.student.upsert({where:{userId:ids.students[i]},update:{studentNumber:`DEMO-${i+1}`},create:{userId:ids.students[i],studentNumber:`DEMO-${i+1}`}});
  for (let i=0;i<ids.staff.length;i++) await db.departmentMember.upsert({where:{userId_departmentId:{userId:ids.staff[i],departmentId:ids.departments[i===5?0:i]}},update:{isActive:true},create:{userId:ids.staff[i],departmentId:ids.departments[i===5?0:i]}});
  for (const id of [ids.coordinator,ids.coordinator2]) await db.coordinatorScope.upsert({where:{id:`60000000-0000-4000-8000-${id.slice(-12)}`},update:{scopeType:CoordinatorScopeType.UNIVERSITY},create:{id:`60000000-0000-4000-8000-${id.slice(-12)}`,userId:id,scopeType:CoordinatorScopeType.UNIVERSITY}});
  for (const [index,name] of categoryNames.entries()) await db.supportCategory.upsert({where:{name},update:{isActive:true},create:{id:ids.categories[index],name}});
}

export async function seedSampleCases(db: SeedClient = prisma) {
  const students = await Promise.all(ids.students.map(async (userId) => {
    const profile = await db.student.findUnique({ where: { userId }, select: { id: true } });
    if (!profile) throw new Error(`Missing student profile for seeded user ${userId}`);
    return profile.id;
  }));
  const cases = [
    {id:ids.cases[0],studentId:students[0],summary:'Help planning an academic support pathway',status:CaseStatus.SUBMITTED,priority:Priority.NORMAL},
    {id:ids.cases[1],studentId:students[1],coordinatorId:ids.coordinator,summary:'Support with study and financial planning',status:CaseStatus.IN_PROGRESS,priority:Priority.HIGH},
    {id:ids.cases[2],studentId:students[2],coordinatorId:ids.coordinator2,summary:'Career guidance and welfare check-in',status:CaseStatus.CLOSED,priority:Priority.NORMAL,closingSummary:'The student received the requested guidance and follow-up resources.'},
  ];
  for (const [index,data] of cases.entries()) {
    await db.case.upsert({where:{id:data.id},update:data,create:{...data,consent:true}});
    await db.activityLog.upsert({where:{id:`70000000-0000-4000-8000-00000000000${index+1}`},update:{eventType:'DEMO_CASE_CREATED'},create:{id:`70000000-0000-4000-8000-00000000000${index+1}`,caseId:data.id,actorId:data.coordinatorId??null,eventType:'DEMO_CASE_CREATED',audience:Audience.STUDENT,metadata:{seeded:true}}});
  }
  const taskData = [
    {departmentId:ids.departments[0],title:'Agree an academic support plan',status:TaskStatus.IN_PROGRESS,assigneeId:ids.staff[0]},
    {departmentId:ids.departments[2],title:'Review financial support options',status:TaskStatus.ASSIGNED,assigneeId:ids.staff[2]},
    {departmentId:ids.departments[3],title:'Share career planning resources',status:TaskStatus.PENDING,assigneeId:null},
  ];
  for (let i=0;i<taskData.length;i++) {
    const id=ids.tasks[i], task=taskData[i];
    await db.caseDepartment.upsert({where:{caseId_departmentId:{caseId:ids.cases[1],departmentId:task.departmentId}},update:{},create:{caseId:ids.cases[1],departmentId:task.departmentId}});
    await db.task.upsert({where:{id},update:{...task,caseId:ids.cases[1],priority:Priority.NORMAL},create:{id,...task,caseId:ids.cases[1],priority:Priority.NORMAL}});
    await db.taskNote.upsert({where:{id:`80000000-0000-4000-8000-00000000000${i+1}`},update:{content:'Initial demo coordination note.'},create:{id:`80000000-0000-4000-8000-00000000000${i+1}`,caseId:ids.cases[1],taskId:id,authorId:ids.coordinator,content:'Initial demo coordination note.',visibility:NoteVisibility.CASE_TEAM_INTERNAL}});
  }
  await db.caseMessage.upsert({where:{id:'90000000-0000-4000-8000-000000000001'},update:{body:'We are coordinating your support plan.'},create:{id:'90000000-0000-4000-8000-000000000001',caseId:ids.cases[1],senderId:ids.coordinator,messageType:MessageType.UPDATE,body:'We are coordinating your support plan.'}});
}

async function main() {
  await prisma.$transaction(async (tx) => {
    await seedBase(tx);
    await seedSampleCases(tx);
  }, { maxWait: 10000, timeout: 60000 });
}
if (require.main === module) main().catch((error: unknown)=>{console.error('Seed failed:',error);process.exitCode=1;}).finally(()=>prisma.$disconnect());
