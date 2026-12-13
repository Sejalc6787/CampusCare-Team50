import { RouteGuard } from '@/components/auth/route-guard';
import { AdminCases } from '@/features/admin/admin-cases';

export default function AdminCasesPage() {
  return (
    <RouteGuard allowedRoles={['SUPER_ADMIN']}>
      <AdminCases />
    </RouteGuard>
  );
}
