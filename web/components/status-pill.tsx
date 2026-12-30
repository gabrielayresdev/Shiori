import { CalendarX2, Clock } from 'lucide-react';
import type { ReactNode } from 'react';
import type { ExperimentStatus } from '@/lib/experiments';
import type { Status } from '@/lib/job-data';
import {
  EXPERIMENT_STATUS_LABEL,
  EXPIRED_LABEL,
  STALE_LABEL,
  STATUS_LABEL,
  STATUS_PILL_CLASS,
} from '@/lib/labels';
import { cn } from '@/lib/utils';

// A filled pill with a dot, so color is never the only cue.
export function Pill({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex h-5 shrink-0 items-center gap-1.5 rounded-full px-2 text-xs font-medium whitespace-nowrap',
        className,
      )}
    >
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {children}
    </span>
  );
}

export function StatusPill({ status, className }: { status: Status; className?: string }) {
  return <Pill className={cn(STATUS_PILL_CLASS[status], className)}>{STATUS_LABEL[status]}</Pill>;
}

export function ExperimentPill({ status }: { status: ExperimentStatus }) {
  return (
    <Pill className={STATUS_PILL_CLASS[status === 'active' ? 'offer' : 'saved']}>
      {EXPERIMENT_STATUS_LABEL[status]}
    </Pill>
  );
}

// Flags are outlined and come after the status: dashed for "no answer"
// (something went quiet), solid vermilion for "deadline passed".
export function FlagPill({ flag }: { flag: 'stale' | 'expired' }) {
  const stale = flag === 'stale';
  const Icon = stale ? Clock : CalendarX2;
  return (
    <span
      className={cn(
        'inline-flex h-5 shrink-0 items-center gap-1 rounded-full border bg-card px-1.5 text-[11px] whitespace-nowrap',
        stale
          ? 'border-dashed border-flag-stale text-flag-stale'
          : 'border-flag-expired text-flag-expired',
      )}
    >
      <Icon aria-hidden className="size-3" />
      {stale ? STALE_LABEL : EXPIRED_LABEL}
    </span>
  );
}
