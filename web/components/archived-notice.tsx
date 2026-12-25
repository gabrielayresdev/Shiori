'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { formatDateTime } from '@/lib/format';
import type { ArchiveReason } from '@/lib/job-data';
import { ARCHIVE_REASON_LABEL, restoreErrorMessage } from '@/lib/labels';

type Props = {
  applicationId: number;
  archivedAt: string;
  reason: ArchiveReason | null;
  onChanged: () => void;
};

// RF17: an assistant archived this job through the MCP server; the user can
// bring it back. The list reloads from the server (the row leaves the filter),
// and so do the details: a row opened outside the filter stays mounted.
export function ArchivedNotice({ applicationId, archivedAt, reason, onChanged }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function restore() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/applications/${applicationId}/restore`, { method: 'POST' });
      if (res.status === 401) {
        router.push('/login');
        return;
      }
      if (!res.ok) {
        setError(restoreErrorMessage(await res.json().catch(() => ({}))));
        setBusy(false);
        return;
      }
      setBusy(false);
      onChanged();
      router.refresh();
    } catch {
      setError(restoreErrorMessage({ code: 'UPSTREAM_UNAVAILABLE' }));
      setBusy(false);
    }
  }

  return (
    <div className="grid justify-items-start gap-2 rounded-md border bg-card px-3 py-2">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm">
          Arquivada via IA em <time dateTime={archivedAt}>{formatDateTime(archivedAt)}</time>
          {reason && `. Motivo: ${ARCHIVE_REASON_LABEL[reason]}`}
        </span>
        <Button type="button" variant="outline" size="sm" disabled={busy} onClick={restore}>
          Restaurar
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
