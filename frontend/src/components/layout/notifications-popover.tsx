'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bell, CheckCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/context/auth-context';
import { formatDateTime } from '@/lib/format';
import { notificationsService } from '@/services/notifications.service';
import type { NotificationItem, UserRole } from '@/types';

function notificationHref(item: NotificationItem, role: UserRole): string {
  if (role === 'DEPARTMENT_STAFF' && item.taskId) {
    return `/department/tasks/${item.taskId}`;
  }
  if (item.caseId) {
    if (role === 'STUDENT') return `/student/cases/${item.caseId}`;
    if (role === 'COORDINATOR') return `/coordinator/cases/${item.caseId}`;
    if (role === 'SUPER_ADMIN') return `/admin/cases/${item.caseId}`;
  }
  return '/notifications';
}

export function NotificationsPopover() {
  const { user } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const loadNotifications = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const data = await notificationsService.list({ page: 1, limit: 8 });
      setItems(data.items);
      setUnreadCount(data.unreadCount);
    } catch {
      // Silently ignore background poll failures
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadNotifications();
    const timer = window.setInterval(() => {
      void loadNotifications();
    }, 30000);
    return () => window.clearInterval(timer);
  }, [loadNotifications]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const handleOpenItem = async (item: NotificationItem) => {
    if (!user) return;
    if (!item.readAt) {
      try {
        await notificationsService.markRead(item.id);
        setItems((prev) =>
          prev.map((row) => (row.id === item.id ? { ...row, readAt: new Date().toISOString() } : row)),
        );
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch {
        // Ignore read error
      }
    }
    setOpen(false);
    router.push(notificationHref(item, user.role));
  };

  const handleMarkAll = async () => {
    try {
      await notificationsService.markAllRead();
      setItems((prev) => prev.map((row) => ({ ...row, readAt: row.readAt ?? new Date().toISOString() })));
      setUnreadCount(0);
    } catch {
      // Ignore
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Notifications"
        className="relative"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) void loadNotifications();
        }}
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </Button>

      {open && (
        <div className="absolute right-0 z-40 mt-2 w-80 overflow-hidden rounded-xl border bg-card shadow-lg sm:w-96">
          <div className="flex items-center justify-between border-b px-4 py-3">
            <span className="text-sm font-semibold">Notifications</span>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <Button type="button" variant="ghost" size="sm" onClick={() => void handleMarkAll()}>
                  <CheckCheck className="h-3.5 w-3.5" />
                  Mark all read
                </Button>
              )}
            </div>
          </div>

          <div className="max-h-96 divide-y overflow-y-auto">
            {loading && items.length === 0 ? (
              <p className="p-4 text-center text-xs text-muted-foreground">Loading…</p>
            ) : items.length === 0 ? (
              <p className="p-6 text-center text-xs text-muted-foreground">
                You have no notifications yet.
              </p>
            ) : (
              items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void handleOpenItem(item)}
                  className={`block w-full px-4 py-3 text-left transition-colors hover:bg-muted/50 ${
                    !item.readAt ? 'bg-accent/40' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-semibold text-foreground">{item.title}</p>
                    {!item.readAt && (
                      <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary" />
                    )}
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{item.body}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {formatDateTime(item.createdAt)}
                  </p>
                </button>
              ))
            )}
          </div>

          <div className="border-t bg-muted/30 px-4 py-2 text-center">
            <Link
              href="/notifications"
              onClick={() => setOpen(false)}
              className="text-xs font-medium text-primary hover:underline"
            >
              View all notifications
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
