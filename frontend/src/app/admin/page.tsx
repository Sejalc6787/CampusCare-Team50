import { RouteGuard } from '@/components/auth/route-guard';
import { AdminOverview } from '@/features/admin/admin-overview';

export default function AdminPage() {
  return (
    <RouteGuard allowedRoles={['SUPER_ADMIN']}>
      <AdminOverview />
    </RouteGuard>
  );
}
