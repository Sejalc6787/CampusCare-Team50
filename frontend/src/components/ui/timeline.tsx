import { Clock } from 'lucide-react';
import { formatDateTime, formatEnumLabel } from '@/lib/format';
import type { TimelineEntry } from '@/types';

export function Timeline({ entries }: { entries: TimelineEntry[] }) {
  if (!entries.length) {
    return <p className="text-sm text-muted-foreground">No timeline events recorded yet.</p>;
  }

  return (
    <ol className="relative space-y-4 border-l border-border pl-5">
      {entries.map((entry, idx) => {
        const meta = entry.metadata ?? {};
        const detailParts: string[] = [];
        if (typeof meta.departmentName === 'string') detailParts.push(meta.departmentName);
        if (typeof meta.taskNumber === 'string') detailParts.push(meta.taskNumber);
        if (typeof meta.from === 'string' && typeof meta.to === 'string') {
          detailParts.push(`${formatEnumLabel(meta.from)} → ${formatEnumLabel(meta.to)}`);
        } else if (typeof meta.to === 'string') {
          detailParts.push(formatEnumLabel(meta.to));
        }
        if (typeof meta.reason === 'string' && meta.reason.trim()) {
          detailParts.push(`Reason: ${meta.reason}`);
        }

        return (
          <li key={`${entry.createdAt}-${idx}`} className="relative">
            <span className="absolute -left-[25px] top-1 flex h-3 w-3 items-center justify-center rounded-full border-2 border-primary bg-background" />
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-sm font-medium text-foreground">
                {formatEnumLabel(entry.eventType)}
              </p>
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                <Clock className="h-3 w-3" />
                {formatDateTime(entry.createdAt)}
              </span>
            </div>
            {detailParts.length > 0 && (
              <p className="mt-0.5 text-xs text-muted-foreground">{detailParts.join(' · ')}</p>
            )}
          </li>
        );
      })}
    </ol>
  );
}
