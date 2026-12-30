'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { FormAlert } from '@/components/form-alert';
import { ImportSteps } from '@/components/import-steps';
import { JobForm } from '@/components/job-form';
import { SectionCard } from '@/components/section-card';
import { Button } from '@/components/ui/button';
import { applicationHref } from '@/lib/anchors';
import { readImportHandoff } from '@/lib/bookmarklet';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { type ExtractResult, type JobData, MAX_RAW_TEXT } from '@/lib/job-data';
import { extractErrorMessage } from '@/lib/labels';
import { cn } from '@/lib/utils';

// Fetch errors: the page could not be read, so the user can paste the text.
const PASTE_REASONS = new Set(['blocked', 'empty', 'not_found', 'unreachable']);
const SETTINGS_REASONS = new Set(['llm_not_configured', 'invalid_api_key', 'llm_config_invalid']);

// Same limit as the API. Checked on submit, not with maxLength: the browser
// would cut a pasted link and could lose the job id.
const MAX_URL = 2048;

type Source = 'link' | 'text';

type Notice =
  | { kind: 'error' | 'info'; message: string }
  | { kind: 'duplicate'; applicationId: number; archived: boolean }
  | { kind: 'settings'; reason: string };

type State =
  | { kind: 'input'; notice?: Notice }
  | { kind: 'loading' }
  | { kind: 'review'; data: JobData; text: string }
  | { kind: 'manual'; text?: string };

export function ImportFlow() {
  const router = useRouter();
  const [url, setUrl] = useState('');
  const [pastedText, setPastedText] = useState('');
  const [source, setSource] = useState<Source>('link');
  const [state, setState] = useState<State>({ kind: 'input' });
  const [saving, setSaving] = useState(false);
  const handoffRead = useRef(false);
  const request = useRef<AbortController>(undefined);

  function showNotice(notice: Notice) {
    setState({ kind: 'input', notice });
  }

  async function extract(jobUrl: string, text?: string) {
    if (jobUrl.length > MAX_URL) {
      showNotice({ kind: 'error', message: extractErrorMessage({ reason: 'url_too_long' }) });
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setState({ kind: 'loading' });
    let res: Response;
    try {
      res = await fetch('/api/extract', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ url: jobUrl, ...(text ? { text } : {}) }),
        signal: controller.signal,
      });
    } catch {
      if (controller.signal.aborted) return;
      showNotice({
        kind: 'error',
        message: extractErrorMessage({ code: 'UPSTREAM_UNAVAILABLE' }),
      });
      return;
    }
    if (res.status === 401) {
      router.push('/login');
      return;
    }
    const body = (await res.json().catch(() => ({}))) as Partial<ExtractResult> & {
      reason?: string;
      code?: string;
      applicationId?: number;
      archived?: boolean;
    };
    // Canceled while the body was being read.
    if (controller.signal.aborted) return;
    if (res.ok && body.data) {
      setState({ kind: 'review', data: body.data, text: body.text ?? '' });
      return;
    }
    const reason = body.reason ?? '';
    if (res.status === 409 && body.applicationId !== undefined) {
      showNotice({
        kind: 'duplicate',
        applicationId: body.applicationId,
        archived: body.archived ?? false,
      });
    } else if (SETTINGS_REASONS.has(reason)) {
      showNotice({ kind: 'settings', reason });
    } else if (PASTE_REASONS.has(reason)) {
      setSource('text');
      showNotice({ kind: 'error', message: extractErrorMessage({ reason }) });
    } else if (reason === 'extraction_failed') {
      // The job text (fetched or pasted) is still worth keeping with the application.
      setState({ kind: 'manual', text: (body.text ?? text)?.slice(0, MAX_RAW_TEXT) });
    } else {
      showNotice({ kind: 'error', message: extractErrorMessage(body) });
    }
  }

  // The bookmarklet (Settings) opens /import#url=…&text=… from the job page.
  // Any site could open such a link, so it only fills the form: extraction
  // (which spends the user's LLM quota) waits for a click. The ref keeps
  // Strict Mode from reading it twice.
  useEffect(() => {
    if (handoffRead.current) return;
    handoffRead.current = true;
    const handoff = readImportHandoff(window.location.hash);
    if (!handoff) return;
    // Drop the fragment so a reload doesn't fill the form again.
    window.history.replaceState(null, '', window.location.pathname);
    /* eslint-disable react-hooks/set-state-in-effect -- one-time read of the URL fragment */
    setUrl(handoff.url);
    if (handoff.text) {
      setPastedText(handoff.text);
      setSource('text');
      const reason = handoff.url ? 'handoff' : 'handoff_no_url';
      setState({
        kind: 'input',
        notice: { kind: 'info', message: extractErrorMessage({ reason }) },
      });
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const jobUrl = url.trim();
    const text = pastedText.trim();
    // The link is needed with pasted text too: duplicates are found by it.
    if (!jobUrl || (source === 'text' && !text)) return;
    // Text left from another job must not show up if this link is blocked.
    if (source === 'link') setPastedText('');
    void extract(jobUrl, source === 'text' ? text : undefined);
  }

  // Back to the first step, keeping what was typed.
  function backToInput() {
    request.current?.abort();
    setState({ kind: 'input' });
  }

  function startOver() {
    setUrl('');
    setPastedText('');
    setSource('link');
    setState({ kind: 'input' });
  }

  return (
    <>
      <ImportSteps current={state.kind === 'input' ? 0 : state.kind === 'loading' ? 1 : 2} />

      {state.kind === 'input' && (
        <form onSubmit={onSubmit} className="grid gap-4 rounded-xl border bg-card p-5">
          <div className="flex items-center justify-between gap-3">
            <div
              role="group"
              aria-label="Origem"
              className="inline-flex gap-0.5 rounded-xl bg-sunken p-[3px]"
            >
              <SourceButton active={source === 'link'} onClick={() => setSource('link')}>
                Link
              </SourceButton>
              <SourceButton active={source === 'text'} onClick={() => setSource('text')}>
                Texto
              </SourceButton>
            </div>
            {(state.notice || pastedText) && (
              <Button type="button" variant="ghost" size="sm" onClick={startOver}>
                Importar outra
              </Button>
            )}
          </div>

          {state.notice && <ImportNotice notice={state.notice} />}

          <div className="grid gap-1.5">
            <Label htmlFor="job-url" className="t-small font-medium">
              Link da vaga
            </Label>
            <div className="flex gap-2">
              <Input
                id="job-url"
                type="url"
                inputMode="url"
                placeholder="https://www.linkedin.com/jobs/view/..."
                aria-describedby="job-url-hint"
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                required
              />
              {source === 'link' && <Button type="submit">Importar</Button>}
            </div>
            <p id="job-url-hint" className="text-xs text-muted-foreground">
              {source === 'link'
                ? 'LinkedIn, Gupy ou qualquer página de carreiras.'
                : 'Fica salvo com a candidatura e evita vagas repetidas.'}
            </p>
          </div>

          {source === 'text' && (
            <>
              <div className="grid gap-1.5">
                <Label htmlFor="job-text" className="t-small font-medium">
                  Texto da vaga
                </Label>
                <Textarea
                  id="job-text"
                  rows={8}
                  className="max-h-96 min-h-44"
                  placeholder="Cole aqui o texto da vaga"
                  value={pastedText}
                  onChange={(event) => setPastedText(event.target.value)}
                  maxLength={50_000}
                  required
                />
              </div>
              <Button
                type="submit"
                disabled={!pastedText.trim() || !url.trim()}
                className="justify-self-end"
              >
                Extrair dados
              </Button>
            </>
          )}
        </form>
      )}

      {state.kind === 'loading' && <ExtractingCard url={url.trim()} onCancel={backToInput} />}

      {(state.kind === 'review' || state.kind === 'manual') && (
        <SectionCard
          title={state.kind === 'review' ? 'Revise os dados' : 'Preencha os dados'}
          action={
            <Button type="button" variant="ghost" size="sm" disabled={saving} onClick={startOver}>
              Importar outra
            </Button>
          }
        >
          <div className="grid gap-4">
            {state.kind === 'review' ? (
              <FormAlert tone="info">
                Confira antes de salvar: a extração pode errar. Campos em branco não estavam na
                vaga.
              </FormAlert>
            ) : (
              <FormAlert>{extractErrorMessage({ reason: 'extraction_failed' })}</FormAlert>
            )}
            <JobForm
              url={url.trim()}
              initial={state.kind === 'review' ? state.data : null}
              rawText={state.text}
              onCancel={backToInput}
              onSavingChange={setSaving}
              onDuplicate={(applicationId, archived) =>
                showNotice({ kind: 'duplicate', applicationId, archived })
              }
            />
          </div>
        </SectionCard>
      )}
    </>
  );
}

function SourceButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      aria-pressed={active}
      onClick={onClick}
      className={cn(active ? 'border-border bg-card hover:bg-card' : 'text-muted-foreground')}
    >
      {children}
    </Button>
  );
}

function ImportNotice({ notice }: { notice: Notice }) {
  if (notice.kind === 'duplicate') {
    return (
      <FormAlert tone="info">
        {notice.archived ? 'Esta vaga está arquivada.' : 'Você já salvou esta vaga.'}{' '}
        {/* A plain link: a full navigation makes :target highlight the item. */}
        <a
          href={applicationHref(notice.applicationId, notice.archived)}
          className="underline underline-offset-4"
        >
          Ver candidatura
        </a>
      </FormAlert>
    );
  }
  if (notice.kind === 'settings') {
    return (
      <FormAlert>
        {extractErrorMessage({ reason: notice.reason })}{' '}
        <Link href="/settings" className="underline underline-offset-4">
          Ir para as configurações
        </Link>
      </FormAlert>
    );
  }
  return <FormAlert tone={notice.kind}>{notice.message}</FormAlert>;
}

function ExtractingCard({ url, onCancel }: { url: string; onCancel: () => void }) {
  return (
    <section aria-busy="true" className="overflow-hidden rounded-xl border bg-card">
      <div aria-hidden className="relative h-0.5 overflow-hidden bg-primary-soft">
        <span className="absolute inset-y-0 left-0 w-2/5 animate-progress-slide bg-primary motion-reduce:animate-none" />
      </div>
      <div className="grid gap-4 p-5">
        <div className="flex items-center justify-between gap-3">
          <p role="status" className="t-h2">
            Lendo a vaga…
          </p>
          <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
            Cancelar
          </Button>
        </div>
        <p className="num truncate text-muted-foreground">{url}</p>
        <div aria-hidden className="grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="grid gap-1.5">
              <span className="h-2.5 w-[30%] rounded-sm bg-sunken" />
              <span className="h-[34px] rounded-lg bg-sunken" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
