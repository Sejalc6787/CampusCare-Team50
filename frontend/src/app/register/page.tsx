import { Suspense } from 'react';
import { RoleAuthPortal } from '@/features/auth/role-auth-portal';

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
          Loading CampusCare Registration…
        </div>
      }
    >
      <RoleAuthPortal initialMode="register" />
    </Suspense>
  );
}
