import type { FetchText } from './types.js';

export const REPO = 'hexpm-elixir-erlang-ecosystem-mcp';
export const BASE_URL = 'https://hex.pm/api';
export const BUNDLE_URL = `https://mcp.zovo.one/buy/bundle?src=gh.${REPO}`;
export const CHECK_URL = 'https://www.mcpstamp.com/check/';
export const SERVICES_URL = 'https://www.mcpstamp.com/services/#audit';
export const FREE_SERVERS_URL = 'https://www.mcpstamp.com/free-servers/';

export class InputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InputError';
  }
}

interface RawHexPackage {
  name: string;
  repository?: string;
  html_url?: string;
  docs_html_url?: string | null;
  latest_version?: string | null;
  latest_stable_version?: string | null;
  inserted_at?: string;
  updated_at?: string;
  downloads?: {
    all?: number;
    recent?: number;
    week?: number;
    day?: number;
  };
  meta?: {
    description?: string | null;
    licenses?: string[];
    links?: Record<string, string>;
    maintainers?: string[];
  };
  owners?: Array<{ username?: string; email?: string; url?: string }>;
  releases?: Array<{
    version: string;
    url?: string;
    has_docs?: boolean;
    inserted_at?: string;
  }>;
  retirements?: Record<string, { reason?: string; message?: string | null }>;
  security_advisories?: Array<Record<string, unknown>>;
}

interface RawHexRelease {
  version: string;
  checksum?: string;
  has_docs?: boolean;
  inserted_at?: string;
  updated_at?: string;
  downloads?: number;
  url?: string;
  html_url?: string;
  docs_html_url?: string | null;
  retirement?: { reason?: string; message?: string | null } | null;
  meta?: {
    app?: string;
    elixir?: string | null;
    build_tools?: string[];
  };
  requirements?: Record<
    string,
    {
      app?: string;
      optional?: boolean;
      requirement?: string;
    }
  >;
  publisher?: { username?: string; email?: string } | null;
}

function sanitizePackageName(name: string): string {
  const clean = name.trim();
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/.test(clean)) {
    throw new InputError(`Invalid Hex package name "${name}". Example: "phoenix", "ecto", "jason".`);
  }
  return clean;
}

function sanitizeVersion(version: string): string {
  const clean = version.trim();
  if (!/^[0-9A-Za-z][0-9A-Za-z._+-]{0,63}$/.test(clean)) {
    throw new InputError(`Invalid release version "${version}". Example: "1.7.14".`);
  }
  return clean;
}

function summarizePackage(p: RawHexPackage) {
  return {
    name: p.name,
    latest_version: p.latest_version ?? p.releases?.[0]?.version ?? null,
    latest_stable_version: p.latest_stable_version ?? null,
    description: p.meta?.description ?? null,
    licenses: p.meta?.licenses ?? [],
    downloads_all: p.downloads?.all ?? 0,
    downloads_recent: p.downloads?.recent ?? 0,
    downloads_week: p.downloads?.week ?? 0,
    downloads_day: p.downloads?.day ?? 0,
    updated_at: p.updated_at ?? null,
    html_url: p.html_url ?? `https://hex.pm/packages/${p.name}`,
    docs_html_url: p.docs_html_url ?? null,
    links: p.meta?.links ?? {},
  };
}

export async function searchHexPackages(
  fetchText: FetchText,
  args: { query: string; page?: number; per_page?: number }
) {
  const query = args.query.trim();
  if (query.length < 2) {
    throw new InputError('Search query must be at least 2 characters.');
  }
  const page = args.page ?? 1;
  const perPage = Math.min(Math.max(args.per_page ?? 15, 1), 50);
  const url = `${BASE_URL}/packages?search=${encodeURIComponent(query)}&page=${page}&per_page=${perPage}`;
  const raw = JSON.parse(await fetchText(url, { cacheTtl: 1800 })) as RawHexPackage[];
  const packages = raw.slice(0, perPage).map(summarizePackage);
  return {
    summary: `Found ${packages.length} Hex.pm packages matching "${query}" (page ${page}).`,
    query,
    page,
    returned_count: packages.length,
    packages,
    source: url,
  };
}

export async function getHexPackage(fetchText: FetchText, args: { name: string; releases_limit?: number }) {
  const name = sanitizePackageName(args.name);
  const releasesLimit = Math.min(Math.max(args.releases_limit ?? 15, 1), 100);
  const url = `${BASE_URL}/packages/${encodeURIComponent(name)}`;
  const raw = JSON.parse(await fetchText(url, { cacheTtl: 1800 })) as RawHexPackage;
  const retirements = raw.retirements ?? {};
  const retiredCount = Object.keys(retirements).length;
  const releases = (raw.releases ?? []).slice(0, releasesLimit).map((r) => ({
    version: r.version,
    inserted_at: r.inserted_at ?? null,
    has_docs: r.has_docs ?? false,
    retired: Boolean(retirements[r.version]),
  }));
  return {
    summary: `${raw.name} latest ${raw.latest_version ?? 'unknown'} (stable ${raw.latest_stable_version ?? 'n/a'}) with ${(raw.downloads?.all ?? 0).toLocaleString('en-US')} total downloads and ${retiredCount} retired releases.`,
    ...summarizePackage(raw),
    owners: (raw.owners ?? []).map((o) => o.username).filter(Boolean),
    total_releases: raw.releases?.length ?? 0,
    retired_release_count: retiredCount,
    security_advisories_count: raw.security_advisories?.length ?? 0,
    recent_releases: releases,
    source: url,
  };
}

export async function getReleaseDetails(
  fetchText: FetchText,
  args: { name: string; version: string }
) {
  const name = sanitizePackageName(args.name);
  const version = sanitizeVersion(args.version);
  const url = `${BASE_URL}/packages/${encodeURIComponent(name)}/releases/${encodeURIComponent(version)}`;
  const raw = JSON.parse(await fetchText(url, { cacheTtl: 3600 })) as RawHexRelease;
  const requirements = Object.entries(raw.requirements ?? {}).map(([depName, info]) => ({
    name: depName,
    app: info.app ?? depName,
    requirement: info.requirement ?? '*',
    optional: Boolean(info.optional),
  }));
  return {
    summary: `${name} v${raw.version} requires Elixir ${raw.meta?.elixir ?? 'unspecified'} with ${requirements.length} dependencies (${raw.retirement ? `RETIRED: ${raw.retirement.reason ?? 'yes'}` : 'active'}).`,
    name,
    version: raw.version,
    app: raw.meta?.app ?? name,
    elixir_requirement: raw.meta?.elixir ?? null,
    build_tools: raw.meta?.build_tools ?? [],
    checksum: raw.checksum ?? null,
    downloads: raw.downloads ?? 0,
    has_docs: raw.has_docs ?? false,
    inserted_at: raw.inserted_at ?? null,
    updated_at: raw.updated_at ?? null,
    publisher: raw.publisher?.username ?? null,
    retirement: raw.retirement ?? null,
    requirements,
    source: url,
  };
}

export async function checkRetiredReleases(
  fetchText: FetchText,
  args: { name: string; version?: string }
) {
  const name = sanitizePackageName(args.name);
  const targetVersion = args.version ? sanitizeVersion(args.version) : null;
  const url = `${BASE_URL}/packages/${encodeURIComponent(name)}`;
  const raw = JSON.parse(await fetchText(url, { cacheTtl: 1800 })) as RawHexPackage;
  const retirements = raw.retirements ?? {};
  const retiredList = Object.entries(retirements).map(([ver, info]) => ({
    version: ver,
    reason: info.reason ?? 'other',
    message: info.message ?? null,
  }));
  const versionCheck = targetVersion
    ? {
        version: targetVersion,
        is_retired: Boolean(retirements[targetVersion]),
        retirement: retirements[targetVersion] ?? null,
      }
    : null;
  const summary = targetVersion
    ? `${name} v${targetVersion} is ${versionCheck?.is_retired ? `RETIRED (${versionCheck.retirement?.reason ?? 'other'})` : 'active'}; ${retiredList.length} retired release(s) total.`
    : `${name} has ${retiredList.length} retired release(s) out of ${raw.releases?.length ?? 0} total releases (latest stable ${raw.latest_stable_version ?? 'n/a'}).`;
  return {
    summary,
    name: raw.name,
    latest_version: raw.latest_version ?? null,
    latest_stable_version: raw.latest_stable_version ?? null,
    total_releases: raw.releases?.length ?? 0,
    retired_count: retiredList.length,
    version_check: versionCheck,
    retired_releases: retiredList,
    security_advisories: raw.security_advisories ?? [],
    source: url,
  };
}

export async function getPopularHexPackages(
  fetchText: FetchText,
  args: { sort?: 'total_downloads' | 'recent_downloads' | 'inserted_at' | 'updated_at'; page?: number; per_page?: number }
) {
  const sort = args.sort ?? 'total_downloads';
  const page = args.page ?? 1;
  const perPage = Math.min(Math.max(args.per_page ?? 15, 1), 50);
  const url = `${BASE_URL}/packages?sort=${encodeURIComponent(sort)}&page=${page}&per_page=${perPage}`;
  const raw = JSON.parse(await fetchText(url, { cacheTtl: 1800 })) as RawHexPackage[];
  const packages = raw.slice(0, perPage).map(summarizePackage);
  return {
    summary: `Listed ${packages.length} Hex.pm packages sorted by ${sort} (page ${page}).`,
    sort,
    page,
    returned_count: packages.length,
    packages,
    source: url,
  };
}
