import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { rawUrl } from '../src/loaders/schema-fetch';
import type { TagGroup } from '../src/loaders/xml';
import { getSiteModel, resetSiteModel } from '../src/model/build-context';
import {
  diagnosticGroupUrl,
  fileAnchor,
  loadSiteModel,
  luaClassUrl,
  luaEngineUrl,
  luaEntryPointUrl,
  luaFunctionUrl,
  luaGlobalUrl,
  slugify,
  tagUrl,
  type SiteModel,
} from '../src/model/site-model';

const repository = 'AlamoEngine-Tools/eaw-schema';
const tag = 'v2.3.1';
const fixtureRoot = join(import.meta.dirname, 'fixtures');
const sarif = join(fixtureRoot, 'diagnostics-mini.sarif.json');

let cacheDir: string;
beforeEach(async () => {
  cacheDir = await mkdtemp(join(tmpdir(), 'site-model-'));
  resetSiteModel();
});
afterEach(async () => {
  await rm(cacheDir, { recursive: true, force: true });
  resetSiteModel();
});

const prefix = rawUrl(repository, tag, '');
const fakeFetch = (async (input: string | URL | Request) => {
  const rel = String(input).slice(prefix.length);
  return new Response(new Uint8Array(await readFile(join(fixtureRoot, 'schema-mini', rel))), { status: 200 });
}) as typeof fetch;

const sources = (file: string) => ({ schema: { repository, tag }, diagnostics: { file } });

test('loadSiteModel joins xml, lua and diagnostics', async () => {
  const warnings: string[] = [];
  const model = await loadSiteModel({
    sources: sources(sarif),
    cacheDir,
    warn: (m) => warnings.push(m),
    fetch: fakeFetch,
  });
  expect(model.schemaTag).toBe(tag);
  expect(model.xml.types.length).toBeGreaterThan(0);
  expect(model.tagGroups.length).toBeGreaterThan(0);
  expect(model.tagGroups.map((g) => g.key)).toEqual(model.tagGroups.map((g) => g.canonical.toLowerCase()));
  expect(model.lua.libraries.length + model.lua.engine.length).toBeGreaterThan(0);
  expect(model.diagnostics.find((r) => r.id === 'aetswg-001-0001')?.name).toBe('MinimalRule');
  expect(model.diagnosticsVersion).toBe('1.4.2');
});

test('diagnosticsSourceUrl needs repository and generatedFrom', async () => {
  const load = (diagnostics: Record<string, string>) =>
    loadSiteModel({ sources: { schema: { repository, tag }, diagnostics: { file: sarif, ...diagnostics } }, cacheDir, warn: () => {}, fetch: fakeFetch });
  expect((await load({ repository: 'o/r', generatedFrom: 'abc1234' })).diagnosticsSourceUrl).toBe('https://github.com/o/r/tree/abc1234');
  expect((await load({ repository: 'o/r' })).diagnosticsSourceUrl).toBeUndefined();
  expect((await load({})).diagnosticsSourceUrl).toBeUndefined();
});

test('a missing diagnostics file warns and yields no rules', async () => {
  const warnings: string[] = [];
  const model = await loadSiteModel({
    sources: sources('data/missing.sarif.json'),
    cacheDir,
    warn: (m) => warnings.push(m),
    fetch: fakeFetch,
    root: cacheDir,
  });
  expect(model.diagnostics).toEqual([]);
  expect(model.diagnosticsVersion).toBeUndefined();
  expect(warnings).toContain('diagnostics: data/missing.sarif.json not found; no diagnostic pages');
});

test('url helpers follow the fixed scheme', () => {
  expect(tagUrl({ canonical: 'Texture_Name' } as TagGroup)).toBe('/xml/tags/Texture_Name/');
  expect(diagnosticGroupUrl({ group: 'CrossTag', groupNumber: 7 })).toBe('/eaw-edit/diagnostics/crosstag/');
  expect(fileAnchor('data/xml/gameobjectfiles.xml')).toBe('/xml/files/#data-xml-gameobjectfiles-xml');
  expect(slugify('A  b_C.d')).toBe('a-b-c-d');
  expect(luaFunctionUrl('GameObject.Get_Health')).toBe('/lua/classes/GameObject/#Get_Health');
  expect(luaFunctionUrl('ScriptMessage')).toBe('/lua/functions/ScriptMessage/');
  expect(luaClassUrl('GameObject')).toBe('/lua/classes/GameObject/');
  expect(luaEngineUrl()).toBe('/lua/engine/');
  expect(luaGlobalUrl('PlayerObject')).toBe('/lua/globals/#PlayerObject');
  expect(luaEntryPointUrl('main')).toBe('/lua/entry-points/#main');
});

test('getSiteModel loads once per process', async () => {
  const model = { schemaTag: tag } as SiteModel;
  const loader = vi.fn(async () => model);
  const a = await getSiteModel(loader);
  const b = await getSiteModel(loader);
  expect(a).toBe(model);
  expect(b).toBe(model);
  expect(loader).toHaveBeenCalledTimes(1);
});
