import { RouteGuard } from '@/components/auth/route-guard';
import { DepartmentDashboard } from '@/features/department/department-dashboard';

export default function DepartmentPage() {
  return (
    <RouteGuard allowedRoles={['DEPARTMENT_STAFF']}>
      <DepartmentDashboard />
    </RouteGuard>
  );
}
