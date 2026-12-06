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
    ['xmlEnum', 'AbilityType', '/xml/enums/AbilityType/'],
    ['xmlReference', 'StoryFlag', '/xml/story-events-and-rewards/#StoryFlag'],
    ['xmlKind', 'Planet', '/xml/kinds/Planet/'],
    ['xmlFile', 'data/xml/factionfiles.xml', '/xml/files/#data-xml-factionfiles-xml'],
    ['luaFunction', 'ScriptMessage', '/lua/functions/ScriptMessage/'],
    ['luaClass', 'Player', '/lua/classes/Player/'],
    ['luaAlias', 'AbilityType', '/xml/enums/AbilityType/'],
    ['luaLibrary', 'PGBase', '/lua/libraries/PGBase/'],
    ['diagnostic', 'aetswg-003-0069', '/eaw-edit/diagnostics/aetswg-003-0069/'],
  ];
  for (const [kind, name, url] of expected) {
    const got = resolveRef(idx, kind, name);
    expect(got, `${kind}:${name}`).toBeDefined();
    if (url) expect(got).toBe(url);
  }
  expect(resolveRef(idx, 'xmlType', 'Nope')).toBeUndefined();
});

test('a diagnostic group wildcard resolves to the group page', () => {
  expect(resolveRef(idx, 'diagnostic', 'aetswg-003-*')).toBe('/eaw-edit/diagnostics/values/');
  expect(resolveRef(idx, 'diagnostic', 'aetswg-099-*')).toBeUndefined();
});

test('xml tag lookup is case-insensitive', () =>
  expect(resolveRef(idx, 'xmlTag', 'texture_name')).toBe('/xml/tags/Texture_Name/'));

test('refKindUnknownRendersText', () => {
  const w: string[] = [];
  const local = buildRefIndex(model, (m) => w.push(m));
  expect(resolveSchemaRef(local, { referenceKind: 'SomethingNew', referenceType: 'X' })).toEqual({ raw: 'SomethingNew' });
  expect(w.some((m) => m.includes('SomethingNew'))).toBe(true);
});

test('resolveSchemaRef maps the known kinds', () => {
  expect(resolveSchemaRef(idx, { referenceKind: 'enum', enumName: 'AbilityFlagType' })).toEqual({ kind: 'xmlEnum', name: 'AbilityFlagType' });
  expect(resolveSchemaRef(idx, { referenceKind: 'xmlObject', referenceType: 'Faction' })).toEqual({ kind: 'xmlType', name: 'Faction' });
  expect(resolveSchemaRef(idx, { referenceKind: 'textureFile' })).toEqual({ textKey: 'site.refText.textureFile' });
  expect(resolveSchemaRef(idx, { referenceKind: 'boneName' })).toEqual({ textKey: 'site.refText.boneName' });
  expect(resolveSchemaRef(idx, { referenceKind: 'localisationKey' })).toEqual({ textKey: 'site.refText.localisationKey' });
  expect(resolveSchemaRef(idx, { referenceKind: 'workspaceFile', referenceType: 'StoryPlotManifest' })).toEqual({ textKey: 'site.refText.workspaceFile' });
  expect(resolveSchemaRef(idx, { referenceKind: 'unknown' })).toEqual({ textKey: 'site.refText.unknown' });
  expect(resolveSchemaRef(idx, {})).toEqual({ textKey: 'site.refText.unknown' });
});

test('every refText key is in the catalogue', async () => {
  const en = (await import('../src/content/i18n/en.json')).default as Record<string, string>;
  for (const k of ['textureFile', 'modelFile', 'audioFile', 'mapFile', 'boneName', 'localisationKey', 'workspaceFile', 'unknown']) {
    const r = resolveSchemaRef(idx, { referenceKind: k });
    expect('textKey' in r && en[r.textKey]).toBeTruthy();
  }
});

test('xmlObject resolves a kind name too', () => {
  expect(resolveSchemaRef(idx, { referenceKind: 'xmlObject', referenceType: 'Planet' })).toEqual({ kind: 'xmlKind', name: 'Planet' });
});

test('xmlObject resolves a story name from references.yaml', () => {
  expect(resolveSchemaRef(idx, { referenceKind: 'xmlObject', referenceType: 'StoryFlag' })).toEqual({ kind: 'xmlReference', name: 'StoryFlag' });
  // A name references.yaml does not declare stays an unresolved type.
  expect(resolveSchemaRef(idx, { referenceKind: 'xmlObject', referenceType: 'StoryNope' })).toEqual({ kind: 'xmlType', name: 'StoryNope' });
});

test('resolveLuaType links class members and leaves nil as text', () => {
  expect(resolveLuaType(idx, luaType('Player|nil'))).toEqual([
    { member: 'Player', url: resolveRef(idx, 'luaClass', 'Player') },
    { member: 'nil' },
  ]);
  expect(resolveLuaType(idx, luaType('AbilityType'))).toEqual([{ member: 'AbilityType', url: '/xml/enums/AbilityType/' }]);
  // Faction is an alias of string literals with no matching enum: text only
  expect(resolveLuaType(idx, luaType('Faction'))).toEqual([{ member: 'Faction' }]);
});

test('host globals and entry points resolve to their anchors', () => {
  const m = structuredClone(model);
  const type = { text: 'Player', members: ['Player'] };
  m.lua.engine = [{ file: 'globals.d.lua', items: [{ kind: 'global', g: { name: 'PlayerObject', file: 'globals.d.lua', line: 1, type, doc: [] } }] }];
  m.lua.entryPoints = [{ name: 'main', caller: 'engine', kinds: [], description: '' }];
  const index = buildRefIndex(m);
  expect(resolveRef(index, 'luaGlobal', 'PlayerObject')).toBe('/lua/globals/#PlayerObject');
  expect(resolveRef(index, 'luaEntryPoint', 'main')).toBe('/lua/entry-points/#main');
  expect(resolveRef(index, 'luaGlobal', 'Nope')).toBeUndefined();
});

test('buildRefIndex lists the owner of a tag file whose stem is not a type, once, with the tag file', () => {
  const owners = idx.unresolved.filter((u) => u.kind === 'xmlType' && u.name === 'StoryPlotManifest');
  expect(owners).toEqual([{ kind: 'xmlType', name: 'StoryPlotManifest', source: { file: 'tags/StoryPlotManifest.yaml', context: 'StoryPlotManifest' } }]);
  expect(idx.unresolved.find((u) => u.kind === 'xmlType' && u.name === 'GameObjectType')).toBeUndefined();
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
