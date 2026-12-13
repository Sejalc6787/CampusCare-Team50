import { RouteGuard } from '@/components/auth/route-guard';
import { AdminUsers } from '@/features/admin/admin-users';

export default function AdminUsersPage() {
  return (
    <RouteGuard allowedRoles={['SUPER_ADMIN']}>
      <AdminUsers />
    </RouteGuard>
  );
}
