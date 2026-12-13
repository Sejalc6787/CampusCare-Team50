'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  FolderKanban,
  RefreshCw,
  ShieldCheck,
  Timer,
  Users,
} from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { StatCard } from '@/components/ui/stat-card';
import { StatusBadge } from '@/components/ui/status-badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatDateTime, formatEnumLabel } from '@/lib/format';
import { adminService } from '@/services/admin.service';
import { formatApiError } from '@/services/api';
import type { AdminOverview as AdminOverviewData, AuditLogItem } from '@/types';

export function AdminOverview() {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [recentAudits, setRecentAudits] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [overview, auditRes] = await Promise.all([
        adminService.getOverview(),
        adminService
          .listAuditLogs({ page: 1, limit: 6 })
          .then((res) => res.items)
          .catch(() => [] as AuditLogItem[]),
      ]);
      setData(overview);
      setRecentAudits(auditRes);
    } catch (err) {
      setError(formatApiError(err, 'Unable to load university operational overview.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const statusEntries = data ? Object.entries(data.casesByStatus) : [];
  const totalStatusCases = statusEntries.reduce((sum, [, count]) => sum + count, 0);
  const maxDaily = data
    ? Math.max(1, ...data.casesSubmittedPerDay.map((entry) => entry.count))
    : 1;

  return (
    <AppShell
      title="University Operations Overview"
      subtitle="Aggregate operational health across departments (student case content is strictly excluded)"
      actions={
        <Button type="button" variant="outline" size="sm" onClick={() => void load()}>
          <RefreshCw className="h-4 w-4" />
          Refresh
        </Button>
      }
    >
      <div className="space-y-6">
        {error && (
          <Alert variant="destructive" onDismiss={() => setError(null)}>
            {error}
          </Alert>
        )}

        {loading || !data ? (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {Array.from({ length: 5 }).map((_, idx) => (
                <Skeleton key={idx} className="h-24 w-full rounded-xl" />
              ))}
            </div>
            <div className="grid gap-6 lg:grid-cols-2">
              <Skeleton className="h-64 w-full rounded-xl" />
              <Skeleton className="h-64 w-full rounded-xl" />
            </div>
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <StatCard
                label="Active Cases"
                value={data.activeCases}
                icon={<FolderKanban className="h-4 w-4" />}
              />
              <StatCard
                label="Open Tasks"
                value={data.openTasks}
                icon={<Clock className="h-4 w-4" />}
              />
              <StatCard
                label="Overdue Tasks"
                value={data.overdueTasks}
                tone={data.overdueTasks > 0 ? 'danger' : 'default'}
                icon={<AlertTriangle className="h-4 w-4" />}
              />
              <StatCard
                label="Resolved This Month"
                value={data.resolvedThisMonth}
                tone="success"
                icon={<CheckCircle2 className="h-4 w-4" />}
              />
              <StatCard
                label="Avg Resolution"
                value={`${data.averageResolutionHours.toFixed(1)}h`}
                hint="Closed cases average"
                icon={<Timer className="h-4 w-4" />}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Button asChild variant="outline" className="h-auto justify-start gap-3 p-4">
                <Link href="/admin/cases">
                  <FolderKanban className="h-5 w-5 text-primary" />
                  <div className="text-left">
                    <div className="text-sm font-semibold">Case Registry</div>
                    <div className="text-xs text-muted-foreground">Reassign coordinators</div>
                  </div>
                </Link>
              </Button>
              <Button asChild variant="outline" className="h-auto justify-start gap-3 p-4">
                <Link href="/admin/departments">
                  <Building2 className="h-5 w-5 text-primary" />
                  <div className="text-left">
                    <div className="text-sm font-semibold">Departments</div>
                    <div className="text-xs text-muted-foreground">Manage teams & sensitivity</div>
                  </div>
                </Link>
              </Button>
              <Button asChild variant="outline" className="h-auto justify-start gap-3 p-4">
                <Link href="/admin/users">
                  <Users className="h-5 w-5 text-primary" />
                  <div className="text-left">
                    <div className="text-sm font-semibold">Users & Scopes</div>
                    <div className="text-xs text-muted-foreground">Accounts, roles & scopes</div>
                  </div>
                </Link>
              </Button>
              <Button asChild variant="outline" className="h-auto justify-start gap-3 p-4">
                <Link href="/admin/audit-logs">
                  <ShieldCheck className="h-5 w-5 text-primary" />
                  <div className="text-left">
                    <div className="text-sm font-semibold">Audit Trail</div>
                    <div className="text-xs text-muted-foreground">Security & action logs</div>
                  </div>
                </Link>
              </Button>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Cases by Status</CardTitle>
                  <CardDescription>Distribution across all university cases.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {statusEntries.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No cases recorded yet.</p>
                  ) : (
                    statusEntries.map(([st, count]) => {
                      const pct = totalStatusCases ? Math.round((count / totalStatusCases) * 100) : 0;
                      return (
                        <div key={st} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <StatusBadge status={st} label={formatEnumLabel(st)} />
                            <span className="font-medium text-foreground">
                              {count} ({pct}%)
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-primary"
                              style={{ width: `${Math.max(pct, count > 0 ? 4 : 0)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Workload by Department</CardTitle>
                  <CardDescription>Current open and overdue tasks per active department.</CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Department</TableHead>
                        <TableHead className="text-right">Open Tasks</TableHead>
                        <TableHead className="text-right">Overdue</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.workloadByDepartment.map((dept) => (
                        <TableRow key={dept.id}>
                          <TableCell className="font-medium">{dept.name}</TableCell>
                          <TableCell className="text-right">{dept.open}</TableCell>
                          <TableCell className="text-right">
                            <span
                              className={
                                dept.overdue > 0 ? 'font-semibold text-rose-700' : 'text-muted-foreground'
                              }
                            >
                              {dept.overdue}
                            </span>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Cases Submitted (Last 30 Days)</CardTitle>
                <CardDescription>Daily intake volume across the university.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex h-40 items-end gap-1 pt-4">
                  {data.casesSubmittedPerDay.map((entry) => {
                    const heightPct = Math.round((entry.count / maxDaily) * 100);
                    return (
                      <div
                        key={entry.day}
                        className="group relative flex h-full flex-1 flex-col items-center justify-end"
                        title={`${entry.day}: ${entry.count} case${entry.count === 1 ? '' : 's'}`}
                      >
                        <div
                          className="w-full rounded-t bg-primary/80 transition-colors group-hover:bg-primary"
                          style={{ height: `${entry.count > 0 ? Math.max(heightPct, 8) : 3}%` }}
                        />
                      </div>
                    );
                  })}
                </div>
                <div className="mt-2 flex justify-between text-[11px] text-muted-foreground">
                  <span>{data.casesSubmittedPerDay[0]?.day}</span>
                  <span>
                    {data.casesSubmittedPerDay[data.casesSubmittedPerDay.length - 1]?.day}
                  </span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <ShieldCheck className="h-4 w-4 text-primary" />
                    Recent Governance &amp; Audit Activity
                  </CardTitle>
                  <CardDescription>
                    Latest audited administrative, case, and task actions university-wide.
                  </CardDescription>
                </div>
                <Button asChild variant="ghost" size="sm">
                  <Link href="/admin/audit-logs">
                    View all
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              </CardHeader>
              <CardContent className="p-0">
                {recentAudits.length === 0 ? (
                  <p className="p-6 text-center text-xs text-muted-foreground">
                    No audit events recorded yet.
                  </p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Timestamp</TableHead>
                        <TableHead>Event</TableHead>
                        <TableHead>Actor</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {recentAudits.map((item) => (
                        <TableRow key={item.id}>
                          <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                            {formatDateTime(item.createdAt)}
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={item.eventType} />
                          </TableCell>
                          <TableCell className="font-mono text-xs text-muted-foreground">
                            {item.actorId ? `${item.actorId.slice(0, 8)}…` : 'System'}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </AppShell>
  );
}
