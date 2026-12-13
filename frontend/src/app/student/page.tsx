import { RouteGuard } from '@/components/auth/route-guard';
import { StudentDashboard } from '@/features/student/student-dashboard';

export default function StudentPage() {
  return (
    <RouteGuard allowedRoles={['STUDENT']}>
      <StudentDashboard />
    </RouteGuard>
  );
}
