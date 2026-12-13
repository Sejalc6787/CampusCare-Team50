import { RouteGuard } from '@/components/auth/route-guard';
import { AdminCaseDetail } from '@/features/admin/admin-case-detail';

export default async function AdminCaseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <RouteGuard allowedRoles={['SUPER_ADMIN']}>
      <AdminCaseDetail caseId={id} />
    </RouteGuard>
  );
}
