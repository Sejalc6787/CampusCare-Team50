'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Building2,
  KeyRound,
  LogOut,
  Mail,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/context/auth-context';
import { formatEnumLabel, roleHomePath, roleLabel } from '@/lib/format';
import { lookupsService } from '@/services/lookups.service';
import type { LookupOption } from '@/types';

export function ProfileView() {
  const { user, logout, refreshUser } = useAuth();
  const [departments, setDepartments] = useState<LookupOption[]>([]);

  useEffect(() => {
    void refreshUser();
    if (user?.departmentIds.length) {
      void lookupsService
        .getDepartments()
        .then(setDepartments)
        .catch(() => {});
    }
  }, [refreshUser, user?.departmentIds.length]);

  if (!user) return null;

  const initials = user.name
    .split(' ')
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const myDepartments = departments.filter((d) => user.departmentIds.includes(d.id));

  return (
    <AppShell
      title="Profile & Account Settings"
      subtitle="View your verified campus identity, role permissions, and session security"
      actions={
        <Button asChild variant="outline" size="sm">
          <Link href={roleHomePath(user.role)}>Back to Dashboard</Link>
        </Button>
      }
    >
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Identity Header Card */}
        <Card className="overflow-hidden">
          <div className="h-24 bg-gradient-to-r from-primary via-blue-600 to-sky-500" />
          <CardContent className="-mt-10 pb-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex items-end gap-4">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border-4 border-card bg-primary text-2xl font-bold text-primary-foreground shadow-md">
                  {initials}
                </div>
                <div className="pt-2">
                  <h2 className="text-xl font-bold text-foreground">{user.name}</h2>
                  <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <Mail className="h-3.5 w-3.5" />
                    {user.email}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="default" className="px-3 py-1">
                  {roleLabel(user.role)}
                </Badge>
                <Badge variant="secondary" className="gap-1 px-3 py-1">
                  <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                  Active Account
                </Badge>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-6 md:grid-cols-2">
          {/* Role & Access Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldCheck className="h-4 w-4 text-primary" />
                Role &amp; Verified Permissions
              </CardTitle>
              <CardDescription>
                Permissions are enforced server-side on every CampusCare API request.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Assigned Role
                </p>
                <p className="mt-1 text-sm font-semibold text-foreground">{roleLabel(user.role)}</p>
              </div>

              {user.role === 'DEPARTMENT_STAFF' && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Department Memberships
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {myDepartments.length > 0 ? (
                      myDepartments.map((dept) => (
                        <Badge key={dept.id} variant="outline" className="gap-1">
                          <Building2 className="h-3 w-3 text-primary" />
                          {dept.name}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        {user.departmentIds.length} department(s) assigned
                      </span>
                    )}
                  </div>
                </div>
              )}

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Granted Capabilities
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {user.permissions.map((perm) => (
                    <Badge key={perm} variant="secondary" className="text-[11px]">
                      {formatEnumLabel(perm)}
                    </Badge>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Security & Password Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <KeyRound className="h-4 w-4 text-primary" />
                Account Security &amp; Session
              </CardTitle>
              <CardDescription>
                Your session uses short-lived JWT access tokens and rotating HttpOnly refresh
                cookies.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Alert variant="default">
                Self-service password changes are managed through your CampusCare administrator.
                Contact a Super Admin if your credentials need to be rotated.
              </Alert>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/30 p-3.5">
                <div>
                  <p className="text-sm font-medium text-foreground">Current Session</p>
                  <p className="text-xs text-muted-foreground">
                    Signing out immediately revokes your refresh cookie.
                  </p>
                </div>
                <Button type="button" variant="destructive" size="sm" onClick={() => void logout()}>
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
