'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useDebounce } from '@/hooks/use-debounce';
import { RefreshCw, Search } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { Select } from '@/components/ui/select';
import { TableSkeleton } from '@/components/ui/skeleton';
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
import { lookupsService } from '@/services/lookups.service';
import {
  CASE_STATUSES,
  PRIORITIES,
  type CaseListItem,
  type CaseStatus,
  type LookupOption,
  type Priority,
} from '@/types';

export function AdminCases() {
  const router = useRouter();
  const [departments, setDepartments] = useState<LookupOption[]>([]);
  const [view, setView] = useState<'all' | 'unassigned' | 'closed'>('all');
  const [status, setStatus] = useState<CaseStatus | ''>('');
  const [priority, setPriority] = useState<Priority | ''>('');
  const [departmentId, setDepartmentId] = useState('');
  const [sort, setSort] = useState<'createdAt' | 'submittedAt' | 'priority' | 'status'>('createdAt');
  const [order, setOrder] = useState<'asc' | 'desc'>('desc');
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const debouncedSearch = useDebounce(searchInput, 350);
  const [directId, setDirectId] = useState('');
  const [page, setPage] = useState(1);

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

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await casesService.list({
        view,
        q: query || undefined,
        status: view === 'closed' ? undefined : status || undefined,
        priority: priority || undefined,
        departmentId: departmentId || undefined,
        sort,
        order,
        page,
        limit: 20,
      });
      setItems(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(formatApiError(err, 'Unable to load cases.'));
    } finally {
      setLoading(false);
    }
  }, [view, query, status, priority, departmentId, sort, order, page]);

  const hasFilters = Boolean(query || status || priority || departmentId);
  const clearFilters = () => {
    setSearchInput('');
    setQuery('');
    setStatus('');
    setPriority('');
    setDepartmentId('');
    setPage(1);
  };

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <AppShell
      title="University Case Registry"
      subtitle="Operational oversight of all cases (student summaries, descriptions, and notes are hidden by policy)"
    >
      <div className="space-y-4">
        {error && <Alert variant="destructive">{error}</Alert>}

        <Card>
          <CardHeader className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['all', 'All Cases'],
                    ['unassigned', 'Unassigned'],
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
                  if (directId.trim()) router.push(`/admin/cases/${directId.trim()}`);
                }}
              >
                <Input
                  placeholder="Open Case UUID…"
                  className="h-8 w-48 text-xs"
                  value={directId}
                  onChange={(e) => setDirectId(e.target.value)}
                />
                <Button type="submit" size="sm" variant="outline">
                  Inspect
                </Button>
              </form>
            </div>

            <form
              className="flex flex-wrap items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                setQuery(searchInput.trim());
                setPage(1);
              }}
            >
              <div className="relative w-52">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Case number…"
                  className="pl-8"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                />
              </div>
              <Select
                aria-label="Status filter"
                className="w-40"
                disabled={view === 'closed'}
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value as CaseStatus | '');
                  setPage(1);
                }}
              >
                <option value="">All statuses</option>
                {CASE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {formatEnumLabel(s)}
                  </option>
                ))}
              </Select>
              <Select
                aria-label="Priority filter"
                className="w-36"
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
                aria-label="Department filter"
                className="w-44"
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
              <Select
                aria-label="Sort cases"
                className="w-40"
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
                Filter
              </Button>
              {hasFilters && (
                <Button type="button" size="sm" variant="ghost" onClick={clearFilters}>
                  Clear
                </Button>
              )}
              <Button
                type="button"
                size="icon"
                variant="outline"
                aria-label="Refresh"
                onClick={() => void load()}
              >
                <RefreshCw className="h-4 w-4" />
              </Button>
            </form>
          </CardHeader>

          <CardContent className="p-0">
            {loading ? (
              <TableSkeleton rows={6} columns={7} />
            ) : items.length === 0 ? (
              <div className="p-6">
                <EmptyState title="No cases found" description="Try adjusting your filters." />
              </div>
            ) : (
              <>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Case</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Priority</TableHead>
                      <TableHead>Coordinator</TableHead>
                      <TableHead>Departments</TableHead>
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
                        <TableCell>
                          <StatusBadge status={item.status} />
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={item.priority} />
                        </TableCell>
                        <TableCell className="text-xs">
                          {item.coordinator ?? (
                            <span className="text-amber-700 font-medium">Unassigned</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            {item.departments.map((d) => (
                              <Badge key={d} variant="secondary" className="text-[11px]">
                                {d}
                              </Badge>
                            ))}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {item.resolvedTaskCount} / {item.taskCount}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {formatDate(item.submittedAt)}
                        </TableCell>
                        <TableCell className="text-right">
                          {item.id ? (
                            <Button asChild size="sm" variant="outline">
                              <Link href={`/admin/cases/${item.id}`}>Inspect</Link>
                            </Button>
                          ) : (
                            <span className="text-xs text-muted-foreground">{item.nextAction}</span>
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
      </div>
    </AppShell>
  );
}
