'use client';

/* eslint-disable @next/next/no-img-element */

import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Building2,
  ChevronDown,
  FolderKanban,
  Globe,
  GraduationCap,
  HelpCircle,
  LogOut,
  Mail,
  Megaphone,
  MessageSquare,
  Phone,
  Rocket,
  Server,
  ShieldCheck,
  Star,
  UserCheck,
  UserCircle2,
  Users,
} from 'lucide-react';
import { ApiHealthStatus } from '@/components/api-health-status';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/context/auth-context';
import { roleHomePath, roleLabel } from '@/lib/format';

const CAMPUS_BACKDROP_IMG =
  'https://lh3.googleusercontent.com/aida/ALJJyrAPLH9HITSjrXPi3kaKGcLBEWCN7lDqoZnagGWzZKnfsb5OH0FL-951-xJ1oCmYSU0K6075OypfPbazc7mQoS13iQGO-i3ozb5NB1aUxhHvuwE13EAKdb0UxvVnvUGrmfiKvKfWBPEKqd58lNUdnVocB85DSxsj8ZgqMSm-5xXmqrappE_lwurJG7tYRJdHgdrRIfxUI0OO6ZLl53R8dtlaj1IzJJnedXtwfizBO5PWFlH0mVmge9si';

const AVATAR_URLS = [
  'https://lh3.googleusercontent.com/aida/ALJJyrBuotGqKMYJLTAtToGBbVszQf0J8bck65DDxciXhtZ9bJcVXzkKbETXnzGY5r9FMUqIFl6YTJi8e5QFiujFJhOVDcfx16O9tnXJE9EzLsVPExRL23kKzX1R0aAc3Cm-x8aNPg8kk6OLJY9-zK3ESgGGzRyN_MgzqGBgi6PQm_KyNaYL8PMc4AN_Lyi1C_OwFJwNlQ2EY5CwI9SsT6Aby4GMsAovEMUWLKPyI7eyoCPMZtmivl752an_mIs',
  'https://lh3.googleusercontent.com/aida/ALJJyrCUnLFm4MjFRXlekiRmKZdA-p1o_KNvjW4lkbG69KUdDr21hmQdy8FrCtwcrrEiV9qZdCEuyfkyJRaHz1fAfJag84DJwRiDZfTYYpQDW7iHTEzLLK7AR8sy5AcQPJ6Kn3tcj48yClCebYZ4XHstzpKMxf9maKAtQVPfCMVIv7P4Y05QKy67C80xY2AtbkYA_6msvHNxvkFw8FZmz_J-UjnVrG5t2MJK8ROa4K7BjxULBjlrFkXU7x6TAlQ',
  'https://lh3.googleusercontent.com/aida/ALJJyrCjzc5afZ__yUz9kIMZT_i44QzJ0i5z06NJTI-ZqIYdGa3iWbiDF_oVWSDSE4LEsPxys8Ke7fQmjYxQS9jdT-feHibBih-LK8sL91Cp-UU4NVeaiB-KEe1T9ZwUNlFE-3hyxSlvh-Pq_e7M9LAx5--TPKBwPSHMu_vV7N5EMCmcsRnzhmShkb81HSc98Edk0kv4gPczAeEKeDhGcjyIrUJ5p-faJLeMNVWvsOHKbK7iv3uxPzwIGlE3wA',
  'https://lh3.googleusercontent.com/aida/ALJJyrCm2TgosDkM2OqVoqO18UvPLGf0DbedEFQkmCgAaXsKz_3P6swUQLkjM3DAlPkyji6dKhpGoNW_hPhSU3niwCP6kGZHUTXpVDJAnB3-ayR1K-3yjzWLma_xxhjs4HnDGPrqHSWYAdcFVnCsoHQuNf3CTA08aLsXkOoE5AZSXMt5WtaaZ0jW_RkfT6qxu--sUWul85qFh4z1vSPViFvI8vYIVC_N42iJQiDaU2v_aahn0S_oBbhOCT6yaWI',
];

const ARC_BADGES = [
  { title: 'Student Affairs', icon: Users, color: 'text-[#943700]', offset: 'translate-y-7' },
  { title: 'Academic Advising', icon: BookOpen, color: 'text-[#004BC6]', offset: 'translate-y-3' },
  { title: 'IT & Campus Systems', icon: Server, color: 'text-[#BA1A1A]', offset: 'translate-y-0' },
  { title: 'Facilities & Housing', icon: Building2, color: 'text-[#495C95]', offset: 'translate-y-0' },
  { title: 'Coordinator Desk', icon: UserCheck, color: 'text-[#2463EB]', offset: 'translate-y-3' },
  { title: 'Administration', icon: ShieldCheck, color: 'text-[#16A34A]', offset: 'translate-y-7' },
] as const;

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
    <div className="relative min-h-screen w-full overflow-hidden bg-gradient-to-b from-[#0284C7] via-[#E0F2FE] to-[#F3F3FE] px-4 py-8 sm:px-8 sm:py-12">
      {/* Lower panoramic campus photo layer behind the floating portal card */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 h-[420px] overflow-hidden">
        <img
          src={CAMPUS_BACKDROP_IMG}
          alt=""
          className="h-full w-full object-cover object-bottom opacity-95"
        />
        <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#E0F2FE]/90 to-transparent" />
      </div>

      {/* Main Floating Portal Card */}
      <div className="relative z-10 mx-auto w-full max-w-[1060px] overflow-hidden rounded-[24px] border border-[#EDEDF9] bg-white shadow-2xl">
        {/* Top Utility Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-6 pb-2 pt-4 sm:px-8">
          <a
            href="#status"
            className="inline-flex items-center gap-2 rounded-full bg-[#F3F3FE] px-4 py-1.5 text-xs font-semibold text-[#004BC6] transition-colors hover:bg-[#EDEDF9]"
          >
            <Phone className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="tabular-nums">24/7 Campus Helpdesk : +1 (800) 555-0199</span>
          </a>

          <div className="flex items-center gap-1.5" aria-label="Campus channels">
            {[
              { href: '#portals', label: 'Campus Portal', icon: Globe },
              { href: '/login?role=STUDENT', label: 'Student Support', icon: MessageSquare },
              { href: '/login', label: 'Email Support', icon: Mail },
              { href: '/notifications', label: 'Announcements', icon: Megaphone },
              { href: '#status', label: 'System Status', icon: HelpCircle },
            ].map((ch) => {
              const Icon = ch.icon;
              return (
                <Link
                  key={ch.label}
                  href={ch.href}
                  aria-label={ch.label}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#004BC6] transition-colors hover:bg-[#F3F3FE]"
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </Link>
              );
            })}
          </div>
        </div>

        {/* Main Navigation Header */}
        <header className="flex items-center justify-between gap-4 border-b border-[#EDEDF9] bg-white px-6 py-3.5 sm:px-8">
          <Link href="/" className="flex shrink-0 items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] bg-[#2463EB] text-white shadow-sm">
              <GraduationCap className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="flex flex-col">
              <span className="font-display text-xl font-bold leading-none tracking-tight text-[#004BC6]">
                CampusCare
              </span>
              <span className="text-[11px] font-semibold leading-tight text-[#434655]">
                Centralized Support Platform
              </span>
            </span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden items-center gap-5 lg:flex">
            <Link
              href="/"
              className="whitespace-nowrap text-sm font-semibold text-[#004BC6] transition-colors"
            >
              Home
            </Link>
            <Link
              href="/login?role=STUDENT"
              className="whitespace-nowrap text-sm font-semibold text-[#191B23] transition-colors hover:text-[#004BC6]"
            >
              Support Requests
            </Link>
            <Link
              href="/login?role=STUDENT"
              className="whitespace-nowrap text-sm font-semibold text-[#191B23] transition-colors hover:text-[#004BC6]"
            >
              Case Tracking
            </Link>
            <Link
              href="/login?role=DEPARTMENT_STAFF"
              className="whitespace-nowrap text-sm font-semibold text-[#191B23] transition-colors hover:text-[#004BC6]"
            >
              Departments
            </Link>
            <Link
              href="/login?role=COORDINATOR"
              className="whitespace-nowrap text-sm font-semibold text-[#191B23] transition-colors hover:text-[#004BC6]"
            >
              Coordinators
            </Link>
            <a
              href="#status"
              className="whitespace-nowrap text-sm font-semibold text-[#191B23] transition-colors hover:text-[#004BC6]"
            >
              Contact Us
            </a>
            <a
              href="#portals"
              className="inline-flex items-center gap-1 whitespace-nowrap text-sm font-semibold text-[#191B23] transition-colors hover:text-[#004BC6]"
            >
              <span>More</span>
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            </a>
          </nav>

          {/* Portal Login / Authenticated Actions */}
          <div className="flex shrink-0 items-center gap-2">
            {!loading && user ? (
              <>
                <Button asChild variant="outline" size="sm" className="hidden sm:inline-flex">
                  <Link href="/profile">
                    <UserCircle2 className="h-4 w-4 text-[#004BC6]" />
                    Profile
                  </Link>
                </Button>
                <Button asChild size="sm" className="bg-[#2463EB] hover:bg-[#004BC6]">
                  <Link href={roleHomePath(user.role)}>
                    {roleLabel(user.role)}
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
              <Link
                href="/login"
                className="inline-flex items-center justify-center gap-2 rounded-[8px] border border-[#C3C6D7] bg-white px-4 py-2 text-sm font-semibold text-[#004BC6] transition-colors hover:border-[#004BC6] hover:bg-[#F3F3FE]"
              >
                <Rocket className="h-4 w-4" aria-hidden="true" />
                <span>Login</span>
              </Link>
            )}
          </div>
        </header>

        {/* Hero Section */}
        <main className="relative overflow-hidden bg-[#F3F3FE]/40 px-6 pb-16 pt-10 sm:px-8">
          {/* Subtle soft blue dome arc glow behind the department badges */}
          <div className="pointer-events-none absolute left-1/2 top-12 h-[240px] w-[580px] -translate-x-1/2 rounded-t-full bg-gradient-to-b from-[#ACBFFF]/45 via-[#F3F3FE]/30 to-transparent" />

          {/* Bottom campus image inside the card with soft top white fade */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[260px] overflow-hidden">
            <img
              src={CAMPUS_BACKDROP_IMG}
              alt="Sunlit university campus courtyard and academic buildings"
              className="h-full w-full object-cover object-center opacity-85"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-white via-white/75 to-white/15" />
          </div>

          {/* Hero Content Stack */}
          <div className="relative z-10 mx-auto flex max-w-3xl flex-col items-center text-center">
            {/* 6 Department / Role Badges arranged along an arc */}
            <div
              className="mb-6 flex w-full max-w-xl items-end justify-between px-2"
              aria-label="Connected campus departments"
            >
              {ARC_BADGES.map((badge) => {
                const Icon = badge.icon;
                return (
                  <div
                    key={badge.title}
                    title={badge.title}
                    className={`${badge.offset} flex h-11 w-11 items-center justify-center rounded-full border border-[#EDEDF9] bg-white shadow-md`}
                  >
                    <Icon className={`h-5 w-5 ${badge.color}`} aria-hidden="true" />
                  </div>
                );
              })}
            </div>

            {/* Status Pill Badge */}
            <div className="mb-5">
              <span
                role="status"
                className="inline-flex items-center justify-center rounded-full bg-[#2463EB] px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-white shadow-sm"
              >
                ROLE-BASED CAMPUS SUPPORT
              </span>
            </div>

            {/* Hero Display Headline */}
            <h1 className="mb-4 font-display text-[32px] font-bold leading-[40px] tracking-tight text-[#191B23] sm:text-[48px] sm:leading-[56px]">
              <span className="block">Every Student Request,</span>
              <span className="block text-[#2463EB]">Resolved With Clarity.</span>
            </h1>

            {/* Hero Subtitle */}
            <p className="mb-7 max-w-xl text-sm leading-relaxed text-[#434655] sm:text-base">
              Connect students, departments, coordinators, and administrators in one centralized
              portal. Streamline case tracking, task assignment, and resolution without the
              runaround.
            </p>

            {/* Social Proof Row */}
            <div className="mb-6 inline-flex flex-wrap items-center justify-center gap-4 rounded-full bg-white/85 px-4 py-2 shadow-sm">
              <div className="flex items-center -space-x-2.5">
                {AVATAR_URLS.map((src, idx) => (
                  <div
                    key={idx}
                    className="h-9 w-9 shrink-0 overflow-hidden rounded-full bg-[#EDEDF9] ring-2 ring-white"
                  >
                    <img
                      src={src}
                      alt={`CampusCare community member ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                  </div>
                ))}
              </div>

              <div className="flex flex-col items-start">
                <div className="flex items-center gap-0.5 text-[#F59E0B]" aria-label="Rated 5 out of 5">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} className="h-4 w-4 fill-[#F59E0B]" aria-hidden="true" />
                  ))}
                </div>
                <span className="text-xs font-semibold tabular-nums text-[#191B23]">
                  Trusted by 4,800+ students &amp; staff
                </span>
              </div>
            </div>

            {/* Primary CTA Button */}
            <div>
              <Link
                href={
                  !loading && user
                    ? user.role === 'STUDENT'
                      ? '/student/new'
                      : roleHomePath(user.role)
                    : '/login?role=STUDENT'
                }
                className="inline-flex items-center justify-center gap-2 rounded-[8px] bg-[#2463EB] px-8 py-3.5 text-sm font-semibold text-white shadow-lg transition-colors hover:bg-[#004BC6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#004BC6] focus-visible:ring-offset-2"
              >
                <span>
                  {!loading && user && user.role !== 'STUDENT'
                    ? `Open ${roleLabel(user.role)} Dashboard`
                    : 'Submit a Support Request'}
                </span>
              </Link>
            </div>
          </div>
        </main>
      </div>

      {/* Role Portals & System Connectivity Card below the main Stitch Hero Card */}
      <div className="relative z-10 mx-auto mt-8 w-full max-w-[1060px] space-y-6">
        <section
          id="portals"
          className="rounded-[24px] border border-[#EDEDF9] bg-white/95 p-6 shadow-xl backdrop-blur-sm sm:p-8"
        >
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-bold text-[#191B23]">
                Role-Based Access Portals
              </h2>
              <p className="text-xs text-[#434655]">
                Choose your university role to sign in with server-verified permissions.
              </p>
            </div>
            <Link
              href="/register"
              className="text-xs font-semibold text-[#2463EB] hover:underline"
            >
              New Student? Register →
            </Link>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {PORTALS.map((portal) => {
              const Icon = portal.icon;
              return (
                <Link key={portal.name} href={`/login?role=${portal.role}`} className="group block">
                  <Card className="h-full border-[#EDEDF9] transition-all hover:-translate-y-0.5 hover:border-[#2463EB]/50 hover:shadow-md">
                    <CardHeader className="flex flex-row items-start gap-3.5 space-y-0">
                      <div className="rounded-xl bg-[#F3F3FE] p-3 text-[#2463EB] transition-colors group-hover:bg-[#2463EB] group-hover:text-white">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="space-y-1">
                        <CardTitle className="flex items-center gap-2 text-base text-[#191B23]">
                          {portal.name}
                          <ArrowRight className="h-3.5 w-3.5 opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100" />
                        </CardTitle>
                        <CardDescription className="text-xs leading-relaxed text-[#434655]">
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

        <section
          id="status"
          className="rounded-[24px] border border-[#EDEDF9] bg-white/95 p-6 shadow-xl backdrop-blur-sm"
        >
          <h2 className="mb-3 font-display text-base font-bold text-[#191B23]">
            System Connectivity
          </h2>
          <ApiHealthStatus />
        </section>
      </div>
    </div>
  );
}
