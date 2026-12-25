import { Logger } from '@nestjs/common';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { CreateApplicationSchema } from '../applications/applications.schema.js';
import type { ApplicationsService } from '../applications/applications.service.js';
import {
  ApplicationNotFoundError,
  DuplicateApplicationError,
  InvalidUrlError,
  NotArchivableError,
} from '../common/errors.js';
import type { JobSourceResolver } from '../job-sources/job-source.resolver.js';
import type { McpKeyIdentity } from './mcp-keys.service.js';
import { ArchiveJobInputShape, SaveJobInputShape } from './mcp.schema.js';

const logger = new Logger('McpTools');

type Deps = { applications: ApplicationsService; resolver: JobSourceResolver };

// RF17: one server per request (stateless), bound to the key's user. Tool
// names, descriptions and results are in English: the assistant reads them,
// the user never does. Results are JSON text; errors carry a reason code.
export function buildMcpServer(key: McpKeyIdentity, { applications, resolver }: Deps) {
  const server = new McpServer({ name: 'shiori', version: '1.0.0' });

  server.registerTool(
    'list_saved_jobs',
    {
      title: 'List saved jobs',
      description:
        "Lists the user's saved jobs (not applied to yet) whose deadline has not passed, " +
        'nearest deadline first and jobs without a deadline last. savedByAi marks jobs an ' +
        'assistant saved through this server.',
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    () =>
      guarded(async () => {
        const { applications: rows } = await applications.list(key.userId, {
          status: ['saved'],
          hideStale: true,
          archived: false,
          q: [],
        });
        const jobs = rows.map(({ id, company, title, deadline, remote, url, savedByAi }) => ({
          id,
          company,
          title,
          deadline,
          remote,
          url,
          savedByAi,
        }));
        return result({ jobs });
      }),
  );

  server.registerTool(
    'save_job',
    {
      title: 'Save a job',
      description:
        'Saves a job posting to Shiori as "saved", with data you already extracted from it. ' +
        'Shiori does not fetch the link. If the job was already saved (same posting, even with ' +
        'different tracking parameters), returns duplicate: true with the existing id instead ' +
        'of saving it again; archived: true means it had been archived, and it stays so.',
      inputSchema: SaveJobInputShape,
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    },
    (input) =>
      guarded(async () => {
        const parsed = CreateApplicationSchema.safeParse({
          ...input,
          seniority: input.seniority ?? null,
          contract: input.contract ?? null,
          location: input.location ?? null,
          remote: input.remote ?? null,
          stack: input.stack ?? [],
          deadline: input.deadline ?? null,
          notes: input.notes ?? undefined,
          rawText: input.rawText ?? undefined,
        });
        if (!parsed.success) {
          return error('invalid_body', { issues: z.flattenError(parsed.error).fieldErrors });
        }
        const { source, externalId } = resolver.resolve(parsed.data.url);
        const existing = await applications.findDuplicate(key.userId, source, externalId);
        if (existing) return duplicate(existing.id, existing.archived);
        const { id } = await applications.create(key.userId, parsed.data, {
          type: 'mcp',
          name: key.name,
        });
        return result({ applicationId: id });
      }),
  );

  server.registerTool(
    'archive_job',
    {
      title: 'Archive a saved job',
      description:
        "Removes a job from the user's saved jobs, usually because the posting expired. " +
        'Nothing is deleted: the user can restore it in Shiori. Only works on jobs not ' +
        'applied to yet; use the id from list_saved_jobs. Archiving an already archived job ' +
        'changes nothing.',
      inputSchema: ArchiveJobInputShape,
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    ({ applicationId, reason }) =>
      guarded(async () => {
        await applications.archive(key.userId, applicationId, reason);
        return result({ archived: true, applicationId });
      }),
  );

  return server;
}

// Known domain errors become reason codes. Anything else is logged and
// answered with a generic code, so internal messages never reach the client.
async function guarded(run: () => Promise<CallToolResult>): Promise<CallToolResult> {
  try {
    return await run();
  } catch (caught) {
    if (caught instanceof DuplicateApplicationError) {
      // Lost a race with another save of the same job.
      return duplicate(caught.details.applicationId, caught.details.archived);
    }
    if (caught instanceof ApplicationNotFoundError || caught instanceof NotArchivableError) {
      return error(caught.reason);
    }
    if (caught instanceof InvalidUrlError) return error('invalid_url');
    logger.error(`tool failed: ${caught instanceof Error ? caught.message : String(caught)}`);
    return error('internal_error');
  }
}

function duplicate(applicationId: number, archived: boolean): CallToolResult {
  return result({ duplicate: true, applicationId, archived });
}

function result(value: object): CallToolResult {
  return { content: [{ type: 'text', text: JSON.stringify(value) }] };
}

function error(reason: string, details: object = {}): CallToolResult {
  return {
    content: [{ type: 'text', text: JSON.stringify({ reason, ...details }) }],
    isError: true,
  };
}
