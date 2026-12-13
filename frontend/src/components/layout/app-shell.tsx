'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  Bell,
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FilePlus2,
  FolderKanban,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  UserCircle2,
  Users,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/context/auth-context';
import { roleHomePath, roleLabel } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { UserRole } from '@/types';
import { NotificationsPopover } from './notifications-popover';

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  exact?: boolean;
}

interface NavGroup {
  group: string;
  items: NavItem[];
}

const ROLE_NAV_GROUPS: Record<UserRole, NavGroup[]> = {
  STUDENT: [
    {
      group: 'Workspace',
      items: [
        { href: '/student', label: 'My Support Cases', icon: LayoutDashboard, exact: true },
        { href: '/student/new', label: 'New Support Request', icon: FilePlus2 },
      ],
    },
    {
      group: 'Account',
      items: [
        { href: '/notifications', label: 'Notifications', icon: Bell },
        { href: '/profile', label: 'Profile & Settings', icon: UserCircle2 },
      ],
    },
  ],
  DEPARTMENT_STAFF: [
    {
      group: 'Workspace',
      items: [{ href: '/department', label: 'Department Queue', icon: ClipboardCheck, exact: true }],
    },
    {
      group: 'Account',
      items: [
        { href: '/notifications', label: 'Notifications', icon: Bell },
        { href: '/profile', label: 'Profile & Settings', icon: UserCircle2 },
      ],
    },
  ],
  COORDINATOR: [
    {
      group: 'Workspace',
      items: [{ href: '/coordinator', label: 'Case Workbench', icon: FolderKanban, exact: true }],
    },
    {
      group: 'Account',
      items: [
        { href: '/notifications', label: 'Notifications', icon: Bell },
        { href: '/profile', label: 'Profile & Settings', icon: UserCircle2 },
      ],
    },
  ],
  SUPER_ADMIN: [
    {
      group: 'Oversight',
      items: [
        { href: '/admin', label: 'Operations Overview', icon: BarChart3, exact: true },
        { href: '/admin/cases', label: 'Case Registry', icon: FolderKanban },
        { href: '/coordinator', label: 'Coordinator Workbench', icon: ClipboardCheck },
      ],
    },
    {
      group: 'Administration',
      items: [
        { href: '/admin/departments', label: 'Departments', icon: Building2 },
        { href: '/admin/users', label: 'Users & Scopes', icon: Users },
        { href: '/admin/audit-logs', label: 'Audit Logs', icon: ShieldCheck },
      ],
    },
    {
      group: 'Account',
      items: [
        { href: '/notifications', label: 'Notifications', icon: Bell },
        { href: '/profile', label: 'Profile & Settings', icon: UserCircle2 },
      ],
    },
  ],
};

export function AppShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  const navGroups = user ? ROLE_NAV_GROUPS[user.role] : [];

  const isNavActive = useCallback(
    (item: NavItem) => {
      if (item.exact) return pathname === item.href;
      return pathname === item.href || pathname.startsWith(`${item.href}/`);
    },
    [pathname],
  );

  useEffect(() => {
    if (!profileMenuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [profileMenuOpen]);

  const initials = user
    ? user.name
        .split(' ')
        .map((part) => part[0])
        .filter(Boolean)
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : 'CC';

  const renderSidebar = (isMobile = false) => {
    const isCompact = !isMobile && collapsed;
    return (
      <div className="flex h-full flex-col bg-card">
        {/* Brand Header */}
        <div
          className={cn(
            'flex h-16 items-center border-b px-4',
            isCompact ? 'justify-center' : 'justify-between',
          )}
        >
          <Link
            href={user ? roleHomePath(user.role) : '/'}
            onClick={() => setMobileOpen(false)}
            className="flex min-w-0 items-center gap-2.5"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <GraduationCap className="h-5 w-5" />
            </div>
            {!isCompact && (
              <div className="min-w-0">
                <p className="truncate text-sm font-bold tracking-tight text-foreground">
                  CampusCare
                </p>
                {user && (
                  <p className="truncate text-[11px] font-medium text-primary">
                    {roleLabel(user.role)}
                  </p>
                )}
              </div>
            )}
          </Link>

          {!isMobile && (
            <button
              type="button"
              onClick={() => setCollapsed((prev) => !prev)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground lg:inline-flex"
            >
              {collapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronLeft className="h-4 w-4" />
              )}
            </button>
          )}
        </div>

        {/* Grouped Navigation */}
        <nav className="flex-1 space-y-5 overflow-y-auto p-3" aria-label="Workspace navigation">
          {navGroups.map((group) => (
            <div key={group.group} className="space-y-1">
              {!isCompact && (
                <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {group.group}
                </p>
              )}
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isNavActive(item);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={isCompact ? item.label : undefined}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all',
                      isCompact && 'justify-center px-2',
                      active
                        ? 'bg-primary text-primary-foreground shadow-sm'
                        : 'text-muted-foreground hover:bg-accent/70 hover:text-foreground',
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {!isCompact && <span className="truncate">{item.label}</span>}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Bottom Profile & Sign Out */}
        {user && (
          <div className="border-t p-3">
            <Link
              href="/profile"
              onClick={() => setMobileOpen(false)}
              title={isCompact ? `${user.name} (${roleLabel(user.role)})` : undefined}
              className={cn(
                'flex items-center gap-2.5 rounded-xl bg-muted/60 p-2.5 transition-colors hover:bg-accent',
                isCompact && 'justify-center p-2',
              )}
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                {initials}
              </div>
              {!isCompact && (
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-foreground">{user.name}</p>
                  <p className="truncate text-[11px] text-muted-foreground">{user.email}</p>
                </div>
              )}
            </Link>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              title={isCompact ? 'Sign Out' : undefined}
              className={cn(
                'mt-2 w-full text-muted-foreground hover:bg-rose-50 hover:text-rose-700',
                isCompact ? 'justify-center px-2' : 'justify-start',
              )}
              onClick={() => void logout()}
            >
              <LogOut className="h-4 w-4 shrink-0" />
              {!isCompact && <span>Sign Out</span>}
            </Button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={cn(
          'hidden shrink-0 border-r bg-card transition-all duration-200 lg:block',
          collapsed ? 'w-[74px]' : 'w-64',
        )}
      >
        {renderSidebar(false)}
      </aside>

      {/* Mobile / Tablet Hamburger Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-card shadow-2xl">
            <div className="absolute right-2 top-3.5">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            {renderSidebar(true)}
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b bg-card/95 px-4 backdrop-blur-sm sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold tracking-tight text-foreground sm:text-lg">
                {title}
              </h1>
              {subtitle && (
                <p className="hidden truncate text-xs text-muted-foreground sm:block">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {actions}
            <NotificationsPopover />

            {user && (
              <div ref={profileRef} className="relative">
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((prev) => !prev)}
                  aria-label="Open profile menu"
                  className="flex items-center gap-2 rounded-full border bg-background py-1 pl-1.5 pr-2.5 text-left transition-colors hover:bg-muted/60"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                    {initials}
                  </span>
                  <span className="hidden max-w-[120px] truncate text-xs font-semibold sm:inline">
                    {user.name}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                </button>

                {profileMenuOpen && (
                  <div className="absolute right-0 z-40 mt-2 w-64 overflow-hidden rounded-xl border bg-card p-2 shadow-lg">
                    <div className="border-b px-3 py-2.5">
                      <p className="truncate text-sm font-semibold text-foreground">{user.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                      <Badge variant="secondary" className="mt-1.5 text-[10px]">
                        {roleLabel(user.role)}
                      </Badge>
                    </div>
                    <div className="py-1">
                      <Link
                        href="/profile"
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                      >
                        <UserCircle2 className="h-4 w-4 text-primary" />
                        Profile &amp; Account Settings
                      </Link>
                      <Link
                        href="/notifications"
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                      >
                        <Bell className="h-4 w-4 text-primary" />
                        Notifications
                      </Link>
                    </div>
                    <div className="border-t pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          void logout();
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-50"
                      >
                        <LogOut className="h-4 w-4" />
                        Sign Out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
