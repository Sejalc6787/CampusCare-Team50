'use client';

import Link from 'next/link';
import { ArrowRight, Building2, FolderKanban, GraduationCap, ShieldCheck } from 'lucide-react';
import { ApiHealthStatus } from '@/components/api-health-status';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/context/auth-context';
import { roleHomePath, roleLabel } from '@/lib/format';

const PORTALS = [
  {
    role: 'STUDENT',
    name: 'Student Portal',
    icon: GraduationCap,
    summary:
      'Submit a unified support request once, message your coordinator, and track cross-department progress without repeating your story.',
  },
  {
    role: 'COORDINATOR',
    name: 'Coordinator Workbench',
    icon: FolderKanban,
    summary:
      'Review incoming student cases, own the full support journey, dispatch department tasks, and coordinate resolution.',
  },
  {
    role: 'DEPARTMENT_STAFF',
    name: 'Department Queue',
    icon: Building2,
    summary:
      'Claim and complete department-scoped tasks with visibility into shared case context while protecting sensitive records.',
  },
  {
    role: 'SUPER_ADMIN',
    name: 'Super Admin Console',
    icon: ShieldCheck,
    summary:
      'Manage departments, staff memberships, coordinator scopes, operational metrics, and university-wide audit logs.',
  },
] as const;

export default function HomePage() {
  const { user, loading } = useAuth();

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
              CC
            </div>
            <span className="text-base font-bold tracking-tight">CampusCare</span>
          </div>

          <div className="flex items-center gap-2">
            {!loading && user ? (
              <Button asChild size="sm">
                <Link href={roleHomePath(user.role)}>
                  Open {roleLabel(user.role)} Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="ghost" size="sm">
                  <Link href="/login">Sign In</Link>
                </Button>
                <Button asChild size="sm">
                  <Link href="/register">Student Registration</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-12 sm:px-6 sm:py-16">
        <section className="space-y-5">
          <Badge variant="secondary">Track 03 · Joined-Up Case Management</Badge>
          <h1 className="max-w-3xl text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
            Unified Campus Support, Coordinated Around Every Student
          </h1>
          <p className="max-w-2xl text-base text-muted-foreground sm:text-lg">
            One parent case per student support journey, coordinated across Academic, Financial,
            Career, Welfare, and Counselling teams with strict role-based privacy boundaries.
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            {!loading && user ? (
              <Button asChild size="lg">
                <Link href={roleHomePath(user.role)}>
                  Go to My Workspace
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild size="lg">
                  <Link href="/login">
                    Sign In to CampusCare
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild variant="outline" size="lg">
                  <Link href="/register">Create Student Account</Link>
                </Button>
              </>
            )}
          </div>
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          {PORTALS.map((portal) => {
            const Icon = portal.icon;
            return (
              <Link key={portal.name} href={`/login?role=${portal.role}`} className="group block">
                <Card className="h-full transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md">
                  <CardHeader className="flex flex-row items-start gap-3 space-y-0">
                    <div className="rounded-lg bg-accent p-2.5 text-accent-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <CardTitle className="text-base">{portal.name}</CardTitle>
                      <CardDescription className="mt-1.5 leading-relaxed">
                        {portal.summary}
                      </CardDescription>
                    </div>
                  </CardHeader>
                </Card>
              </Link>
            );
          })}
        </section>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">System Connectivity</CardTitle>
            <CardDescription>
              Live health status of the CampusCare REST API and PostgreSQL database.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ApiHealthStatus />
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
