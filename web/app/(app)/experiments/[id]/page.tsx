import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { ExperimentActions } from '@/components/experiment-actions';
import { ExperimentResultsView } from '@/components/experiment-results';
import { FormAlert } from '@/components/form-alert';
import { ExperimentPill } from '@/components/status-pill';
import { buttonVariants } from '@/components/ui/button';
import { apiFetch } from '@/lib/api';
import type { ExperimentListItem, ExperimentResults } from '@/lib/experiments';
import { formatDate, todayInAppTz } from '@/lib/format';
import {
  applicationsCountLabel,
  EXPERIMENT_STATUS_LABEL,
  experimentStageLabel,
} from '@/lib/labels';
import { cn } from '@/lib/utils';

export const metadata: Metadata = { title: 'Experimento · Shiori' };

type Params = PageProps<'/experiments/[id]'>['params'];

// RF14: results of one experiment, with the others at the side.
export default function ExperimentPage({ params }: PageProps<'/experiments/[id]'>) {
  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_280px]">
      {/* Both read the session cookie, so they must stream behind boundaries. */}
      <Suspense fallback={<p className="t-small text-muted-foreground">Carregando…</p>}>
        <Results params={params} />
      </Suspense>
      <aside className="grid min-w-0 gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="t-h2">Experimentos</h2>
          <Link
            href="/experiments?new=1"
            aria-label="Novo experimento"
            // cn: the variant's border color must override the base one.
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
          >
            Novo
          </Link>
        </div>
        <Suspense fallback={<p className="t-small text-muted-foreground">Carregando…</p>}>
          <ExperimentsNav params={params} />
        </Suspense>
      </aside>
    </div>
  );
}

async function Results({ params }: { params: Params }) {
  const { id } = await params;
  // Same rule as the API's RouteIdSchema: a bad id is a 404 page, not a 400.
  if (!/^[1-9]\d{0,9}$/.test(id)) notFound();
  const res = await apiFetch(`/experiments/${id}/results`);
  if (res.status === 404 || res.status === 400) notFound();
  if (!res.ok) {
    console.error(`Loading experiment results failed (${res.status})`);
    return (
      <FormAlert>
        Não foi possível carregar o experimento. Recarregue a página para tentar de novo.
      </FormAlert>
    );
  }
  const results = (await res.json()) as ExperimentResults;
  const { experiment, variants } = results;
  const total = variants.reduce((sum, v) => sum + v.applications.length, 0);
  return (
    <div className="grid min-w-0 gap-6">
      <nav aria-label="Trilha" className="t-small break-words text-muted-foreground">
        <Link
          href="/experiments"
          className="text-primary underline decoration-border-strong underline-offset-4 hover:decoration-current"
        >
          Experimentos
        </Link>{' '}
        / {experiment.name}
      </nav>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="grid min-w-0 gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="t-h1 min-w-0 break-words">{experiment.name}</h1>
            <ExperimentPill status={experiment.status} />
          </div>
          <p className="t-small text-muted-foreground">
            Etapa medida: {experimentStageLabel(experiment.stage).toLowerCase()} · desde{' '}
            {formatDate(todayInAppTz(Date.parse(experiment.createdAt)))} ·{' '}
            {applicationsCountLabel(total, false)}
          </p>
          {experiment.hypothesis && (
            <p className="t-small whitespace-pre-wrap">Hipótese: {experiment.hypothesis}</p>
          )}
        </div>
        <ExperimentActions id={experiment.id} status={experiment.status} />
      </div>
      <ExperimentResultsView results={results} />
    </div>
  );
}

async function ExperimentsNav({ params }: { params: Params }) {
  const [{ id }, res] = await Promise.all([params, apiFetch('/experiments')]);
  if (!res.ok) {
    console.error(`Loading experiments failed (${res.status})`);
    return <FormAlert>Não foi possível carregar os experimentos.</FormAlert>;
  }
  const { experiments } = (await res.json()) as { experiments: ExperimentListItem[] };
  return (
    <ul className="divide-y overflow-hidden rounded-xl border bg-card">
      {experiments.map((experiment) => {
        const current = String(experiment.id) === id;
        return (
          <li key={experiment.id}>
            <Link
              href={`/experiments/${experiment.id}`}
              aria-current={current ? 'page' : undefined}
              className={cn(
                'grid gap-1 px-4 py-3 transition-colors',
                current ? 'bg-sunken' : 'hover:bg-sunken/60',
              )}
            >
              <span className="t-small truncate font-medium">{experiment.name}</span>
              <span className="text-xs text-muted-foreground">
                {EXPERIMENT_STATUS_LABEL[experiment.status]} ·{' '}
                {applicationsCountLabel(
                  experiment.variants.reduce((sum, v) => sum + v.count, 0),
                  false,
                )}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
