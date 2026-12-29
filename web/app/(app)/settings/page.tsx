import type { Metadata } from 'next';
import { Suspense } from 'react';
import { BookmarkletCard } from '@/components/bookmarklet-card';
import { ChangePasswordForm } from '@/components/change-password-form';
import { FormAlert } from '@/components/form-alert';
import { LlmSettingsForm } from '@/components/llm-settings-form';
import { McpKeysCard } from '@/components/mcp-keys-card';
import { SectionCard } from '@/components/section-card';
import { apiFetch } from '@/lib/api';
import { LLM_CARD, MCP_KEYS_LOAD_ERROR } from '@/lib/labels';
import type { LlmProviderModels, LlmSettings } from '@/lib/llm-settings';
import type { McpKeysResponse } from '@/lib/mcp-keys';

export const metadata: Metadata = { title: 'Configurações · Shiori' };

export default function SettingsPage() {
  return (
    <section className="mx-auto grid w-full max-w-[672px] gap-6">
      <h1 className="t-h1">Configurações</h1>
      {/* Reads the session cookie, so it must stream behind a boundary. */}
      <Suspense
        fallback={
          <SectionCard {...LLM_CARD}>
            <Loading />
          </SectionCard>
        }
      >
        <LlmSettingsSection />
      </Suspense>
      <SectionCard
        title="Importar pelo navegador"
        description="Para sites que bloqueiam a leitura automática, como o Glassdoor. O botão lê a vaga na sua própria aba e a envia para a importação."
      >
        <BookmarkletCard />
      </SectionCard>
      <SectionCard
        title="Chaves do MCP"
        description="Deixam um assistente (Claude Code, conectores do claude.ai) listar, salvar e arquivar vagas salvas. Trocar a senha revoga todas."
      >
        <Suspense fallback={<Loading />}>
          <McpKeysSection />
        </Suspense>
      </SectionCard>
      <SectionCard
        title="Senha"
        description="A troca encerra as sessões em outros dispositivos e revoga as chaves do MCP."
      >
        <ChangePasswordForm />
      </SectionCard>
    </section>
  );
}

function Loading() {
  return <p className="t-small text-muted-foreground">Carregando…</p>;
}

async function LlmSettingsSection() {
  const [settingsRes, modelsRes] = await Promise.all([
    apiFetch('/settings/llm'),
    apiFetch('/settings/llm/models'),
  ]);
  // Show the failure inside the card so the password form stays usable.
  if (!settingsRes.ok || !modelsRes.ok) {
    console.error(`Loading LLM settings failed (${settingsRes.status}/${modelsRes.status})`);
    return (
      <SectionCard {...LLM_CARD}>
        <FormAlert>
          Não foi possível carregar a configuração. Recarregue a página para tentar de novo.
        </FormAlert>
      </SectionCard>
    );
  }
  const { settings } = (await settingsRes.json()) as { settings: LlmSettings | null };
  const { providers } = (await modelsRes.json()) as { providers: LlmProviderModels[] };
  // Remount when the saved settings change so the form's state starts from them.
  return (
    <LlmSettingsForm key={settings?.updatedAt ?? 'new'} settings={settings} providers={providers} />
  );
}

async function McpKeysSection() {
  const res = await apiFetch('/settings/mcp-keys');
  if (!res.ok) {
    console.error(`Loading MCP keys failed (${res.status})`);
    return <FormAlert>{MCP_KEYS_LOAD_ERROR}</FormAlert>;
  }
  const { serverUrl, keys } = (await res.json()) as McpKeysResponse;
  // Request time, as on the home page, so relative dates match on hydration.
  // eslint-disable-next-line react-hooks/purity -- request time, not a re-render
  const now = Date.now();
  return <McpKeysCard serverUrl={serverUrl} keys={keys} now={now} />;
}
