'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useDebounce } from '@/hooks/use-debounce';
import {
  AlertTriangle,
  ClipboardCheck,
  Clock,
  Inbox,
  RefreshCw,
  Search,
  UserCheck,
} from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { RecentActivityCard } from '@/components/dashboard/recent-activity-card';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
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
import { formatDateTime, formatEnumLabel, isOverdue } from '@/lib/format';
import { formatApiError } from '@/services/api';
import { tasksService } from '@/services/tasks.service';
import {
  TASK_STATUSES,
  type DepartmentTaskStats,
  type TaskListItem,
  type TaskStatus,
} from '@/types';

export function DepartmentDashboard() {
  const [stats, setStats] = useState<DepartmentTaskStats>({
    assignedToMe: 0,
    unassigned: 0,
    inProgress: 0,
    overdue: 0,
  });
  const [assigned, setAssigned] = useState<'me' | 'unassigned' | ''>('');
  const [status, setStatus] = useState<TaskStatus | ''>('');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const debouncedSearch = useDebounce(searchInput, 350);
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<TaskListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    setQuery(debouncedSearch.trim());
    setPage(1);
  }, [debouncedSearch]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [statsRes, listRes] = await Promise.all([
        tasksService.getStats(),
        tasksService.listMine({
          assigned: assigned || undefined,
          status: status || undefined,
          overdue: overdueOnly ? true : undefined,
          q: query || undefined,
          page,
          limit: 20,
        }),
      ]);
      setStats(statsRes);
      setItems(listRes.items);
      setTotal(listRes.total);
    } catch (err) {
      setError(formatApiError(err, 'Unable to load department task queue.'));
    } finally {
      setLoading(false);
    }
  }, [assigned, status, overdueOnly, query, page]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleClaim = async (taskId: string, taskNumber: string) => {
    setClaimingId(taskId);
    setError(null);
    setFeedback(null);
    try {
      await tasksService.claim(taskId);
      setFeedback(`Claimed ${taskNumber}. It is now assigned to you.`);
      await loadData();
    } catch (err) {
      setError(formatApiError(err, `Unable to claim ${taskNumber}.`));
    } finally {
      setClaimingId(null);
    }
  };

  return (
    <AppShell
      title="Department Task Queue"
      subtitle="Claim, progress, and complete tasks scoped to your department"
    >
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Assigned to Me"
            value={stats.assignedToMe}
            active={assigned === 'me' && !overdueOnly && !status}
            onClick={() => {
              setAssigned('me');
              setStatus('');
              setOverdueOnly(false);
              setPage(1);
            }}
            icon={<UserCheck className="h-4 w-4" />}
          />
          <StatCard
            label="Unassigned Queue"
            value={stats.unassigned}
            tone={stats.unassigned > 0 ? 'warning' : 'default'}
            active={assigned === 'unassigned' && !overdueOnly && !status}
            onClick={() => {
              setAssigned('unassigned');
              setStatus('');
              setOverdueOnly(false);
              setPage(1);
            }}
            icon={<Inbox className="h-4 w-4" />}
          />
          <StatCard
            label="In Progress"
            value={stats.inProgress}
            active={status === 'IN_PROGRESS' && !overdueOnly}
            onClick={() => {
              setAssigned('');
              setStatus('IN_PROGRESS');
              setOverdueOnly(false);
              setPage(1);
            }}
            icon={<Clock className="h-4 w-4" />}
          />
          <StatCard
            label="Overdue Tasks"
            value={stats.overdue}
            tone={stats.overdue > 0 ? 'danger' : 'default'}
            active={overdueOnly}
            onClick={() => {
              setAssigned('');
              setStatus('');
              setOverdueOnly((prev) => !prev);
              setPage(1);
            }}
            icon={<AlertTriangle className="h-4 w-4" />}
          />
        </div>

        {error && (
          <Alert variant="destructive" onDismiss={() => setError(null)}>
            {error}
          </Alert>
        )}
        {feedback && (
          <Alert variant="success" onDismiss={() => setFeedback(null)}>
            {feedback}
          </Alert>
        )}

        <Card>
          <CardHeader className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <ClipboardCheck className="h-4 w-4" />
                Tasks
              </CardTitle>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['', 'All Department Tasks'],
                    ['me', 'Assigned to Me'],
                    ['unassigned', 'Unassigned'],
                  ] as const
                ).map(([val, label]) => (
                  <Button
                    key={label}
                    type="button"
                    size="sm"
                    variant={assigned === val ? 'default' : 'outline'}
                    onClick={() => {
                      setAssigned(val);
                      setPage(1);
                    }}
                  >
                    {label}
                  </Button>
                ))}
              </div>
            </div>

            <form
              className="flex flex-wrap items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                setQuery(searchInput.trim());
                setPage(1);
              }}
            >
              <div className="relative min-w-[200px] flex-1">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by task number or title…"
                  className="pl-8"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                />
              </div>

              <Select
                aria-label="Filter by task status"
                className="w-48"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value as TaskStatus | '');
                  setPage(1);
                }}
              >
                <option value="">All statuses</option>
                {TASK_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {formatEnumLabel(st)}
                  </option>
                ))}
              </Select>

              <label className="flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium">
                <input
                  type="checkbox"
                  className="h-3.5 w-3.5 accent-primary"
                  checked={overdueOnly}
                  onChange={(e) => {
                    setOverdueOnly(e.target.checked);
                    setPage(1);
                  }}
                />
                Overdue only
              </label>

              <Button type="submit" size="sm" variant="secondary">
                Search
              </Button>
              {(assigned || status || overdueOnly || query) && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setAssigned('');
                    setStatus('');
                    setOverdueOnly(false);
                    setSearchInput('');
                    setQuery('');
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
                aria-label="Refresh queue"
                onClick={() => void loadData()}
              >
                <RefreshCw className="h-4 w-4" />
              </Button>
            </form>
          </CardHeader>

          <CardContent className="p-0">
            {loading ? (
              <TableSkeleton rows={5} columns={6} />
            ) : items.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="No matching department tasks"
                  description="Adjust your filters or check back when a coordinator assigns tasks to your department."
                />
              </div>
            ) : (
              <>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Task</TableHead>
                      <TableHead>Title & Parent Case</TableHead>
                      <TableHead>Department</TableHead>
                      <TableHead>Priority</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Due Date</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((task) => {
                      const overdue = isOverdue(task.dueAt, task.status);
                      return (
                        <TableRow key={task.id}>
                          <TableCell className="font-mono text-xs font-semibold text-primary">
                            {task.taskNumber}
                          </TableCell>
                          <TableCell className="max-w-sm">
                            <p className="font-medium text-foreground">{task.title}</p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              Case <span className="font-mono">{task.case.caseNumber}</span> ·{' '}
                              {formatEnumLabel(task.case.status)}
                            </p>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {task.department}
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={task.priority} />
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={task.status} />
                          </TableCell>
                          <TableCell className="text-xs whitespace-nowrap">
                            <span className={overdue ? 'font-semibold text-rose-700' : 'text-muted-foreground'}>
                              {formatDateTime(task.dueAt)}
                              {overdue ? ' (Overdue)' : ''}
                            </span>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              {task.status === 'PENDING' && (
                                <Button
                                  type="button"
                                  size="sm"
                                  disabled={claimingId === task.id}
                                  onClick={() => void handleClaim(task.id, task.taskNumber)}
                                >
                                  {claimingId === task.id ? 'Claiming…' : 'Claim'}
                                </Button>
                              )}
                              <Button asChild size="sm" variant="outline">
                                <Link href={`/department/tasks/${task.id}`}>Open</Link>
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
                <Pagination page={page} limit={20} total={total} onPageChange={setPage} />
              </>
            )}
          </CardContent>
        </Card>

        <RecentActivityCard
          title="Recent Department Activity"
          description="Newly assigned tasks, coordinator answers, and overdue reminders."
        />
      </div>
    </AppShell>
  );
}
