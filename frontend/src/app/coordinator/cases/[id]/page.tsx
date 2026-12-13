import { RouteGuard } from '@/components/auth/route-guard';
import { CoordinatorCaseDetail } from '@/features/coordinator/coordinator-case-detail';

export default async function CoordinatorCaseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <RouteGuard allowedRoles={['COORDINATOR', 'SUPER_ADMIN']}>
      <CoordinatorCaseDetail caseId={id} />
    </RouteGuard>
  );
}
