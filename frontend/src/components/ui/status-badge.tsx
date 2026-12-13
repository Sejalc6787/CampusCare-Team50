import { cn } from '@/lib/utils';
import { formatEnumLabel } from '@/lib/format';

const STATUS_STYLES: Record<string, string> = {
  SUBMITTED: 'border-sky-200 bg-sky-50 text-sky-800',
  UNDER_REVIEW: 'border-indigo-200 bg-indigo-50 text-indigo-800',
  WAITING_FOR_STUDENT: 'border-amber-200 bg-amber-50 text-amber-900',
  WAITING_FOR_INFORMATION: 'border-amber-200 bg-amber-50 text-amber-900',
  WAITING_FOR_DEPARTMENT: 'border-amber-200 bg-amber-50 text-amber-900',
  ASSIGNED: 'border-blue-200 bg-blue-50 text-blue-800',
  IN_PROGRESS: 'border-cyan-200 bg-cyan-50 text-cyan-900',
  READY_TO_CLOSE: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  COMPLETED: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  CLOSED: 'border-slate-200 bg-slate-100 text-slate-700',
  REOPENED: 'border-violet-200 bg-violet-50 text-violet-800',
  REJECTED: 'border-rose-200 bg-rose-50 text-rose-800',
  PENDING: 'border-slate-200 bg-slate-100 text-slate-700',
  NOT_STARTED: 'border-slate-200 bg-slate-100 text-slate-700',
  CANCELLED: 'border-rose-200 bg-rose-50 text-rose-800',
  WAIVED: 'border-slate-200 bg-slate-100 text-slate-600',
  OPEN: 'border-amber-200 bg-amber-50 text-amber-900',
  HANDLED: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  LOW: 'border-slate-200 bg-slate-50 text-slate-700',
  NORMAL: 'border-sky-200 bg-sky-50 text-sky-800',
  HIGH: 'border-orange-200 bg-orange-50 text-orange-800',
  URGENT: 'border-red-200 bg-red-50 text-red-800',
};

export function StatusBadge({
  status,
  label,
  className,
}: {
  status: string;
  label?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
        STATUS_STYLES[status] ?? 'border-slate-200 bg-slate-100 text-slate-700',
        className,
      )}
    >
      {label ?? formatEnumLabel(status)}
    </span>
  );
}
