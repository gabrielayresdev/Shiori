'use client';

import { useRouter } from 'next/navigation';
import { ExperimentForm } from '@/components/experiment-form';
import { SectionCard } from '@/components/section-card';

// The create form, open while the URL is /experiments?new=1, so that the
// experiment page can link straight to it.
export function NewExperiment() {
  const router = useRouter();
  return (
    <SectionCard title="Novo experimento" className="max-w-2xl">
      <ExperimentForm
        onDone={() => {
          // The request may finish after the user has left this page.
          if (window.location.pathname === '/experiments') router.replace('/experiments');
        }}
      />
    </SectionCard>
  );
}
