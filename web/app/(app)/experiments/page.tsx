import { Plus } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { FormAlert } from '@/components/form-alert';
import { NewExperiment } from '@/components/new-experiment';
import { ExperimentPill } from '@/components/status-pill';
import { buttonVariants } from '@/components/ui/button';
import { apiFetch } from '@/lib/api';
import { variantColor } from '@/lib/experiment-colors';
import type { ExperimentListItem } from '@/lib/experiments';
import { applicationsCountLabel, experimentStageLabel } from '@/lib/labels';
import { cn } from '@/lib/utils';

export const metadata: Metadata = { title: 'Experimentos · Shiori' };

type SearchParams = PageProps<'/experiments'>['searchParams'];

// RF14: list and create.
export default function ExperimentsPage({ searchParams }: PageProps<'/experiments'>) {
  return (
    <section className="grid gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="grid gap-1">
          <h1 className="t-h1">Experimentos</h1>
          <p className="t-small text-muted-foreground">
            Compare abordagens de candidatura, como currículo escrito por você contra gerado por IA.
          </p>
        </div>
        <Suspense>
          <NewExperimentLink searchParams={searchParams} />
        </Suspense>
      </div>
      <Suspense>
        <NewExperimentSection searchParams={searchParams} />
      </Suspense>
      {/* Reads the session cookie, so it must stream behind a boundary. */}
      <Suspense fallback={<p className="t-small text-muted-foreground">Carregando…</p>}>
        <ExperimentsList />
      </Suspense>
    </section>
  );
}

// Hidden while the form is open: one primary button per screen.
async function NewExperimentLink({ searchParams }: { searchParams: SearchParams }) {
  if ((await searchParams).new === '1') return null;
  return (
    <Link href="/experiments?new=1" className={buttonVariants()}>
      <Plus aria-hidden />
      Novo experimento
    </Link>
  );
}

async function NewExperimentSection({ searchParams }: { searchParams: SearchParams }) {
  return (await searchParams).new === '1' ? <NewExperiment /> : null;
}

async function ExperimentsList() {
  const res = await apiFetch('/experiments');
  if (!res.ok) {
    console.error(`Loading experiments failed (${res.status})`);
    return (
      <FormAlert>
        Não foi possível carregar os experimentos. Recarregue a página para tentar de novo.
      </FormAlert>
    );
  }
  const { experiments } = (await res.json()) as { experiments: ExperimentListItem[] };
  if (experiments.length === 0) {
    return (
      <p className="rounded-xl border bg-card p-6 text-center text-muted-foreground">
        Nenhum experimento ainda. Crie o primeiro para comparar duas abordagens.
      </p>
    );
  }
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {experiments.map((experiment) => (
        <li key={experiment.id} className="min-w-0">
          <Link
            href={`/experiments/${experiment.id}`}
            className="grid h-full grid-cols-1 content-start gap-4 rounded-xl border bg-card p-5 transition-colors hover:bg-sunken/60"
          >
            <div className="grid gap-1">
              <div className="flex items-start justify-between gap-3">
                <h2 className="t-h2 min-w-0 break-words">{experiment.name}</h2>
                <ExperimentPill status={experiment.status} />
              </div>
              <p className="text-xs text-muted-foreground">
                Etapa medida: {experimentStageLabel(experiment.stage).toLowerCase()} ·{' '}
                {applicationsCountLabel(
                  experiment.variants.reduce((sum, v) => sum + v.count, 0),
                  false,
                )}
              </p>
            </div>
            <ul className="grid grid-cols-1 gap-1.5">
              {experiment.variants.map((variant, i) => (
                <li key={variant.id} className="flex items-center gap-2 t-small">
                  <span
                    aria-hidden
                    className={cn('size-2.5 shrink-0 rounded-[2px]', variantColor(i))}
                  />
                  <span className="min-w-0 flex-1 truncate">
                    {variant.name}
                    {variant.description && (
                      <span className="text-muted-foreground"> · {variant.description}</span>
                    )}
                  </span>
                  <span className="num shrink-0">{variant.count}</span>
                </li>
              ))}
            </ul>
          </Link>
        </li>
      ))}
    </ul>
  );
}
