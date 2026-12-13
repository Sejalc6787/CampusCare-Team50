import type { ReactNode } from 'react';
import { Card, CardContent } from './card';
import { cn } from '@/lib/utils';

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'default',
  active = false,
  onClick,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: ReactNode;
  tone?: 'default' | 'warning' | 'danger' | 'success';
  active?: boolean;
  onClick?: () => void;
}) {
  const toneStyles = {
    default: 'border-border',
    warning: 'border-amber-200 bg-amber-50/50',
    danger: 'border-rose-200 bg-rose-50/50',
    success: 'border-emerald-200 bg-emerald-50/50',
  }[tone];

  const iconStyles = {
    default: 'bg-muted/80 text-muted-foreground',
    warning: 'bg-amber-100 text-amber-800',
    danger: 'bg-rose-100 text-rose-800',
    success: 'bg-emerald-100 text-emerald-800',
  }[tone];

  const cardBody = (
    <Card
      className={cn(
        'shadow-sm transition-all duration-150',
        toneStyles,
        onClick && 'cursor-pointer hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md',
        active && 'ring-2 ring-primary ring-offset-1',
      )}
    >
      <CardContent className="flex items-start justify-between gap-3 p-5">
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {label}
          </p>
          <p className="mt-1.5 text-2xl font-bold tracking-tight text-foreground">{value}</p>
          {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
        </div>
        {icon && <div className={cn('shrink-0 rounded-lg p-2.5', iconStyles)}>{icon}</div>}
      </CardContent>
    </Card>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className="w-full text-left focus:outline-none">
        {cardBody}
      </button>
    );
  }

  return cardBody;
}
