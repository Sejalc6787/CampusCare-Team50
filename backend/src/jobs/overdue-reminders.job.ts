import { prisma } from '../config/prisma';
import { createForUsers } from '../modules/notifications/notifications.service';

export async function runOverdueReminders(now = new Date()) {
  const tasks = await prisma.task.findMany({ where: { dueAt: { lt: now }, status: { notIn: ['COMPLETED','CANCELLED','WAIVED'] }, case: { status: { notIn: ['CLOSED','REJECTED'] } } }, include: { department: { include: { members: { where: { isActive: true, user: { isActive: true } }, select: { userId: true } } } }, case: { select: { id: true, caseNumber: true, coordinatorId: true } } } });
  const since = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  let created = 0;
  for (const task of tasks) {
    const recipients = task.assigneeId ? [task.assigneeId] : task.department.members.map((member) => member.userId);
    if (task.case.coordinatorId) recipients.push(task.case.coordinatorId);
    const existing = await prisma.notification.findMany({ where: { taskId: task.id, recipientId: { in: recipients }, type: 'TASK_OVERDUE', createdAt: { gte: since } }, select: { recipientId: true } });
    const already = new Set(existing.map((row) => row.recipientId));
    const missing = recipients.filter((id) => !already.has(id));
    if (missing.length) {
      await prisma.$transaction((tx) => createForUsers(tx, missing, { caseId: task.case.id, taskId: task.id, type: 'TASK_OVERDUE', title: 'Task overdue', body: `${task.taskNumber} for ${task.department.name} is overdue.` }));
      created += missing.length;
    }
  }
  return { created };
}
