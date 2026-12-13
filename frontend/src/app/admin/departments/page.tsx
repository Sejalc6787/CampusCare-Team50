import { RouteGuard } from '@/components/auth/route-guard';
import { AdminDepartments } from '@/features/admin/admin-departments';

export default function AdminDepartmentsPage() {
  return (
    <RouteGuard allowedRoles={['SUPER_ADMIN']}>
      <AdminDepartments />
    </RouteGuard>
  );
}
