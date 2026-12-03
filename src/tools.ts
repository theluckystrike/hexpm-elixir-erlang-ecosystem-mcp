// Tool registry shared by the stdio and Cloudflare Worker entries.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import {
  checkRetiredReleases,
  getHexPackage,
  getPopularHexPackages,
  getReleaseDetails,
  InputError,
  REPO,
  searchHexPackages,
} from './core.js';
import type { FetchText } from './types.js';

export const VERSION = '1.0.0';

export const META = {
  alias: 'hexpm-elixir-erlang-ecosystem',
  metaDescription:
    'Live Hex.pm API for Elixir and Erlang package search, metadata, release details, retirement checks, and popularity rankings over MCP.',
  intro:
    'Live Hex.pm package intelligence for Elixir, Phoenix, and Erlang/OTP supply-chain audits, release dependencies, and retired-version compliance.',
};

export const TOOL_INFO = [
  {
    name: 'search_hex_packages',
    blurb: 'Search the Hex.pm Elixir and Erlang catalog by keyword with download totals and licenses.',
  },
  {
    name: 'get_hex_package',
    blurb: 'Fetch package metadata, download metrics, owners, links, and recent release history.',
  },
  {
    name: 'get_release_details',
    blurb: 'Inspect a specific Hex release for Elixir version constraints, checksums, build tools, and dependencies.',
  },
  {
    name: 'check_retired_releases',
    blurb: 'Audit retired releases and security advisories for a Hex package or verify a specific version.',
  },
  {
    name: 'get_popular_hex_packages',
    blurb: 'List top Hex.pm packages ranked by total downloads, recent downloads, or recent updates.',
  },
];

const RO = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true } as const;

function ok(data: Record<string, unknown> & { summary: string }) {
  return {
    content: [{ type: 'text' as const, text: `${data.summary}\n\n${JSON.stringify(data, null, 2)}` }],
    structuredContent: data,
  };
}

function fail(e: unknown) {
  const msg = e instanceof Error ? e.message : String(e);
  return {
    isError: true,
    content: [{ type: 'text' as const, text: `${e instanceof InputError ? 'Error' : 'Upstream Hex.pm API error'}: ${msg}` }],
  };
}

const wrap = <A>(fn: (a: A) => Promise<Record<string, unknown> & { summary: string }>) => async (a: A) => {
  try {
    return ok(await fn(a));
  } catch (e) {
    return fail(e);
  }
};

export function createServer(fetchText: FetchText): McpServer {
  const server = new McpServer({ name: REPO, version: VERSION });

  server.registerTool(
    'search_hex_packages',
    {
      title: 'Search Hex.pm packages',
      description: 'Search Hex.pm Elixir and Erlang packages by keyword with download counts, licenses, and links.',
      inputSchema: {
        query: z.string().min(2).describe('Search query (e.g. "phoenix", "ecto", "oban", "telemetry").'),
        page: z.number().int().min(1).max(100).optional().describe('Results page number (default 1).'),
        per_page: z.number().int().min(1).max(50).optional().describe('Maximum packages per page (default 15).'),
      },
      annotations: { title: 'Search Hex.pm packages', ...RO },
    },
    wrap((a: any) => searchHexPackages(fetchText, a))
  );

  server.registerTool(
    'get_hex_package',
    {
      title: 'Get Hex.pm package metadata',
      description: 'Retrieve full package metadata, download metrics, owners, links, and recent releases from Hex.pm.',
      inputSchema: {
        name: z.string().min(1).describe('Hex package name (e.g. "phoenix", "jason", "ecto").'),
        releases_limit: z.number().int().min(1).max(100).optional().describe('Maximum recent releases to return (default 15).'),
      },
      annotations: { title: 'Get Hex.pm package metadata', ...RO },
    },
    wrap((a: any) => getHexPackage(fetchText, a))
  );

  server.registerTool(
    'get_release_details',
    {
      title: 'Get Hex.pm release details',
      description: 'Inspect a specific Hex package release for SHA256 checksum, Elixir constraint, build tools, and dependency requirements.',
      inputSchema: {
        name: z.string().min(1).describe('Hex package name (e.g. "phoenix").'),
        version: z.string().min(1).describe('Release version string (e.g. "1.7.14").'),
      },
      annotations: { title: 'Get Hex.pm release details', ...RO },
    },
    wrap((a: any) => getReleaseDetails(fetchText, a))
  );

  server.registerTool(
    'check_retired_releases',
    {
      title: 'Check retired Hex.pm releases',
      description: 'List retired releases and security advisories for a Hex package, or verify whether a specific version is retired.',
      inputSchema: {
        name: z.string().min(1).describe('Hex package name (e.g. "phoenix", "plug", "cowboy").'),
        version: z.string().min(1).optional().describe('Optional release version to check specifically (e.g. "1.7.14").'),
      },
      annotations: { title: 'Check retired Hex.pm releases', ...RO },
    },
    wrap((a: any) => checkRetiredReleases(fetchText, a))
  );

  server.registerTool(
    'get_popular_hex_packages',
    {
      title: 'Get popular Hex.pm packages',
      description: 'List top Hex.pm packages ranked by total downloads, recent downloads, newly published, or recently updated.',
      inputSchema: {
        sort: z
          .enum(['total_downloads', 'recent_downloads', 'inserted_at', 'updated_at'])
          .optional()
          .describe('Sort order (default "total_downloads").'),
        page: z.number().int().min(1).max(100).optional().describe('Results page number (default 1).'),
        per_page: z.number().int().min(1).max(50).optional().describe('Maximum packages per page (default 15).'),
      },
      annotations: { title: 'Get popular Hex.pm packages', ...RO },
    },
    wrap((a: any) => getPopularHexPackages(fetchText, a))
  );

  return server;
}
