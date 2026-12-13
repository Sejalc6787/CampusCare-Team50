'use client';

import { useCallback, useEffect, useState } from 'react';
import { Eye, RefreshCw, Search } from 'lucide-react';
import { useDebounce } from '@/hooks/use-debounce';
import { AppShell } from '@/components/layout/app-shell';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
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
import { formatDateTime } from '@/lib/format';
import { adminService } from '@/services/admin.service';
import { formatApiError } from '@/services/api';
import type { AuditLogItem } from '@/types';

export function AdminAuditLogs() {
  const [actionInput, setActionInput] = useState('');
  const [actorInput, setActorInput] = useState('');
  const [action, setAction] = useState('');
  const [actor, setActor] = useState('');
  const debouncedAction = useDebounce(actionInput, 350);
  const [resourceType, setResourceType] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<AuditLogItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedLog, setSelectedLog] = useState<AuditLogItem | null>(null);

  useEffect(() => {
    setAction(debouncedAction.trim());
    setPage(1);
  }, [debouncedAction]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminService.listAuditLogs({
        action: action || undefined,
        actor: actor || undefined,
        resourceType: resourceType || undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        page,
        limit: 25,
      });
      setItems(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(formatApiError(err, 'Unable to load audit logs.'));
    } finally {
      setLoading(false);
    }
  }, [action, actor, resourceType, dateFrom, dateTo, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const hasFilters = Boolean(action || actor || resourceType || dateFrom || dateTo);

  const clearFilters = () => {
    setActionInput('');
    setActorInput('');
    setAction('');
    setActor('');
    setResourceType('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  return (
    <AppShell
      title="Audit Logs"
      subtitle="Immutable trail of administrative, case, and task actions (viewing audit logs is itself audited)"
    >
      <div className="space-y-4">
        {error && <Alert variant="destructive">{error}</Alert>}

        <Card>
          <CardHeader className="space-y-3">
            <form
              className="flex flex-wrap items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                setAction(actionInput.trim());
                setActor(actorInput.trim());
                setPage(1);
              }}
            >
              <div className="relative min-w-[200px] flex-1">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Event type (e.g. CASE_CLOSED, ROLE_CHANGED)…"
                  className="pl-8"
                  value={actionInput}
                  onChange={(e) => setActionInput(e.target.value)}
                />
              </div>

              <Input
                placeholder="Actor UUID (optional)…"
                className="w-52 font-mono text-xs"
                value={actorInput}
                onChange={(e) => setActorInput(e.target.value)}
              />

              <Select
                aria-label="Resource type"
                className="w-40"
                value={resourceType}
                onChange={(e) => {
                  setResourceType(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All resources</option>
                <option value="CASE">CASE</option>
                <option value="TASK">TASK</option>
                <option value="USER">USER</option>
                <option value="DEPARTMENT">DEPARTMENT</option>
                <option value="AUDIT_LOG">AUDIT_LOG</option>
              </Select>

              <Button type="submit" size="sm" variant="secondary">
                Filter
              </Button>
              <Button type="button" size="icon" variant="outline" onClick={() => void load()}>
                <RefreshCw className="h-4 w-4" />
              </Button>
            </form>

            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <label className="flex items-center gap-1.5">
                <span>From</span>
                <Input
                  type="date"
                  aria-label="Audit logs from date"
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
                  aria-label="Audit logs to date"
                  className="h-8 w-36 text-xs"
                  value={dateTo}
                  onChange={(e) => {
                    setDateTo(e.target.value);
                    setPage(1);
                  }}
                />
              </label>
              {hasFilters && (
                <Button type="button" size="sm" variant="ghost" onClick={clearFilters}>
                  Clear filters
                </Button>
              )}
            </div>
          </CardHeader>

          <CardContent className="p-0">
            {loading ? (
              <TableSkeleton rows={6} columns={4} />
            ) : items.length === 0 ? (
              <div className="p-6">
                <EmptyState title="No audit events matched" />
              </div>
            ) : (
              <>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Timestamp</TableHead>
                      <TableHead>Event</TableHead>
                      <TableHead>Actor ID</TableHead>
                      <TableHead>Metadata Preview</TableHead>
                      <TableHead className="text-right">Details</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((log) => (
                      <TableRow key={log.id}>
                        <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                          {formatDateTime(log.createdAt)}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={log.eventType} />
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {log.actorId ? `${log.actorId.slice(0, 8)}…` : 'System'}
                        </TableCell>
                        <TableCell className="max-w-md">
                          <code className="block truncate rounded bg-muted/60 px-2 py-1 font-mono text-[11px] text-muted-foreground">
                            {log.metadata ? JSON.stringify(log.metadata) : '—'}
                          </code>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setSelectedLog(log)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Inspect
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <Pagination page={page} limit={25} total={total} onPageChange={setPage} />
              </>
            )}
          </CardContent>
        </Card>

        <Dialog
          open={Boolean(selectedLog)}
          onClose={() => setSelectedLog(null)}
          title={selectedLog ? `Audit Event — ${selectedLog.eventType}` : 'Audit Event'}
          description={selectedLog ? formatDateTime(selectedLog.createdAt) : undefined}
          maxWidthClass="max-w-xl"
        >
          {selectedLog && (
            <div className="space-y-3 text-xs">
              <div className="grid gap-2 rounded-lg border bg-muted/30 p-3 sm:grid-cols-2">
                <div>
                  <span className="text-muted-foreground">Event ID:</span>
                  <p className="font-mono text-foreground">{selectedLog.id}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Actor ID:</span>
                  <p className="font-mono text-foreground">{selectedLog.actorId ?? 'System'}</p>
                </div>
                {selectedLog.caseId && (
                  <div>
                    <span className="text-muted-foreground">Case ID:</span>
                    <p className="font-mono text-foreground">{selectedLog.caseId}</p>
                  </div>
                )}
                {selectedLog.taskId && (
                  <div>
                    <span className="text-muted-foreground">Task ID:</span>
                    <p className="font-mono text-foreground">{selectedLog.taskId}</p>
                  </div>
                )}
              </div>

              <div>
                <p className="mb-1 font-semibold text-foreground">Metadata JSON</p>
                <pre className="max-h-72 overflow-auto rounded-lg border bg-slate-950 p-3 font-mono text-[11px] text-slate-100">
                  {JSON.stringify(selectedLog.metadata ?? {}, null, 2)}
                </pre>
              </div>
            </div>
          )}
        </Dialog>
      </div>
    </AppShell>
  );
}
