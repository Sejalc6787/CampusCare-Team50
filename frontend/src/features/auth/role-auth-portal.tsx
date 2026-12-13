'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  FolderKanban,
  GraduationCap,
  Lock,
  LogIn,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/context/auth-context';
import { roleHomePath, roleLabel } from '@/lib/format';
import { formatApiError } from '@/services/api';
import { USER_ROLES, type UserRole } from '@/types';

interface RoleMeta {
  role: UserRole;
  title: string;
  subtitle: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  canSelfRegister: boolean;
  emailPlaceholder: string;
}

const ROLE_OPTIONS: RoleMeta[] = [
  {
    role: 'STUDENT',
    title: 'Student',
    subtitle: 'Support Portal',
    description:
      'Submit support requests once, message your coordinator, and track cross-department progress.',
    icon: GraduationCap,
    canSelfRegister: true,
    emailPlaceholder: 'student@campuscare.test',
  },
  {
    role: 'DEPARTMENT_STAFF',
    title: 'Department Head / Staff',
    subtitle: 'Department Queue',
    description:
      'Claim and complete department-scoped tasks while collaborating with the case coordinator.',
    icon: Building2,
    canSelfRegister: false,
    emailPlaceholder: 'staff@campuscare.test',
  },
  {
    role: 'COORDINATOR',
    title: 'Coordinator',
    subtitle: 'Case Workbench',
    description:
      'Own student cases, dispatch department tasks, and oversee resolution timelines.',
    icon: FolderKanban,
    canSelfRegister: false,
    emailPlaceholder: 'coordinator@campuscare.test',
  },
  {
    role: 'SUPER_ADMIN',
    title: 'Admin',
    subtitle: 'Super Admin Console',
    description:
      'Authorized university administrators managing departments, users, scopes, and audit logs.',
    icon: ShieldCheck,
    canSelfRegister: false,
    emailPlaceholder: 'admin@campuscare.test',
  },
];

const DEMO_PASSWORD = 'Password@123';

const DEMO_ACCOUNTS: Record<UserRole, Array<{ label: string; email: string }>> = {
  STUDENT: [
    { label: 'Rahul Student', email: 'rahul@campuscare.test' },
    { label: 'Ananya Student', email: 'ananya@campuscare.test' },
    { label: 'Karan Student', email: 'karan@campuscare.test' },
  ],
  DEPARTMENT_STAFF: [
    { label: 'Academic Support', email: 'academic@campuscare.test' },
    { label: 'Academic Support (2nd Staff)', email: 'academic2@campuscare.test' },
    { label: 'Counselling & Wellbeing (Sensitive)', email: 'counselling@campuscare.test' },
    { label: 'Financial Assistance', email: 'finance@campuscare.test' },
    { label: 'Career Guidance', email: 'career@campuscare.test' },
    { label: 'Student Welfare', email: 'welfare@campuscare.test' },
  ],
  COORDINATOR: [
    { label: 'Priya Sharma', email: 'priya@campuscare.test' },
    { label: 'Rohan Mehta', email: 'rohan@campuscare.test' },
  ],
  SUPER_ADMIN: [{ label: 'Super Admin', email: 'admin@campuscare.test' }],
};

function parseRoleParam(raw: string | null): UserRole | null {
  if (!raw) return null;
  const upper = raw.toUpperCase() as UserRole;
  return USER_ROLES.includes(upper) ? upper : null;
}

function formatRoleAuthError(err: unknown): string {
  if (err instanceof Error && err.message.startsWith('ROLE_MISMATCH:')) {
    const [, actualRole, expectedRole] = err.message.split(':') as [string, UserRole, UserRole];
    return `Access denied for this portal. Your account is registered as "${roleLabel(actualRole)}", not "${roleLabel(expectedRole)}". Please go back and select the ${roleLabel(actualRole)} portal.`;
  }
  return formatApiError(err, 'Unable to sign in. Please check your credentials.');
}

export function RoleAuthPortal({ initialMode = 'login' }: { initialMode?: 'login' | 'register' }) {
  const { user, loading, login, register, logout } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  const roleParam = parseRoleParam(searchParams.get('role'));
  const sessionExpired = searchParams.get('expired') === '1';

  const [selectedRole, setSelectedRole] = useState<UserRole | null>(
    roleParam ?? (initialMode === 'register' ? 'STUDENT' : null),
  );
  const [mode, setMode] = useState<'login' | 'register'>(
    initialMode === 'register' ? 'register' : 'login',
  );

  // Login form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Student registration state (aligned strictly with POST /auth/register)
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [studentNumber, setStudentNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isDifferentActiveSession = Boolean(!loading && user && roleParam && user.role !== roleParam);

  useEffect(() => {
    if (!loading && user && !isDifferentActiveSession) {
      router.replace(roleHomePath(user.role));
    }
  }, [user, loading, isDifferentActiveSession, router]);

  useEffect(() => {
    if (roleParam) {
      setSelectedRole(roleParam);
    }
  }, [roleParam]);

  const activeMeta = ROLE_OPTIONS.find((r) => r.role === selectedRole) ?? null;

  const handleSelectRole = (role: UserRole) => {
    setSelectedRole(role);
    setMode(initialMode === 'register' && role === 'STUDENT' ? 'register' : 'login');
    setError(null);
    setPassword('');
    setConfirmPassword('');
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRole) return;
    setError(null);
    setSubmitting(true);
    try {
      const signedInUser = await login({ email: email.trim(), password }, selectedRole);
      router.replace(roleHomePath(signedInUser.role));
    } catch (err) {
      setError(formatRoleAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleStudentRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < 10 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      setError('Password must be at least 10 characters and include both a letter and a number.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await register({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        studentNumber: studentNumber.trim(),
        password,
        ...(phone.trim() ? { phone: phone.trim() } : {}),
      });
      const signedIn = await login({ email: email.trim(), password }, 'STUDENT');
      router.replace(roleHomePath(signedIn.role));
    } catch (err) {
      setError(formatApiError(err, 'Registration failed. Please verify your details.'));
    } finally {
      setSubmitting(false);
    }
  };

const CAMPUS_BACKDROP_IMG = '/images/campus-backdrop.jpg';

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-[#0284C7] via-[#E0F2FE] to-[#F3F3FE] px-4 py-10">
      <div className="pointer-events-none fixed inset-x-0 bottom-0 h-[360px] overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={CAMPUS_BACKDROP_IMG}
          alt=""
          className="h-full w-full object-cover object-bottom opacity-90"
        />
        <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#E0F2FE]/90 to-transparent" />
      </div>
      <div className="relative z-10 w-full max-w-3xl space-y-6 rounded-[24px] border border-[#EDEDF9] bg-white/95 p-6 shadow-2xl backdrop-blur-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to CampusCare
          </Link>

          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-xs font-bold text-primary-foreground">
              CC
            </div>
            <span className="text-sm font-bold tracking-tight text-foreground">CampusCare</span>
          </div>
        </div>

        {sessionExpired && !error && (
          <Alert variant="warning">
            Your session has expired. Please select your role and sign in again.
          </Alert>
        )}

        {isDifferentActiveSession && user ? (
          <Card className="mx-auto max-w-md shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg">Already Signed In</CardTitle>
              <CardDescription>
                You are currently signed in as <strong>{user.name}</strong> ({roleLabel(user.role)}
                ). To access the <strong>{roleParam ? roleLabel(roleParam) : ''}</strong> portal,
                sign out first.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="destructive"
                onClick={() => void logout()}
              >
                Sign Out &amp; Switch Role
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => router.replace(roleHomePath(user.role))}
              >
                Go to {roleLabel(user.role)} Dashboard
              </Button>
            </CardContent>
          </Card>
        ) : !activeMeta ? (
          /* Step 1: Role Selection */
          <Card className="shadow-sm">
            <CardHeader className="space-y-1.5 text-center">
              <div className="mx-auto mb-1">
                <Badge variant="secondary">Role-Based Access Portal</Badge>
              </div>
              <CardTitle className="text-2xl">Welcome to CampusCare</CardTitle>
              <CardDescription className="mx-auto max-w-lg">
                Select your campus role to sign in or register. Permissions are verified
                server-side against your university account.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              {ROLE_OPTIONS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.role}
                    type="button"
                    onClick={() => handleSelectRole(item.role)}
                    className="group flex flex-col justify-between rounded-xl border bg-card p-5 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:bg-accent/25 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="rounded-lg bg-primary/10 p-2.5 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                          <Icon className="h-5 w-5" />
                        </div>
                        <Badge variant={item.canSelfRegister ? 'secondary' : 'outline'}>
                          {item.canSelfRegister ? 'Sign In / Register' : 'Authorized Login'}
                        </Badge>
                      </div>
                      <div>
                        <h2 className="text-base font-semibold text-foreground">{item.title}</h2>
                        <p className="text-xs font-medium text-primary">{item.subtitle}</p>
                        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                          {item.description}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-primary">
                      Continue as {item.title}
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </div>
                  </button>
                );
              })}
            </CardContent>
          </Card>
        ) : (
          /* Step 2: Role-Specific Sign In / Registration */
          <div className="mx-auto w-full max-w-md space-y-4">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setSelectedRole(null);
                setError(null);
              }}
            >
              <ArrowLeft className="h-4 w-4" />
              Change Role
            </Button>

            <Card className="shadow-sm">
              <CardHeader className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="rounded-lg bg-primary/10 p-2 text-primary">
                      <activeMeta.icon className="h-5 w-5" />
                    </div>
                    <div>
                      <CardTitle className="text-lg">{activeMeta.title} Portal</CardTitle>
                      <CardDescription className="text-xs">{activeMeta.subtitle}</CardDescription>
                    </div>
                  </div>
                  <Badge variant="outline">{roleLabel(activeMeta.role)}</Badge>
                </div>

                {/* Mode Switcher */}
                {activeMeta.canSelfRegister ? (
                  <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-muted p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setMode('login');
                        setError(null);
                      }}
                      className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                        mode === 'login'
                          ? 'bg-background text-foreground shadow-sm'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('register');
                        setError(null);
                      }}
                      className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                        mode === 'register'
                          ? 'bg-background text-foreground shadow-sm'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      Student Register
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                    <Lock className="h-3.5 w-3.5 shrink-0 text-primary" />
                    <span>
                      {activeMeta.role === 'SUPER_ADMIN'
                        ? 'Authorized Super Admin login only. Public registration is disabled.'
                        : `${activeMeta.title} accounts are provisioned by a Super Admin.`}
                    </span>
                  </div>
                )}
              </CardHeader>

              <CardContent>
                {error && (
                  <Alert variant="destructive" className="mb-4" onDismiss={() => setError(null)}>
                    {error}
                  </Alert>
                )}

                {mode === 'login' || !activeMeta.canSelfRegister ? (
                  <form onSubmit={handleLoginSubmit} className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="email">
                        {activeMeta.role === 'STUDENT' ? 'University Email' : 'Official Email'}
                      </Label>
                      <Input
                        id="email"
                        type="email"
                        required
                        autoComplete="email"
                        placeholder={activeMeta.emailPlaceholder}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="password">Password</Label>
                      <div className="relative">
                        <Input
                          id="password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          autoComplete="current-password"
                          placeholder="Enter your password"
                          className="pr-10"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground"
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <Button type="submit" className="w-full" disabled={submitting}>
                      <LogIn className="h-4 w-4" />
                      {submitting ? 'Verifying credentials…' : `Sign In as ${activeMeta.title}`}
                    </Button>

                    {/* Demo Credentials Quick-Fill for Testing & Deployment */}
                    <div className="rounded-lg border border-[#EDEDF9] bg-[#FAF8FF] p-3">
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-[#434655]">
                          Demo Accounts (Click to Fill)
                        </span>
                        <span className="font-mono text-[10px] text-muted-foreground">
                          Pass: {DEMO_PASSWORD}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {DEMO_ACCOUNTS[activeMeta.role].map((acct) => (
                          <button
                            key={acct.email}
                            type="button"
                            onClick={() => {
                              setEmail(acct.email);
                              setPassword(DEMO_PASSWORD);
                              setError(null);
                            }}
                            className="rounded-md border border-[#DFE1F4] bg-white px-2.5 py-1 text-left text-[11px] font-medium text-[#191B23] transition-colors hover:border-[#2463EB] hover:bg-[#F3F3FE] hover:text-[#004BC6]"
                          >
                            {acct.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </form>
                ) : (
                  <form onSubmit={handleStudentRegister} className="space-y-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="firstName">First Name *</Label>
                        <Input
                          id="firstName"
                          required
                          maxLength={100}
                          value={firstName}
                          onChange={(e) => setFirstName(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="lastName">Last Name *</Label>
                        <Input
                          id="lastName"
                          required
                          maxLength={100}
                          value={lastName}
                          onChange={(e) => setLastName(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="studentNumber">Enrollment / Student Number *</Label>
                      <Input
                        id="studentNumber"
                        required
                        maxLength={50}
                        placeholder="e.g. STU-2026-001"
                        value={studentNumber}
                        onChange={(e) => setStudentNumber(e.target.value)}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="reg-email">University Email *</Label>
                      <Input
                        id="reg-email"
                        type="email"
                        required
                        autoComplete="email"
                        placeholder="student@campuscare.test"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="phone">Phone (Optional)</Label>
                      <Input
                        id="phone"
                        type="tel"
                        maxLength={30}
                        placeholder="+1 555 010 2020"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="reg-password">Password *</Label>
                      <div className="relative">
                        <Input
                          id="reg-password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={10}
                          autoComplete="new-password"
                          placeholder="Min 10 chars with letter & digit"
                          className="pr-10"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground"
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="confirmPassword">Confirm Password *</Label>
                      <Input
                        id="confirmPassword"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={10}
                        autoComplete="new-password"
                        placeholder="Re-enter your password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                      />
                    </div>

                    <Button type="submit" className="w-full" disabled={submitting}>
                      <UserPlus className="h-4 w-4" />
                      {submitting ? 'Creating student account…' : 'Register & Continue'}
                    </Button>
                  </form>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
