import { PrismaClient } from '@prisma/client';
import { seedBase, seedSampleCases } from './seed';

const prisma = new PrismaClient();
async function main() {
  await prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe('TRUNCATE TABLE case_messages, task_notes, follow_ups, activity_logs, notifications, audit_logs, tasks, case_departments, case_categories, cases RESTART IDENTITY CASCADE');
    await tx.$executeRawUnsafe('ALTER SEQUENCE case_number_seq RESTART WITH 1001');
    await tx.$executeRawUnsafe('ALTER SEQUENCE task_number_seq RESTART WITH 101');
    await seedBase(tx);
    await seedSampleCases(tx);
  }, { maxWait: 10000, timeout: 60000 });
}
main().catch((error: unknown)=>{console.error('Demo reset failed:',error);process.exitCode=1;}).finally(()=>prisma.$disconnect());
