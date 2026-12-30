import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

const STEPS = ['Link ou texto', 'Extraindo', 'Revisar'];

export function ImportSteps({ current }: { current: number }) {
  return (
    <ol aria-label="Etapas" className="flex flex-wrap items-center gap-2">
      {STEPS.map((label, i) => {
        const active = i === current;
        const done = i < current;
        return (
          <li
            key={label}
            aria-current={active ? 'step' : undefined}
            className="flex items-center gap-2"
          >
            <span
              className={cn(
                'grid size-5 place-items-center rounded-full text-[11px] font-semibold',
                active && 'bg-primary text-primary-foreground',
                done && 'bg-primary-soft text-primary',
                !active && !done && 'border border-border-strong text-muted-foreground',
              )}
            >
              {done ? <Check aria-label="Concluída" className="size-3" /> : i + 1}
            </span>
            <span className={cn('t-small', active ? 'font-medium' : 'text-muted-foreground')}>
              {label}
            </span>
            {i < STEPS.length - 1 && (
              <span aria-hidden className="ml-1 hidden h-px w-8 bg-border-strong sm:block" />
            )}
          </li>
        );
      })}
    </ol>
  );
}
