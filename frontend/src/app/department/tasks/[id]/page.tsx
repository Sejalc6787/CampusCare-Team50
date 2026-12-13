import { RouteGuard } from '@/components/auth/route-guard';
import { DepartmentTaskDetail } from '@/features/department/department-task-detail';

export default async function DepartmentTaskDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <RouteGuard allowedRoles={['DEPARTMENT_STAFF', 'SUPER_ADMIN']}>
      <DepartmentTaskDetail taskId={id} />
    </RouteGuard>
  );
}
