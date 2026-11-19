import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import {
  computeBaselineHash,
  ensureSchema,
  rawUrl,
  SchemaFetchError,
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

/** A fetch that serves fixture bytes; `override` maps a relPath to a replacement body or a status. */
function fakeFetch(override: Record<string, Buffer | number> = {}) {
  const requested: string[] = [];
  const prefix = rawUrl(repository, tag, '');
  const impl = vi.fn(async (input: string | URL | Request) => {
    const url = String(input);
    expect(url.startsWith(prefix)).toBe(true);
    const rel = url.slice(prefix.length);
    requested.push(rel);
    const o = override[rel];
    if (typeof o === 'number') return new Response('nope', { status: o });
    const body = o ?? (await readFile(fixture(rel)));
    return new Response(new Uint8Array(body), { status: 200 });
  });
  return { impl: impl as unknown as typeof fetch, spy: impl, requested };
}

test('rawUrl builds the tag URL', () =>
  expect(rawUrl('AlamoEngine-Tools/eaw-schema', 'v2.3.1', 'eaw/_index.json')).toBe(
    'https://raw.githubusercontent.com/AlamoEngine-Tools/eaw-schema/refs/tags/v2.3.1/eaw/_index.json',
  ));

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
    ...[...index.tags, ...index.types, ...index.kinds, ...index.enums, ...index.hardcoded, ...index.meta].map(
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
  // the verdict survives a cache hit
  const again = await ensureSchema({ repository, tag, cacheDir, fetch: impl, warn: (m) => warnings.push(m) });
  expect(again.hashVerified).toBe(false);
  expect(warnings).toHaveLength(1);
});

test('ensureSchema names eaw/_index.json when it is not JSON', async () => {
  const { impl } = fakeFetch({ 'eaw/_index.json': Buffer.from('{ not json') });
  const err = await ensureSchema({ repository, tag, cacheDir, fetch: impl }).catch((e) => e);
  expect(err).toBeInstanceOf(SchemaFetchError);
  expect(err.message).toContain('eaw/_index.json');
});

test('ensureSchema names eaw/_index.json when a list is missing', async () => {
  const index = JSON.parse(await readFile(fixture('eaw/_index.json'), 'utf8'));
  delete index.tags;
  const { impl } = fakeFetch({ 'eaw/_index.json': Buffer.from(JSON.stringify(index)) });
  const err = await ensureSchema({ repository, tag, cacheDir, fetch: impl }).catch((e) => e);
  expect(err).toBeInstanceOf(SchemaFetchError);
  expect(err.message).toContain('eaw/_index.json');
  expect(err.message).toContain('tags');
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
