'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/auth-context';
import { roleHomePath } from '@/lib/format';
import type { UserRole } from '@/types';

export function RouteGuard({
  allowedRoles,
  children,
}: {
  allowedRoles?: UserRole[];
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace('/login');
      return;
    }
    if (allowedRoles && !allowedRoles.includes(user.role)) {
      router.replace(roleHomePath(user.role));
    }
  }, [user, loading, allowedRoles, router]);

  useEffect(() => {
    const verifySessionOnBack = () => {
      if (!loading && !user) {
        router.replace('/login');
      }
    };
    window.addEventListener('pageshow', verifySessionOnBack);
    window.addEventListener('popstate', verifySessionOnBack);
    return () => {
      window.removeEventListener('pageshow', verifySessionOnBack);
      window.removeEventListener('popstate', verifySessionOnBack);
    };
  }, [user, loading, router]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <p className="text-sm text-muted-foreground">Verifying CampusCare session…</p>
        </div>
      </div>
    );
  }

  if (!user) return null;
  if (allowedRoles && !allowedRoles.includes(user.role)) return null;

  return <>{children}</>;
}
