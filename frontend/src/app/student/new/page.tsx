import { Suspense } from 'react';
import { RouteGuard } from '@/components/auth/route-guard';
import { NewCaseForm } from '@/features/student/new-case-form';

export default function StudentNewCasePage() {
  return (
    <RouteGuard allowedRoles={['STUDENT']}>
      <Suspense fallback={<div className="p-8 text-center text-sm text-muted-foreground">Loading…</div>}>
        <NewCaseForm />
      </Suspense>
    </RouteGuard>
  );
}
