import { FormAlert } from '@/components/form-alert';
import { SectionCard } from '@/components/section-card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { variantColor } from '@/lib/experiment-colors';
import {
  type ExperimentResults,
  formatRate,
  funnelStages,
  MIN_RESPONSES,
  summarize,
  type VariantSummary,
} from '@/lib/experiments';
import { experimentStageLabel, STATUS_LABEL } from '@/lib/labels';
import { cn } from '@/lib/utils';

type Row = { label: string; value: (s: VariantSummary) => string };

// RF14, D8/D9: the results per variant, aggregated here from the API's
// per-application data. Rejections are split only in this view.
export function ExperimentResultsView({ results }: { results: ExperimentResults }) {
  const { experiment, variants } = results;

  if (variants.every((variant) => variant.applications.length === 0)) {
    return (
      <p className="rounded-xl border bg-card p-6 text-center text-muted-foreground">
        Nenhuma vaga neste experimento ainda.{' '}
        {experiment.stage
          ? `A variante é escolhida ao mudar uma vaga para "${experimentStageLabel(experiment.stage)}".`
          : 'Atribua uma variante pelos detalhes de uma vaga.'}
      </p>
    );
  }

  const columns = variants.map((variant, i) => ({
    id: variant.id,
    name: variant.name,
    description: variant.description,
    color: variantColor(i),
    summary: summarize(variant.applications, experiment.stage),
  }));
  const summaries = columns.map((c) => c.summary);
  const totalBase = summaries.reduce((sum, s) => sum + s.base, 0);
  const totalResponses = summaries.reduce((sum, s) => sum + s.responded, 0);
  const maxBase = Math.max(...summaries.map((s) => s.base));

  const funnel = [
    { label: experimentStageLabel(experiment.stage ?? 'applied'), count: baseOf },
    ...funnelStages(experiment.stage).map((stage) => ({
      label: STATUS_LABEL[stage],
      count: (s: VariantSummary) => s.reached[stage] ?? 0,
    })),
  ];
  const rate = (pick: (s: VariantSummary) => number) => (s: VariantSummary) =>
    formatRate(pick(s), s.base);
  const rows: Row[] = [
    { label: 'Tiveram resposta', value: rate((s) => s.responded) },
    { label: 'Aguardando resposta', value: rate((s) => s.waiting) },
    { label: 'Sem resposta (parada)', value: rate((s) => s.noResponse) },
    { label: 'Avançaram e seguem ativas', value: rate((s) => s.advancedActive) },
    { label: 'Com proposta', value: rate((s) => s.offer) },
    { label: 'Rejeitadas sem avançar', value: rate((s) => s.rejectedAtEntry) },
    { label: 'Rejeitadas depois de avançar', value: rate((s) => s.rejectedAfter) },
    ...(summaries.some((s) => s.beforeEntry > 0)
      ? [
          {
            label: experiment.stage ? 'Ainda não chegaram à etapa' : 'Ainda não enviadas',
            value: (s: VariantSummary) => String(s.beforeEntry),
          },
        ]
      : []),
  ];

  return (
    <>
      <ul className="grid gap-4 sm:grid-cols-2">
        {columns.map(({ id, name, description, color, summary }) => (
          <li key={id} className="grid min-w-0 content-start gap-2.5 rounded-xl border bg-card p-5">
            <div className="flex items-baseline gap-2 t-small">
              <Swatch className={color} />
              <span className="min-w-0 break-words">
                <span className="font-semibold">{name}</span>
                {description && <span className="text-muted-foreground"> · {description}</span>}
              </span>
            </div>
            <p className="flex items-baseline gap-2">
              <span className="font-mono text-[28px] leading-[34px] font-medium tabular-nums">
                {percent(summary.responded, summary.base)}
              </span>
              <span className="t-small text-muted-foreground">tiveram resposta</span>
            </p>
            <p className="text-xs text-muted-foreground">
              {summary.base}{' '}
              {experiment.stage && experiment.stage !== 'applied'
                ? `${summary.base === 1 ? 'chegou' : 'chegaram'} à etapa medida`
                : summary.base === 1
                  ? 'candidatura enviada'
                  : 'candidaturas enviadas'}
            </p>
          </li>
        ))}
      </ul>

      {totalBase > 0 && totalResponses < MIN_RESPONSES && (
        <FormAlert tone="info">
          Poucas respostas para concluir ({totalResponses} no total): diferenças assim podem ser
          acaso.
        </FormAlert>
      )}

      {totalBase > 0 && (
        <SectionCard
          title="Funil"
          action={
            <ul aria-label="Legenda" className="flex min-w-0 flex-wrap gap-x-4 gap-y-1">
              {columns.map(({ id, name, color }) => (
                <li key={id} className="flex min-w-0 items-center gap-1.5 text-xs">
                  <Swatch className={color} />
                  <span className="truncate">{name}</span>
                </li>
              ))}
            </ul>
          }
        >
          <dl className="grid gap-4">
            {funnel.map(({ label, count }) => (
              <div
                key={label}
                className="grid gap-x-4 gap-y-1.5 sm:grid-cols-[150px_minmax(0,1fr)] sm:items-center"
              >
                <dt className="t-small">{label}</dt>
                <dd className="grid gap-1">
                  {columns.map(({ id, name, color, summary }) => {
                    const value = count(summary);
                    return (
                      <div key={id} className="flex items-center gap-2">
                        <span
                          aria-hidden
                          className={cn('h-4 rounded-[2px]', value > 0 && 'min-w-1', color)}
                          // 6rem stays free for the numbers after the longest bar.
                          style={{ width: `calc((100% - 6rem) * ${value / maxBase})` }}
                        />
                        <span className="num text-xs whitespace-nowrap">
                          <span className="sr-only">{name}: </span>
                          {value}{' '}
                          <span className="text-muted-foreground">
                            · {percent(value, summary.base)}
                          </span>
                        </span>
                      </div>
                    );
                  })}
                </dd>
              </div>
            ))}
          </dl>
        </SectionCard>
      )}

      <div className="overflow-hidden rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Resultado</TableHead>
              {columns.map(({ id, name }) => (
                <TableHead key={id} className="max-w-40 truncate text-right" title={name}>
                  {name}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.label}>
                <TableCell className="t-small">{row.label}</TableCell>
                {columns.map(({ id, summary }) => (
                  <TableCell key={id} className="num text-right">
                    {row.value(summary)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <p className="text-xs text-muted-foreground">
        A variante é escolhida por você. Se uma versão foi para vagas mais alinhadas ao seu perfil,
        o resultado fica enviesado: tente alternar as variantes sem escolher pela vaga.
      </p>
    </>
  );
}

const baseOf = (s: VariantSummary) => s.base;

function percent(count: number, base: number): string {
  return base === 0 ? '—' : `${Math.round((count / base) * 100)}%`;
}

function Swatch({ className }: { className: string }) {
  return <span aria-hidden className={cn('size-2.5 shrink-0 rounded-[2px]', className)} />;
}
