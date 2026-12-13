import { RouteGuard } from '@/components/auth/route-guard';
import { AdminAuditLogs } from '@/features/admin/admin-audit-logs';

export default function AdminAuditLogsPage() {
  return (
    <RouteGuard allowedRoles={['SUPER_ADMIN']}>
      <AdminAuditLogs />
    </RouteGuard>
  );
}
