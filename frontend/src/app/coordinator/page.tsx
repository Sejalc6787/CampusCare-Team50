import { RouteGuard } from '@/components/auth/route-guard';
import { CoordinatorDashboard } from '@/features/coordinator/coordinator-dashboard';

export default function CoordinatorPage() {
  return (
    <RouteGuard allowedRoles={['COORDINATOR', 'SUPER_ADMIN']}>
      <CoordinatorDashboard />
    </RouteGuard>
  );
}
