import { RouteGuard } from '@/components/auth/route-guard';
import { StudentCaseDetail } from '@/features/student/student-case-detail';

export default async function StudentCaseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <RouteGuard allowedRoles={['STUDENT']}>
      <StudentCaseDetail caseId={id} />
    </RouteGuard>
  );
}
