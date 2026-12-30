import { type ReactNode, useId } from 'react';
import { cn } from '@/lib/utils';

// Card with a ruled header (title, optional description and action), used by
// the import, experiments and settings screens.
export function SectionCard({
  title,
  description,
  action,
  children,
  className,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className={cn('min-w-0 overflow-hidden rounded-xl border bg-card', className)}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b px-5 py-3.5">
        <div className="min-w-0">
          <h2 id={id} className="t-h2">
            {title}
          </h2>
          {description && <p className="text-xs text-muted-foreground">{description}</p>}
        </div>
        {action}
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}
