'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/auth-context';
import { useDebounce } from '@/hooks/use-debounce';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FolderKanban,
  HelpCircle,
  Inbox,
  RefreshCw,
  Search,
} from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { RecentActivityCard } from '@/components/dashboard/recent-activity-card';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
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
import { formatDate, formatEnumLabel } from '@/lib/format';
import { analyticsService } from '@/services/analytics.service';
import { formatApiError } from '@/services/api';
import { casesService } from '@/services/cases.service';
import { lookupsService } from '@/services/lookups.service';
import {
  CASE_STATUSES,
  PRIORITIES,
  type CaseListItem,
  type CaseStatus,
  type CoordinatorKpis,
  type LookupOption,
  type Priority,
} from '@/types';

type ViewMode = 'all' | 'unassigned' | 'mine' | 'closed';

export function CoordinatorDashboard() {
  const { user } = useAuth();
  const router = useRouter();
  const isCoordinator = user?.role === 'COORDINATOR';
  const [kpis, setKpis] = useState<CoordinatorKpis>({
    unassigned: 0,
    inReview: 0,
    active: 0,
    waiting: 0,
    overdue: 0,
    readyToClose: 0,
  });
  const [departments, setDepartments] = useState<LookupOption[]>([]);

  const [view, setView] = useState<ViewMode>('all');
  const [status, setStatus] = useState<CaseStatus | ''>('');
  const [priority, setPriority] = useState<Priority | ''>('');
  const [departmentId, setDepartmentId] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sort, setSort] = useState<'createdAt' | 'submittedAt' | 'priority' | 'status'>('createdAt');
  const [order, setOrder] = useState<'asc' | 'desc'>('desc');
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const debouncedSearch = useDebounce(searchInput, 350);
  const [page, setPage] = useState(1);

  const [directCaseId, setDirectCaseId] = useState('');

  const [items, setItems] = useState<CaseListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void lookupsService
      .getDepartments()
      .then(setDepartments)
      .catch(() => {});
  }, []);

  useEffect(() => {
    setQuery(debouncedSearch.trim());
    setPage(1);
  }, [debouncedSearch]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [kpiRes, listRes] = await Promise.all([
        isCoordinator
          ? analyticsService.getCoordinatorKpis()
          : Promise.resolve({
              unassigned: 0,
              inReview: 0,
              active: 0,
              waiting: 0,
              overdue: 0,
              readyToClose: 0,
            }),
        casesService.list({
          view,
          q: query || undefined,
          status: view === 'closed' ? undefined : status || undefined,
          priority: priority || undefined,
          departmentId: departmentId || undefined,
          dateFrom: dateFrom || undefined,
          dateTo: dateTo || undefined,
          sort,
          order,
          page,
          limit: 20,
        }),
      ]);
      setKpis(kpiRes);
      setItems(listRes.items);
      setTotal(listRes.total);
    } catch (err) {
      setError(formatApiError(err, 'Unable to load coordinator workbench.'));
    } finally {
      setLoading(false);
    }
  }, [isCoordinator, view, query, status, priority, departmentId, dateFrom, dateTo, sort, order, page]);

  const hasActiveFilters = Boolean(query || status || priority || departmentId || dateFrom || dateTo);

  const clearFilters = () => {
    setSearchInput('');
    setQuery('');
    setStatus('');
    setPriority('');
    setDepartmentId('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  useEffect(() => {
    void loadData();
  }, [loadData]);

  return (
    <AppShell
      title="Coordinator Workbench"
      subtitle="Claim cases, dispatch department tasks, and orchestrate end-to-end resolution"
    >
      <div className="space-y-6">
        {isCoordinator && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <StatCard
            label="Unassigned"
            value={kpis.unassigned}
            tone={kpis.unassigned > 0 ? 'warning' : 'default'}
            active={view === 'unassigned'}
            onClick={() => {
              setView('unassigned');
              setStatus('');
              setPage(1);
            }}
            icon={<Inbox className="h-4 w-4" />}
          />
          <StatCard
            label="In Review"
            value={kpis.inReview}
            active={status === 'UNDER_REVIEW'}
            onClick={() => {
              setView('all');
              setStatus('UNDER_REVIEW');
              setPage(1);
            }}
            icon={<FolderKanban className="h-4 w-4" />}
          />
          <StatCard
            label="Active Cases"
            value={kpis.active}
            active={status === 'IN_PROGRESS'}
            onClick={() => {
              setView('all');
              setStatus('IN_PROGRESS');
              setPage(1);
            }}
            icon={<Clock className="h-4 w-4" />}
          />
          <StatCard
            label="Waiting Student"
            value={kpis.waiting}
            active={status === 'WAITING_FOR_STUDENT'}
            onClick={() => {
              setView('all');
              setStatus('WAITING_FOR_STUDENT');
              setPage(1);
            }}
            icon={<HelpCircle className="h-4 w-4" />}
          />
          <StatCard
            label="Overdue Tasks"
            value={kpis.overdue}
            tone={kpis.overdue > 0 ? 'danger' : 'default'}
            icon={<AlertTriangle className="h-4 w-4" />}
          />
          <StatCard
            label="Ready to Close"
            value={kpis.readyToClose}
            tone={kpis.readyToClose > 0 ? 'success' : 'default'}
            active={status === 'READY_TO_CLOSE'}
            onClick={() => {
              setView('all');
              setStatus('READY_TO_CLOSE');
              setPage(1);
            }}
            icon={<CheckCircle2 className="h-4 w-4" />}
          />
          </div>
        )}

        {error && (
          <Alert variant="destructive" onDismiss={() => setError(null)}>
            {error}
          </Alert>
        )}

        <Card>
          <CardHeader className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['all', 'All In Scope'],
                    ['unassigned', 'Unassigned'],
                    ['mine', 'My Cases'],
                    ['closed', 'Closed'],
                  ] as const
                ).map(([v, label]) => (
                  <Button
                    key={v}
                    type="button"
                    size="sm"
                    variant={view === v ? 'default' : 'outline'}
                    onClick={() => {
                      setView(v);
                      setPage(1);
                    }}
                  >
                    {label}
                  </Button>
                ))}
              </div>

              <form
                className="flex items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  const id = directCaseId.trim();
                  if (id) router.push(`/coordinator/cases/${id}`);
                }}
              >
                <Input
                  placeholder="Open Case by UUID…"
                  className="h-8 w-52 text-xs"
                  value={directCaseId}
                  onChange={(e) => setDirectCaseId(e.target.value)}
                />
                <Button type="submit" size="sm" variant="outline">
                  Open
                </Button>
              </form>
            </div>

            <form
              className="grid gap-2 sm:grid-cols-2 lg:grid-cols-6"
              onSubmit={(e) => {
                e.preventDefault();
                setQuery(searchInput.trim());
                setPage(1);
              }}
            >
              <div className="relative lg:col-span-2">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search case number or summary…"
                  className="pl-8"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                />
              </div>

              <Select
                aria-label="Filter by status"
                value={status}
                disabled={view === 'closed'}
                onChange={(e) => {
                  setStatus(e.target.value as CaseStatus | '');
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

              <Select
                aria-label="Filter by priority"
                value={priority}
                onChange={(e) => {
                  setPriority(e.target.value as Priority | '');
                  setPage(1);
                }}
              >
                <option value="">All priorities</option>
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {formatEnumLabel(p)}
                  </option>
                ))}
              </Select>

              <Select
                aria-label="Filter by department"
                value={departmentId}
                onChange={(e) => {
                  setDepartmentId(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All departments</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </Select>

              <div className="flex items-center gap-1.5">
                <Select
                  aria-label="Sort cases"
                  value={`${sort}:${order}`}
                  onChange={(e) => {
                    const [nextSort, nextOrder] = e.target.value.split(':') as [
                      'createdAt' | 'submittedAt' | 'priority' | 'status',
                      'asc' | 'desc',
                    ];
                    setSort(nextSort);
                    setOrder(nextOrder);
                  }}
                >
                  <option value="createdAt:desc">Newest first</option>
                  <option value="createdAt:asc">Oldest first</option>
                  <option value="priority:desc">Priority high→low</option>
                  <option value="status:asc">Status A→Z</option>
                </Select>
                <Button type="submit" size="sm" variant="secondary">
                  Go
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Refresh cases"
                  onClick={() => void loadData()}
                >
                  <RefreshCw className="h-4 w-4" />
                </Button>
              </div>
            </form>

            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <label className="flex items-center gap-1.5">
                <span>From</span>
                <Input
                  type="date"
                  aria-label="Submitted from date"
                  className="h-8 w-36 text-xs"
                  value={dateFrom}
                  onChange={(e) => {
                    setDateFrom(e.target.value);
                    setPage(1);
                  }}
                />
              </label>
              <label className="flex items-center gap-1.5">
                <span>To</span>
                <Input
                  type="date"
                  aria-label="Submitted to date"
                  className="h-8 w-36 text-xs"
                  value={dateTo}
                  onChange={(e) => {
                    setDateTo(e.target.value);
                    setPage(1);
                  }}
                />
              </label>
              {hasActiveFilters && (
                <Button type="button" size="sm" variant="ghost" onClick={clearFilters}>
                  Clear filters
                </Button>
              )}
            </div>
          </CardHeader>

          <CardContent className="p-0">
            {loading ? (
              <TableSkeleton rows={6} columns={7} />
            ) : items.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="No cases match your filters"
                  description="Switch views or clear filters to view other cases within your coordinator scope."
                />
              </div>
            ) : (
              <>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Case</TableHead>
                      <TableHead>Summary & Departments</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Priority</TableHead>
                      <TableHead>Coordinator</TableHead>
                      <TableHead>Tasks</TableHead>
                      <TableHead>Submitted</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((item) => (
                      <TableRow key={item.id ?? item.caseNumber}>
                        <TableCell className="font-mono text-xs font-semibold text-primary">
                          <div>{item.caseNumber}</div>
                          {item.hasOverdue && (
                            <Badge variant="destructive" className="mt-1 text-[10px]">
                              Overdue
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="max-w-sm">
                          <p className="line-clamp-2 font-medium text-foreground">
                            {item.summary ?? '—'}
                          </p>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {item.departments.map((dept) => (
                              <Badge key={dept} variant="secondary" className="text-[11px]">
                                {dept}
                              </Badge>
                            ))}
                          </div>
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={item.status} />
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={item.priority} />
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {item.coordinator ?? (
                            <span className="font-medium text-amber-700">Unassigned</span>
                          )}
                        </TableCell>
                        <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                          {item.resolvedTaskCount} / {item.taskCount} resolved
                        </TableCell>
                        <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                          {formatDate(item.submittedAt)}
                        </TableCell>
                        <TableCell className="text-right">
                          {item.id ? (
                            <Button asChild size="sm" variant="outline">
                              <Link href={`/coordinator/cases/${item.id}`}>Manage</Link>
                            </Button>
                          ) : (
                            <span className="text-xs text-muted-foreground" title="Open from Notifications or paste Case UUID above">
                              {item.nextAction}
                            </span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <Pagination page={page} limit={20} total={total} onPageChange={setPage} />
              </>
            )}
          </CardContent>
        </Card>

        <RecentActivityCard
          title="Recent Case Activity"
          description="New submissions, department task completions, info requests, and student follow-ups."
        />
      </div>
    </AppShell>
  );
}
