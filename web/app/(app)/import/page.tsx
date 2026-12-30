import type { Metadata } from 'next';
import { ImportFlow } from '@/components/import-flow';

export const metadata: Metadata = { title: 'Importar vaga · Shiori' };

export default function ImportPage() {
  return (
    <section className="mx-auto grid w-full max-w-[712px] gap-6">
      <div className="grid gap-1">
        <h1 className="t-h1">Importar vaga</h1>
        <p className="t-small text-muted-foreground">
          Cole o link ou o texto. O modelo extrai os dados e você revisa antes de salvar.
        </p>
      </div>
      <ImportFlow />
    </section>
  );
}
