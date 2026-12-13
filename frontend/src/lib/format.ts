import type { UserRole } from '@/types';

export function roleHomePath(role: UserRole): string {
  switch (role) {
    case 'STUDENT':
      return '/student';
    case 'DEPARTMENT_STAFF':
      return '/department';
    case 'COORDINATOR':
      return '/coordinator';
    case 'SUPER_ADMIN':
      return '/admin';
  }
}

export function roleLabel(role: UserRole): string {
  switch (role) {
    case 'STUDENT':
      return 'Student';
    case 'DEPARTMENT_STAFF':
      return 'Department Staff';
    case 'COORDINATOR':
      return 'Coordinator';
    case 'SUPER_ADMIN':
      return 'Super Admin';
  }
}

export function formatEnumLabel(value: string): string {
  return value
    .toLowerCase()
    .split('_')
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ''))
    .join(' ');
}

export function formatDateTime(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function formatDate(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
  }).format(date);
}

export function isOverdue(dueAt?: string | null, status?: string): boolean {
  if (!dueAt) return false;
  if (status && ['COMPLETED', 'CANCELLED', 'WAIVED', 'CLOSED', 'REJECTED'].includes(status)) {
    return false;
  }
  return new Date(dueAt).getTime() < Date.now();
}

export function isoToDatetimeLocal(iso?: string | null): string {
  if (!iso) return toDatetimeLocalValue(3);
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return toDatetimeLocalValue(3);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function toDatetimeLocalValue(daysAhead = 3): string {
  const date = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  date.setMinutes(0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
