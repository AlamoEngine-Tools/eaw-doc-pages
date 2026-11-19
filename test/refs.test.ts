import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { allFunctions, luaType } from '../src/loaders/lua';
import { rawUrl } from '../src/loaders/schema-fetch';
import { buildRefIndex, resolveLuaType, resolveRef, resolveSchemaRef, type RefIndex, type RefKind } from '../src/model/refs';
import { loadSiteModel, type SiteModel } from '../src/model/site-model';

const repository = 'AlamoEngine-Tools/eaw-schema';
const tag = 'v2.3.1';
const fixtureRoot = join(import.meta.dirname, 'fixtures');
const prefix = rawUrl(repository, tag, '');
const fakeFetch = (async (input: string | URL | Request) => {
  const rel = String(input).slice(prefix.length);
  return new Response(new Uint8Array(await readFile(join(fixtureRoot, 'schema-mini', rel))), { status: 200 });
}) as typeof fetch;

let cacheDir: string;
let model: SiteModel;
let idx: RefIndex;

beforeAll(async () => {
  cacheDir = await mkdtemp(join(tmpdir(), 'refs-'));
  model = await loadSiteModel({
    sources: { schema: { repository, tag }, diagnostics: { file: join(fixtureRoot, 'diagnostics-mini.sarif.json') } },
    cacheDir,
    warn: () => {},
    fetch: fakeFetch,
  });
  idx = buildRefIndex(model);
});
afterAll(() => rm(cacheDir, { recursive: true, force: true }));

test('resolves every kind on the fixture model', () => {
  const expected: [RefKind, string, string | undefined][] = [
    ['xmlType', 'Faction', '/xml/types/Faction/'],
    ['xmlTag', 'Texture_Name', '/xml/tags/Texture_Name/'],
    ['xmlEnum', 'AbilityFlagType', '/xml/enums/AbilityFlagType/'],
    ['xmlSet', 'AbilityType', '/xml/sets/AbilityType/'],
    ['xmlKind', 'Planet', '/xml/kinds/Planet/'],
    ['xmlFile', 'data/xml/factionfiles.xml', '/xml/files/#data-xml-factionfiles-xml'],
    ['luaFunction', 'ScriptMessage', '/lua/functions/ScriptMessage/'],
    ['luaClass', 'Player', '/lua/classes/Player/'],
    ['luaAlias', 'AbilityType', '/xml/sets/AbilityType/'],
    ['luaLibrary', 'PGBase', '/lua/libraries/PGBase/'],
    ['diagnostic', 'aetswg-003-0069', '/editor/diagnostics/aetswg-003-0069/'],
  ];
  for (const [kind, name, url] of expected) {
    const got = resolveRef(idx, kind, name);
    expect(got, `${kind}:${name}`).toBeDefined();
    if (url) expect(got).toBe(url);
  }
  expect(resolveRef(idx, 'xmlType', 'Nope')).toBeUndefined();
});

test('xml tag lookup is case-insensitive', () =>
  expect(resolveRef(idx, 'xmlTag', 'texture_name')).toBe('/xml/tags/Texture_Name/'));

test('refKindUnknownRendersText', () => {
  const w: string[] = [];
  const local = buildRefIndex(model, (m) => w.push(m));
  expect(resolveSchemaRef(local, { referenceKind: 'SomethingNew', referenceType: 'X' })).toEqual({ text: 'SomethingNew' });
  expect(w.some((m) => m.includes('SomethingNew'))).toBe(true);
});

test('resolveSchemaRef maps the known kinds', () => {
  expect(resolveSchemaRef(idx, { referenceKind: 'enum', enumName: 'AbilityFlagType' })).toEqual({ kind: 'xmlEnum', name: 'AbilityFlagType' });
  expect(resolveSchemaRef(idx, { referenceKind: 'hardcodedSet', referenceType: 'AbilityType' })).toEqual({ kind: 'xmlSet', name: 'AbilityType' });
  expect(resolveSchemaRef(idx, { referenceKind: 'xmlObject', referenceType: 'Faction' })).toEqual({ kind: 'xmlType', name: 'Faction' });
  expect(resolveSchemaRef(idx, { referenceKind: 'textureFile' })).toEqual({ text: 'texture file' });
  expect(resolveSchemaRef(idx, { referenceKind: 'boneName' })).toEqual({ text: 'bone' });
  expect(resolveSchemaRef(idx, { referenceKind: 'localisationKey' })).toEqual({ text: 'localisation key' });
  expect(resolveSchemaRef(idx, { referenceKind: 'workspaceFile', referenceType: 'StoryPlotManifest' })).toEqual({ text: 'workspace file' });
  expect(resolveSchemaRef(idx, { referenceKind: 'unknown' })).toEqual({ text: 'unknown' });
});

test('xmlObject resolves a kind name too', () => {
  expect(resolveSchemaRef(idx, { referenceKind: 'xmlObject', referenceType: 'Planet' })).toEqual({ kind: 'xmlKind', name: 'Planet' });
});

test('resolveLuaType links class members and leaves nil as text', () => {
  expect(resolveLuaType(idx, luaType('Player|nil'))).toEqual([
    { member: 'Player', url: resolveRef(idx, 'luaClass', 'Player') },
    { member: 'nil' },
  ]);
  expect(resolveLuaType(idx, luaType('AbilityType'))).toEqual([{ member: 'AbilityType', url: '/xml/sets/AbilityType/' }]);
  // Faction is an alias of string literals with no matching set or enum: text only
  expect(resolveLuaType(idx, luaType('Faction'))).toEqual([{ member: 'Faction' }]);
});

test('buildRefIndex lists the fixture unresolved aetref with file and line', () => {
  const fn = allFunctions(model.lua).find((f) => f.name === 'ScriptMessage')!;
  expect(idx.unresolved).toContainEqual({
    kind: 'xmlType',
    name: 'Nowhere',
    source: { file: fn.file, line: fn.line, context: expect.stringContaining('ScriptMessage') },
  });
  const keys = idx.unresolved.map((u) => `${u.kind}:${u.name}:${u.source.file}:${u.source.line}`);
  expect(new Set(keys).size).toBe(keys.length);
  const files = idx.unresolved.map((u) => u.source.file);
  expect(files).toEqual([...files].sort((a, b) => a.localeCompare(b)));
  expect(idx.unresolved.find((u) => u.name === 'Faction' && u.kind === 'xmlType')).toBeUndefined();
});
