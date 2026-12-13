'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCheck, ExternalLink } from 'lucide-react';
import { RouteGuard } from '@/components/auth/route-guard';
import { AppShell } from '@/components/layout/app-shell';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Pagination } from '@/components/ui/pagination';
import { StatusBadge } from '@/components/ui/status-badge';
import { useAuth } from '@/context/auth-context';
import { formatDateTime } from '@/lib/format';
import { formatApiError } from '@/services/api';
import { notificationsService } from '@/services/notifications.service';
import type { NotificationItem, UserRole } from '@/types';

function targetLink(item: NotificationItem, role: UserRole): string | null {
  if (role === 'DEPARTMENT_STAFF' && item.taskId) return `/department/tasks/${item.taskId}`;
  if (item.caseId) {
    if (role === 'STUDENT') return `/student/cases/${item.caseId}`;
    if (role === 'COORDINATOR') return `/coordinator/cases/${item.caseId}`;
    if (role === 'SUPER_ADMIN') return `/admin/cases/${item.caseId}`;
  }
  return null;
}

export default function NotificationsPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [total, setTotal] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await notificationsService.list({
        unread: unreadOnly ? true : undefined,
        page,
        limit: 20,
      });
      setItems(data.items);
      setTotal(data.total);
      setUnreadCount(data.unreadCount);
    } catch (err) {
      setError(formatApiError(err, 'Unable to load notifications.'));
    } finally {
      setLoading(false);
    }
  }, [unreadOnly, page]);

  useEffect(() => {
    if (user) void load();
  }, [user, load]);

  const handleMarkRead = async (id: string) => {
    try {
      await notificationsService.markRead(id);
      await load();
    } catch (err) {
      setError(formatApiError(err));
    }
  };

  const handleMarkAll = async () => {
    try {
      await notificationsService.markAllRead();
      await load();
    } catch (err) {
      setError(formatApiError(err));
    }
  };

  return (
    <RouteGuard>
      <AppShell
        title="Notifications"
        subtitle={`${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}`}
        actions={
          unreadCount > 0 ? (
            <Button type="button" variant="outline" size="sm" onClick={() => void handleMarkAll()}>
              <CheckCheck className="h-4 w-4" />
              Mark all read
            </Button>
          ) : undefined
        }
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant={!unreadOnly ? 'default' : 'outline'}
              onClick={() => {
                setUnreadOnly(false);
                setPage(1);
              }}
            >
              All
            </Button>
            <Button
              type="button"
              size="sm"
              variant={unreadOnly ? 'default' : 'outline'}
              onClick={() => {
                setUnreadOnly(true);
                setPage(1);
              }}
            >
              Unread ({unreadCount})
            </Button>
          </div>

          {error && <Alert variant="destructive">{error}</Alert>}

          <Card>
            <CardContent className="p-0">
              {loading ? (
                <div className="p-8 text-center text-sm text-muted-foreground">
                  Loading notifications…
                </div>
              ) : items.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    title={unreadOnly ? 'No unread notifications' : 'No notifications yet'}
                    description="Updates about your cases, tasks, and messages will appear here."
                  />
                </div>
              ) : (
                <div className="divide-y">
                  {items.map((item) => {
                    const href = user ? targetLink(item, user.role) : null;
                    return (
                      <div
                        key={item.id}
                        className={`flex flex-wrap items-start justify-between gap-4 p-4 ${
                          !item.readAt ? 'bg-accent/35' : ''
                        }`}
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold text-foreground">{item.title}</p>
                            <StatusBadge status={item.type} />
                            {!item.readAt && (
                              <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground">
                                New
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground">{item.body}</p>
                          <p className="text-xs text-muted-foreground">
                            {formatDateTime(item.createdAt)}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          {!item.readAt && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => void handleMarkRead(item.id)}
                            >
                              Mark read
                            </Button>
                          )}
                          {href && (
                            <Button
                              type="button"
                              size="sm"
                              onClick={async () => {
                                if (!item.readAt) {
                                  try {
                                    await notificationsService.markRead(item.id);
                                  } catch {
                                    // ignore
                                  }
                                }
                                router.push(href);
                              }}
                            >
                              Open
                              <ExternalLink className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {total > 0 && (
                <Pagination page={page} limit={20} total={total} onPageChange={setPage} />
              )}
            </CardContent>
          </Card>
        </div>
      </AppShell>
    </RouteGuard>
  );
}
