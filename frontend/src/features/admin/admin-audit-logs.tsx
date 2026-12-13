'use client';

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { Select } from '@/components/ui/select';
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
  const [action, setAction] = useState('');
  const [resourceType, setResourceType] = useState('');
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<AuditLogItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminService.listAuditLogs({
        action: action || undefined,
        resourceType: resourceType || undefined,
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
  }, [action, resourceType, page]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <AppShell
      title="Audit Logs"
      subtitle="Immutable trail of administrative, case, and task actions (viewing audit logs is itself audited)"
    >
      <div className="space-y-4">
        {error && <Alert variant="destructive">{error}</Alert>}

        <Card>
          <CardHeader>
            <form
              className="flex flex-wrap items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                setAction(actionInput.trim());
                setPage(1);
              }}
            >
              <div className="relative min-w-[220px] flex-1">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Filter by event type (e.g. CASE_CLOSED, ROLE_CHANGED)…"
                  className="pl-8"
                  value={actionInput}
                  onChange={(e) => setActionInput(e.target.value)}
                />
              </div>

              <Select
                aria-label="Resource type"
                className="w-44"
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
          </CardHeader>

          <CardContent className="p-0">
            {loading ? (
              <div className="p-10 text-center text-sm text-muted-foreground">
                Loading audit logs…
              </div>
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
                      <TableHead>Details</TableHead>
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
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <Pagination page={page} limit={25} total={total} onPageChange={setPage} />
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
