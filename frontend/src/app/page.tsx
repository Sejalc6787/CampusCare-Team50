import { ApiHealthStatus } from '@/components/api-health-status';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

const PLATFORM_ROLES = [
  {
    name: 'Student',
    summary: 'Submit support requests and track consolidated case progress.',
  },
  {
    name: 'Coordinator',
    summary: 'Own accepted parent cases and orchestrate linked department tasks.',
  },
  {
    name: 'Department Staff',
    summary: 'Resolve department-scoped tasks with strict access boundaries.',
  },
  {
    name: 'Super Admin',
    summary: 'Oversee university-wide operations, departments, analytics, and audit logs.',
  },
] as const;

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col justify-center gap-8 px-6 py-16">
      <section className="space-y-4">
        <Badge variant="secondary">Track 03 · Joined-Up Case Management</Badge>
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">CampusCare</h1>
        <p className="max-w-2xl text-base text-muted-foreground sm:text-lg">
          Unified Campus Case Management Platform. One parent case per student support journey,
          coordinated across university departments through linked child tasks.
        </p>
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Initialization Status</CardTitle>
          <CardDescription>
            The monorepo foundation is ready. Feature modules will be implemented in upcoming phases
            against the specifications in <code className="font-mono">docs/</code>.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <ApiHealthStatus />

          <div className="grid gap-4 sm:grid-cols-2">
            {PLATFORM_ROLES.map((role) => (
              <div key={role.name} className="rounded-lg border p-4">
                <h2 className="text-sm font-semibold">{role.name}</h2>
                <p className="mt-1 text-xs text-muted-foreground">{role.summary}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
