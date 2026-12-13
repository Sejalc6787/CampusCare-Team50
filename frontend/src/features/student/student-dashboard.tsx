'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FilePlus2,
  FolderOpen,
  RefreshCw,
} from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { RecentActivityCard } from '@/components/dashboard/recent-activity-card';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Pagination } from '@/components/ui/pagination';
import { Select } from '@/components/ui/select';
import { TableSkeleton } from '@/components/ui/skeleton';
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
import { formatDate, formatEnumLabel } from '@/lib/format';
import { formatApiError } from '@/services/api';
import { casesService } from '@/services/cases.service';
import { CASE_STATUSES, type CaseStatus, type StudentCaseDto } from '@/types';

export function StudentDashboard() {
  const [statusFilter, setStatusFilter] = useState<CaseStatus | ''>('');
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<StudentCaseDto[]>([]);
  const [total, setTotal] = useState(0);
  const [summaryCounts, setSummaryCounts] = useState({
    total: 0,
    active: 0,
    actionNeeded: 0,
    closed: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCases = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [pageData, allOverview] = await Promise.all([
        casesService.listMine({
          status: statusFilter || undefined,
          page,
          limit: 15,
        }),
        casesService.listMine({ page: 1, limit: 100 }),
      ]);
      setItems(pageData.items);
      setTotal(pageData.total);

      const all = allOverview.items;
      setSummaryCounts({
        total: allOverview.total,
        active: all.filter((c) => !['CLOSED', 'REJECTED'].includes(c.status)).length,
        actionNeeded: all.filter((c) => c.status === 'WAITING_FOR_STUDENT').length,
        closed: all.filter((c) => c.status === 'CLOSED').length,
      });
    } catch (err) {
      setError(formatApiError(err, 'Unable to load your support cases.'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, page]);

  useEffect(() => {
    void loadCases();
  }, [loadCases]);

  return (
    <AppShell
      title="My Support Cases"
      subtitle="Submit requests and track coordinated support across university departments"
      actions={
        <Button asChild size="sm">
          <Link href="/student/new">
            <FilePlus2 className="h-4 w-4" />
            New Support Request
          </Link>
        </Button>
      }
    >
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Total Requests"
            value={summaryCounts.total}
            active={statusFilter === ''}
            onClick={() => {
              setStatusFilter('');
              setPage(1);
            }}
            icon={<FolderOpen className="h-4 w-4" />}
          />
          <StatCard
            label="Active Cases"
            value={summaryCounts.active}
            icon={<Clock className="h-4 w-4" />}
          />
          <StatCard
            label="Action Needed"
            value={summaryCounts.actionNeeded}
            tone={summaryCounts.actionNeeded > 0 ? 'warning' : 'default'}
            hint={summaryCounts.actionNeeded > 0 ? 'Coordinator waiting for reply' : 'All caught up'}
            active={statusFilter === 'WAITING_FOR_STUDENT'}
            onClick={() => {
              setStatusFilter('WAITING_FOR_STUDENT');
              setPage(1);
            }}
            icon={<AlertCircle className="h-4 w-4" />}
          />
          <StatCard
            label="Closed Cases"
            value={summaryCounts.closed}
            tone="success"
            active={statusFilter === 'CLOSED'}
            onClick={() => {
              setStatusFilter('CLOSED');
              setPage(1);
            }}
            icon={<CheckCircle2 className="h-4 w-4" />}
          />
        </div>

        {error && (
          <Alert variant="destructive" onDismiss={() => setError(null)}>
            {error}
          </Alert>
        )}

        {summaryCounts.actionNeeded > 0 && statusFilter !== 'WAITING_FOR_STUDENT' && (
          <Alert variant="warning" className="flex flex-wrap items-center justify-between gap-3">
            <span>
              <strong>{summaryCounts.actionNeeded}</strong> case
              {summaryCounts.actionNeeded === 1 ? ' needs' : 's need'} your reply so your
              coordinator can continue processing your request.
            </span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setStatusFilter('WAITING_FOR_STUDENT');
                setPage(1);
              }}
            >
              View Action Needed
            </Button>
          </Alert>
        )}

        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-base">Support Case History</CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              <Select
                aria-label="Filter by case status"
                className="w-full sm:w-52"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as CaseStatus | '');
                  setPage(1);
                }}
              >
                <option value="">All statuses</option>
                {CASE_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {formatEnumLabel(st)}
                  </option>
                ))}
              </Select>
              {statusFilter && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setStatusFilter('');
                    setPage(1);
                  }}
                >
                  Clear
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Refresh cases"
                onClick={() => void loadCases()}
              >
                <RefreshCw className="h-4 w-4" />
              </Button>
            </div>
          </CardHeader>

          <CardContent className="p-0">
            {loading ? (
              <TableSkeleton rows={5} columns={5} />
            ) : items.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="No support cases found"
                  description={
                    statusFilter
                      ? 'Try clearing the status filter to view all your requests.'
                      : 'Need academic, financial, career, welfare, or wellbeing support? Submit one unified request and a coordinator will guide your journey.'
                  }
                  action={
                    <Button asChild size="sm">
                      <Link href="/student/new">
                        <FilePlus2 className="h-4 w-4" />
                        Submit Support Request
                      </Link>
                    </Button>
                  }
                />
              </div>
            ) : (
              <>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Case</TableHead>
                      <TableHead>Summary & Categories</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Department Progress</TableHead>
                      <TableHead>Submitted</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell className="font-mono text-xs font-semibold text-primary">
                          {item.caseNumber}
                        </TableCell>
                        <TableCell className="max-w-sm">
                          <p className="line-clamp-2 font-medium text-foreground">{item.summary}</p>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {item.categories.map((cat) => (
                              <Badge key={cat.id} variant="secondary" className="text-[11px]">
                                {cat.name}
                              </Badge>
                            ))}
                          </div>
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={item.status} label={item.statusLabel} />
                        </TableCell>
                        <TableCell>
                          {item.tasks.length === 0 ? (
                            <span className="text-xs text-muted-foreground">Pending triage</span>
                          ) : (
                            <div className="flex flex-wrap gap-1">
                              {item.tasks.map((task, idx) => (
                                <StatusBadge
                                  key={`${task.department}-${idx}`}
                                  status={task.status}
                                  label={`${task.department}: ${formatEnumLabel(task.status)}`}
                                />
                              ))}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                          {formatDate(item.submittedAt ?? item.createdAt)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button asChild variant="outline" size="sm">
                            <Link href={`/student/cases/${item.id}`}>View Details</Link>
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <Pagination page={page} limit={15} total={total} onPageChange={setPage} />
              </>
            )}
          </CardContent>
        </Card>

        <RecentActivityCard
          title="Recent Updates"
          description="Coordinator replies, case progress, and notifications."
        />
      </div>
    </AppShell>
  );
}
