import { describe, expect, it } from 'vitest';
import {
  checkRetiredReleases,
  getHexPackage,
  getPopularHexPackages,
  getReleaseDetails,
  InputError,
  searchHexPackages,
} from '../src/core.js';
import { normalizeProtocolVersion } from '../src/worker.js';
import { TOOL_INFO } from '../src/tools.js';
import type { FetchText } from '../src/types.js';

const PKG_PHOENIX = JSON.stringify({
  name: 'phoenix',
  latest_version: '1.8.17',
  latest_stable_version: '1.8.17',
  html_url: 'https://hex.pm/packages/phoenix',
  docs_html_url: 'https://hexdocs.pm/phoenix/',
  downloads: { all: 162025921, recent: 7315554, week: 612371, day: 108324 },
  meta: {
    description: 'Productive web framework for Elixir.',
    licenses: ['MIT'],
    links: { GitHub: 'https://github.com/phoenixframework/phoenix' },
  },
  owners: [{ username: 'chrismccord' }, { username: 'josevalim' }],
  releases: [
    { version: '1.8.17', has_docs: true, inserted_at: '2026-11-20T15:44:23Z' },
    { version: '1.7.14', has_docs: true, inserted_at: '2024-06-18T17:12:33Z' },
    { version: '1.0.0', has_docs: true, inserted_at: '2015-08-28T00:00:00Z' },
  ],
  retirements: {
    '1.0.0': { reason: 'security', message: 'Upgrade to 1.7 or newer.' },
  },
  security_advisories: [],
});

const RELEASE_1714 = JSON.stringify({
  version: '1.7.14',
  checksum: 'c7859bc56cc5dfef19ecfc240775dae358cbaa530231118a9e014df392ace61a',
  has_docs: true,
  downloads: 4200000,
  inserted_at: '2024-06-18T17:12:33Z',
  meta: { app: 'phoenix', elixir: '~> 1.11', build_tools: ['mix'] },
  publisher: { username: 'chrismccord' },
  retirement: null,
  requirements: {
    plug: { app: 'plug', optional: false, requirement: '~> 1.14' },
    jason: { app: 'jason', optional: true, requirement: '~> 1.0' },
  },
});

const SEARCH_RESULTS = JSON.stringify([
  {
    name: 'phoenix',
    latest_version: '1.8.17',
    downloads: { all: 162025921, recent: 7315554 },
    meta: { description: 'Productive web framework for Elixir.', licenses: ['MIT'] },
  },
  {
    name: 'phoenix_live_view',
    latest_version: '1.0.5',
    downloads: { all: 48000000, recent: 3200000 },
    meta: { description: 'Rich real-time user experiences.', licenses: ['MIT'] },
  },
]);

const mockFetch: FetchText = async (url) => {
  if (url.endsWith('/packages/phoenix/releases/1.7.14')) return RELEASE_1714;
  if (url.endsWith('/packages/phoenix')) return PKG_PHOENIX;
  if (url.includes('/packages?search=')) return SEARCH_RESULTS;
  if (url.includes('/packages?sort=')) return SEARCH_RESULTS;
  throw new Error('HTTP 404');
};

describe('hexpm-elixir-erlang-ecosystem-mcp', () => {
  it('registers all 5 tools', () => {
    expect(TOOL_INFO).toHaveLength(5);
  });

  it('searches Hex.pm packages by keyword', async () => {
    const res = await searchHexPackages(mockFetch, { query: 'phoenix' });
    expect(res.returned_count).toBe(2);
    expect(res.packages[0].name).toBe('phoenix');
  });

  it('rejects short search query', async () => {
    await expect(searchHexPackages(mockFetch, { query: 'p' })).rejects.toThrow(InputError);
  });

  it('fetches Hex package metadata and owners', async () => {
    const res = await getHexPackage(mockFetch, { name: 'phoenix' });
    expect(res.latest_version).toBe('1.8.17');
    expect(res.owners).toContain('chrismccord');
    expect(res.retired_release_count).toBe(1);
  });

  it('rejects invalid package name', async () => {
    await expect(getHexPackage(mockFetch, { name: '../etc/passwd' })).rejects.toThrow(InputError);
  });

  it('fetches release details and dependency requirements', async () => {
    const res = await getReleaseDetails(mockFetch, { name: 'phoenix', version: '1.7.14' });
    expect(res.elixir_requirement).toBe('~> 1.11');
    expect(res.requirements).toHaveLength(2);
  });

  it('rejects invalid release version', async () => {
    await expect(getReleaseDetails(mockFetch, { name: 'phoenix', version: '../bad' })).rejects.toThrow(InputError);
  });

  it('checks retired releases for a package', async () => {
    const res = await checkRetiredReleases(mockFetch, { name: 'phoenix' });
    expect(res.retired_count).toBe(1);
    expect(res.retired_releases[0].reason).toBe('security');
  });

  it('checks a specific version retirement status', async () => {
    const retired = await checkRetiredReleases(mockFetch, { name: 'phoenix', version: '1.0.0' });
    expect(retired.version_check?.is_retired).toBe(true);
    const active = await checkRetiredReleases(mockFetch, { name: 'phoenix', version: '1.7.14' });
    expect(active.version_check?.is_retired).toBe(false);
  });

  it('lists popular Hex packages by sort mode', async () => {
    const res = await getPopularHexPackages(mockFetch, { sort: 'recent_downloads', per_page: 2 });
    expect(res.sort).toBe('recent_downloads');
    expect(res.returned_count).toBe(2);
  });

  it('normalizes future MCP protocol version headers cleanly', () => {
    const req = new Request('https://example.com/mcp', {
      method: 'POST',
      headers: { 'mcp-protocol-version': '2026-07-28' },
    });
    const out = normalizeProtocolVersion(req);
    expect(out.headers.get('mcp-protocol-version')).not.toBe('2026-07-28');
  });
});
