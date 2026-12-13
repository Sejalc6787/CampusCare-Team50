'use client';

import Link from 'next/link';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  FolderKanban,
  GraduationCap,
  LogOut,
  Phone,
  ShieldCheck,
  UserCircle2,
} from 'lucide-react';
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
    role: 'DEPARTMENT_STAFF',
    name: 'Department Queue',
    icon: Building2,
    summary:
      'Claim and complete department-scoped tasks with visibility into shared case context while protecting sensitive records.',
  },
  {
    role: 'COORDINATOR',
    name: 'Coordinator Workbench',
    icon: FolderKanban,
    summary:
      'Review incoming student cases, own the full support journey, dispatch department tasks, and coordinate resolution.',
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
  const { user, loading, logout } = useAuth();

  return (
    <div className="min-h-screen bg-gradient-to-b from-sky-50 via-background to-background">
      {/* Top Helpdesk Strip */}
      <div className="border-b bg-white/80 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-2 text-xs text-muted-foreground sm:px-6">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-2.5 py-0.5 font-medium text-primary">
            <Phone className="h-3 w-3" />
            CampusCare Support · Track 03 Joined-Up Case Management
          </span>
          <span className="hidden sm:inline">Role-Based · Privacy-First · Single Parent Case</span>
        </div>
      </div>

      {/* Main Header Navbar */}
      <header className="sticky top-0 z-30 border-b bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <p className="text-base font-bold leading-none tracking-tight text-foreground">
                CampusCare
              </p>
              <p className="text-[11px] text-muted-foreground">Centralized Support Platform</p>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium text-muted-foreground md:flex">
            <a href="#portals" className="transition-colors hover:text-primary">
              Role Portals
            </a>
            <a href="#workflow" className="transition-colors hover:text-primary">
              How It Works
            </a>
            <a href="#status" className="transition-colors hover:text-primary">
              System Status
            </a>
          </nav>

          <div className="flex items-center gap-2">
            {!loading && user ? (
              <>
                <Button asChild variant="outline" size="sm" className="hidden sm:inline-flex">
                  <Link href="/profile">
                    <UserCircle2 className="h-4 w-4" />
                    Profile
                  </Link>
                </Button>
                <Button asChild size="sm">
                  <Link href={roleHomePath(user.role)}>
                    {roleLabel(user.role)} Dashboard
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Sign Out"
                  onClick={() => void logout()}
                >
                  <LogOut className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                </Button>
              </>
            ) : (
              <>
                <Button asChild variant="ghost" size="sm">
                  <Link href="/register">Register</Link>
                </Button>
                <Button asChild size="sm">
                  <Link href="/login">
                    Sign In
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-6xl flex-col gap-12 px-4 py-12 sm:px-6 sm:py-16">
        {/* Stitch-Inspired Hero Card */}
        <section className="relative overflow-hidden rounded-3xl border bg-white px-6 py-14 text-center shadow-sm sm:px-12 sm:py-20">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-accent/70 to-transparent" />
          <div className="relative mx-auto max-w-3xl space-y-6">
            <Badge className="rounded-full bg-primary px-4 py-1 text-[11px] font-semibold uppercase tracking-wider text-primary-foreground">
              Role-Based Campus Support
            </Badge>

            <h1 className="text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl">
              Every Student Request,{' '}
              <span className="text-primary">Resolved With Clarity.</span>
            </h1>

            <p className="mx-auto max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Connect students, departments, coordinators, and administrators in one centralized
              portal. Streamline case tracking, task assignment, and resolution without the
              runaround.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {!loading && user ? (
                <Button asChild size="lg" className="rounded-xl px-7 shadow-sm">
                  <Link href={user.role === 'STUDENT' ? '/student/new' : roleHomePath(user.role)}>
                    {user.role === 'STUDENT'
                      ? 'Submit a Support Request'
                      : `Open ${roleLabel(user.role)} Dashboard`}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              ) : (
                <>
                  <Button asChild size="lg" className="rounded-xl px-7 shadow-sm">
                    <Link href="/login">
                      Sign In by Role
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                  <Button asChild variant="outline" size="lg" className="rounded-xl px-6">
                    <Link href="/register">Student Registration</Link>
                  </Button>
                </>
              )}
            </div>
          </div>
        </section>

        {/* Role Portals */}
        <section id="portals" className="space-y-4">
          <div className="text-center">
            <h2 className="text-2xl font-bold tracking-tight text-foreground">
              Role-Specific Portals
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Select your portal to authenticate with server-verified role permissions.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {PORTALS.map((portal) => {
              const Icon = portal.icon;
              return (
                <Link key={portal.name} href={`/login?role=${portal.role}`} className="group block">
                  <Card className="h-full transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md">
                    <CardHeader className="flex flex-row items-start gap-3.5 space-y-0">
                      <div className="rounded-xl bg-accent p-3 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="space-y-1">
                        <CardTitle className="flex items-center gap-2 text-base">
                          {portal.name}
                          <ArrowRight className="h-3.5 w-3.5 opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100" />
                        </CardTitle>
                        <CardDescription className="leading-relaxed">
                          {portal.summary}
                        </CardDescription>
                      </div>
                    </CardHeader>
                  </Card>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Joined-Up Workflow Summary */}
        <section id="workflow" className="grid gap-4 rounded-2xl border bg-white p-6 sm:grid-cols-3">
          {[
            ['1. Submit Once', 'Students file one parent case instead of chasing multiple offices.'],
            [
              '2. Coordinate Teams',
              'A single coordinator dispatches scoped tasks across campus departments.',
            ],
            [
              '3. Track & Resolve',
              'Sensitive wellbeing data stays isolated while everyone stays aligned.',
            ],
          ].map(([heading, copy]) => (
            <div key={heading} className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <div>
                <p className="text-sm font-semibold text-foreground">{heading}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{copy}</p>
              </div>
            </div>
          ))}
        </section>

        {/* System Status */}
        <section id="status">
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
        </section>
      </main>
    </div>
  );
}
