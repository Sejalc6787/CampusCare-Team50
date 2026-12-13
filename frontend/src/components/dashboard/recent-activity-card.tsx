'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Bell, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/context/auth-context';
import { formatDateTime } from '@/lib/format';
import { notificationsService } from '@/services/notifications.service';
import type { NotificationItem, UserRole } from '@/types';

function targetHref(item: NotificationItem, role: UserRole): string {
  if (role === 'DEPARTMENT_STAFF' && item.taskId) return `/department/tasks/${item.taskId}`;
  if (item.caseId) {
    if (role === 'STUDENT') return `/student/cases/${item.caseId}`;
    if (role === 'COORDINATOR') return `/coordinator/cases/${item.caseId}`;
    if (role === 'SUPER_ADMIN') return `/admin/cases/${item.caseId}`;
  }
  return '/notifications';
}

export function RecentActivityCard({
  title = 'Recent Activity',
  description = 'Latest updates from your CampusCare workspace.',
  limit = 5,
}: {
  title?: string;
  description?: string;
  limit?: number;
}) {
  const { user } = useAuth();
  const router = useRouter();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await notificationsService.list({ page: 1, limit });
      setItems(res.items);
      setUnreadCount(res.unreadCount);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [user, limit]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <Card className="shadow-sm">
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <Bell className="h-4 w-4 text-primary" />
            {title}
            {unreadCount > 0 && (
              <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground">
                {unreadCount} new
              </span>
            )}
          </CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        <Button asChild variant="ghost" size="sm">
          <Link href="/notifications">
            View all
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </Button>
      </CardHeader>

      <CardContent>
        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, idx) => (
              <Skeleton key={idx} className="h-12 w-full" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <p className="py-4 text-center text-xs text-muted-foreground">
            No recent activity yet. Updates on your cases and tasks will appear here.
          </p>
        ) : (
          <div className="divide-y">
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={async () => {
                  if (!user) return;
                  if (!item.readAt) {
                    try {
                      await notificationsService.markRead(item.id);
                    } catch {
                      // ignore
                    }
                  }
                  router.push(targetHref(item, user.role));
                }}
                className={`flex w-full items-start justify-between gap-3 py-3 text-left transition-colors hover:bg-muted/40 ${
                  !item.readAt ? 'rounded-md bg-accent/35 px-2.5' : 'px-1'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    {!item.readAt && (
                      <span className="h-2 w-2 shrink-0 rounded-full bg-primary" />
                    )}
                    <p className="truncate text-sm font-medium text-foreground">{item.title}</p>
                  </div>
                  <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{item.body}</p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-muted-foreground">
                  <Clock className="h-3 w-3" />
                  {formatDateTime(item.createdAt)}
                </span>
              </button>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
