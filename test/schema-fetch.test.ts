import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import {
  computeBaselineHash,
  ensureSchema,
  rawUrl,
  SchemaFetchError,
  shortRef,
} from '../src/loaders/schema-fetch';

const repository = 'AlamoEngine-Tools/eaw-schema';
const tag = 'v2.3.1';
const fixtureRoot = join(import.meta.dirname, 'fixtures', 'schema-mini');
const fixture = (rel: string) => join(fixtureRoot, rel);

let cacheDir: string;
beforeEach(async () => {
  cacheDir = await mkdtemp(join(tmpdir(), 'schema-fetch-'));
});
afterEach(async () => {
  await rm(cacheDir, { recursive: true, force: true });
});

/**
 * A fetch that serves fixture bytes; `override` maps a relPath to a replacement body, a status,
 * or a list of statuses answered in turn before the fixture bytes (`'throw'`: a network error).
 */
function fakeFetch(override: Record<string, Buffer | number | (number | 'throw')[]> = {}) {
  const requested: string[] = [];
  const prefix = rawUrl(repository, tag, '');
  const impl = vi.fn(async (input: string | URL | Request) => {
    const url = String(input);
    expect(url.startsWith(prefix)).toBe(true);
    const rel = url.slice(prefix.length);
    requested.push(rel);
    const o = override[rel];
    if (Array.isArray(o) && o.length > 0) {
      const next = o.shift()!;
      if (next === 'throw') throw new TypeError('fetch failed');
      return new Response('busy', { status: next });
    }
    if (typeof o === 'number') return new Response('nope', { status: o });
    const body = Buffer.isBuffer(o) ? o : await readFile(fixture(rel));
    return new Response(new Uint8Array(body), { status: 200 });
  });
  return { impl: impl as unknown as typeof fetch, spy: impl, requested };
}

test('rawUrl builds the tag URL', () =>
  expect(rawUrl('AlamoEngine-Tools/eaw-schema', 'v2.3.1', 'eaw/_index.json')).toBe(
    'https://raw.githubusercontent.com/AlamoEngine-Tools/eaw-schema/refs/tags/v2.3.1/eaw/_index.json',
  ));

test('rawUrl builds the commit URL for a full commit id', () => {
  const sha = 'e5f92c4a4025a74d6f3c326e89164ab703ac93d8';
  expect(rawUrl('AlamoEngine-Tools/eaw-schema', sha, 'eaw/_index.json')).toBe(
    `https://raw.githubusercontent.com/AlamoEngine-Tools/eaw-schema/${sha}/eaw/_index.json`,
  );
  expect(shortRef(sha)).toBe('e5f92c4');
  expect(shortRef('v3.0.0')).toBe('v3.0.0');
});

test('computeBaselineHash refuses an index of another schema major', async () => {
  const index = JSON.parse(await readFile(fixture('eaw/_index.json'), 'utf8'));
  const err = await computeBaselineHash(fixture('eaw'), { ...index, schemaVersion: '2.3.1' }).catch((e) => e);
  expect(err).toBeInstanceOf(SchemaFetchError);
  expect(err.message).toContain("'2.3.1' is not 3.x");
});

test('computeBaselineHash matches the fixture index', async () => {
  const index = JSON.parse(await readFile(fixture('eaw/_index.json'), 'utf8'));
  expect(await computeBaselineHash(fixture('eaw'), index)).toBe(index.baselineHash);
});

test('ensureSchema downloads every listed file through the given fetch and verifies the hash', async () => {
  const index = JSON.parse(await readFile(fixture('eaw/_index.json'), 'utf8'));
  const { impl, requested } = fakeFetch();
  const paths = await ensureSchema({ repository, tag, cacheDir, fetch: impl });

  const expected = [
    'eaw/_index.json',
    ...[...index.tags, ...index.types, ...index.kinds, ...index.enums, ...index.meta, ...index.references].map(
      (p: string) => `eaw/${p}`,
    ),
    'lua/_files.json',
    'lua/api.d.lua',
    'lua/pgbase.d.lua',
    'lua/entrypoints.json',
  ];
  expect([...requested].sort()).toEqual([...expected].sort());
  expect(paths.tag).toBe(tag);
  expect(paths.hashVerified).toBe(true);
  expect(paths.eawDir).toBe(join(cacheDir, tag, 'eaw'));
  expect(paths.luaDir).toBe(join(cacheDir, tag, 'lua'));
  expect(await readFile(join(paths.eawDir, 'tags', 'Faction.yaml'))).toEqual(
    await readFile(fixture('eaw/tags/Faction.yaml')),
  );
  expect(await readFile(join(paths.luaDir, 'entrypoints.json'), 'utf8')).toContain('Base_Definitions');
});

test('ensureSchema throws SchemaFetchError naming the missing path', async () => {
  const { impl } = fakeFetch({ 'eaw/tags/Faction.yaml': 404 });
  const err = await ensureSchema({ repository, tag, cacheDir, fetch: impl }).catch((e) => e);
  expect(err).toBeInstanceOf(SchemaFetchError);
  expect(err.message).toContain('tags/Faction.yaml');
});

test('ensureSchema warns on baselineHash mismatch and reports hashVerified false', async () => {
  const original = await readFile(fixture('eaw/tags/Faction.yaml'));
  const altered = Buffer.concat([original, Buffer.from('# tampered\n')]);
  const { impl } = fakeFetch({ 'eaw/tags/Faction.yaml': altered });
  const warnings: string[] = [];
  const paths = await ensureSchema({ repository, tag, cacheDir, fetch: impl, warn: (m) => warnings.push(m) });
  expect(paths.hashVerified).toBe(false);
  expect(warnings).toHaveLength(1);
  expect(warnings[0]).toContain('baselineHash mismatch');
  // the verdict survives a cache hit, and a cached build warns again
  const again = await ensureSchema({ repository, tag, cacheDir, fetch: impl, warn: (m) => warnings.push(m) });
  expect(again.hashVerified).toBe(false);
  expect(warnings).toHaveLength(2);
  expect(warnings[1]).toContain('baselineHash mismatch');
  expect(warnings[1]).toContain(`${repository}@${tag}`);
  expect(warnings[1]).toContain(warnings[0].match(/files hash to (\w+)/)![1]);
});

test('ensureSchema names eaw/_index.json when it is not JSON', async () => {
  const { impl } = fakeFetch({ 'eaw/_index.json': Buffer.from('{ not json') });
  const err = await ensureSchema({ repository, tag, cacheDir, fetch: impl }).catch((e) => e);
  expect(err).toBeInstanceOf(SchemaFetchError);
  expect(err.message).toContain('eaw/_index.json');
});

test('ensureSchema names eaw/_index.json when a list is not a list', async () => {
  const index = JSON.parse(await readFile(fixture('eaw/_index.json'), 'utf8'));
  index.tags = 'tags/Faction.yaml';
  const { impl } = fakeFetch({ 'eaw/_index.json': Buffer.from(JSON.stringify(index)) });
  const err = await ensureSchema({ repository, tag, cacheDir, fetch: impl }).catch((e) => e);
  expect(err).toBeInstanceOf(SchemaFetchError);
  expect(err.message).toContain('eaw/_index.json');
  expect(err.message).toContain('tags');
});

test('ensureSchema reads a list the index leaves out as empty', async () => {
  const index = JSON.parse(await readFile(fixture('eaw/_index.json'), 'utf8'));
  delete index.references;
  const { impl, requested } = fakeFetch({ 'eaw/_index.json': Buffer.from(JSON.stringify(index)) });
  await ensureSchema({ repository, tag, cacheDir, fetch: impl, warn: () => {} });
  expect([...requested]).not.toContain('eaw/references.yaml');
});

test('ensureSchema names lua/_files.json when entryPoints is missing', async () => {
  const manifest = JSON.parse(await readFile(fixture('lua/_files.json'), 'utf8'));
  delete manifest.entryPoints;
  const { impl, requested } = fakeFetch({ 'lua/_files.json': Buffer.from(JSON.stringify(manifest)) });
  const err = await ensureSchema({ repository, tag, cacheDir, fetch: impl }).catch((e) => e);
  expect(err).toBeInstanceOf(SchemaFetchError);
  expect(err.message).toContain('lua/_files.json');
  expect(requested).not.toContain('lua/undefined');
});

test('ensureSchema reuses a complete cache without calling fetch', async () => {
  const first = fakeFetch();
  const a = await ensureSchema({ repository, tag, cacheDir, fetch: first.impl });
  const second = fakeFetch();
  const b = await ensureSchema({ repository, tag, cacheDir, fetch: second.impl });
  expect(second.spy).not.toHaveBeenCalled();
  expect(b).toEqual(a);
});

const calls = (spy: { mock: { calls: unknown[][] } }, rel: string) =>
  spy.mock.calls.filter(([input]) => String(input).endsWith(`/${rel}`)).length;

test('ensureSchema retries a 503 and a network error, then succeeds', async () => {
  const { impl, spy } = fakeFetch({ 'eaw/tags/Faction.yaml': [503], 'lua/_files.json': ['throw'] });
  const paths = await ensureSchema({ repository, tag, cacheDir, fetch: impl, retryDelays: [0, 0] });
  expect(paths.hashVerified).toBe(true);
  expect(calls(spy, 'eaw/tags/Faction.yaml')).toBe(2);
  expect(calls(spy, 'lua/_files.json')).toBe(2);
});

test('ensureSchema gives up after three 503s with SchemaFetchError naming the path', async () => {
  const { impl, spy } = fakeFetch({ 'eaw/tags/Faction.yaml': [503, 503, 503] });
  const err = await ensureSchema({ repository, tag, cacheDir, fetch: impl, retryDelays: [0, 0] }).catch((e) => e);
  expect(err).toBeInstanceOf(SchemaFetchError);
  expect(err.message).toContain('tags/Faction.yaml');
  expect(err.message).toContain('503');
  expect(calls(spy, 'eaw/tags/Faction.yaml')).toBe(3);
});

test('ensureSchema does not retry a 404', async () => {
  const { impl, spy } = fakeFetch({ 'eaw/tags/Faction.yaml': 404 });
  const err = await ensureSchema({ repository, tag, cacheDir, fetch: impl, retryDelays: [0, 0] }).catch((e) => e);
  expect(err).toBeInstanceOf(SchemaFetchError);
  expect(calls(spy, 'eaw/tags/Faction.yaml')).toBe(1);
});

test('ensureSchema gives every attempt a timeout signal', async () => {
  const { impl, spy } = fakeFetch();
  await ensureSchema({ repository, tag, cacheDir, fetch: impl });
  for (const call of spy.mock.calls) expect((call[1] as RequestInit | undefined)?.signal).toBeInstanceOf(AbortSignal);
});

test('a cache hit with an old marker hashes the cached files to repeat the warning', async () => {
  const original = await readFile(fixture('eaw/tags/Faction.yaml'));
  const { impl } = fakeFetch({ 'eaw/tags/Faction.yaml': Buffer.concat([original, Buffer.from('# tampered\n')]) });
  const warnings: string[] = [];
  await ensureSchema({ repository, tag, cacheDir, fetch: impl, warn: (m) => warnings.push(m) });
  await writeFile(join(cacheDir, tag, '.complete'), `${repository}@${tag}\nunverified\n`);
  const again = await ensureSchema({ repository, tag, cacheDir, fetch: impl, warn: (m) => warnings.push(m) });
  expect(again.hashVerified).toBe(false);
  expect(warnings[1].replace(' (cached download)', '')).toBe(warnings[0]);
});

test('a verified cache hit does not warn', async () => {
  const { impl } = fakeFetch();
  await ensureSchema({ repository, tag, cacheDir, fetch: impl });
  const warnings: string[] = [];
  const again = await ensureSchema({ repository, tag, cacheDir, fetch: impl, warn: (m) => warnings.push(m) });
  expect(again.hashVerified).toBe(true);
  expect(warnings).toEqual([]);
});
