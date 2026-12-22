import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { loadExtension } from '../src/loaders/extension';
import { rawUrl } from '../src/loaders/schema-fetch';
import { buildRefIndex, resolveRef, type RefIndex } from '../src/model/refs';
import { editorCommandUrl, editorSettingUrl, extensionSourceUrl, loadSiteModel, type SiteModel } from '../src/model/site-model';

const schemaRepo = 'AlamoEngine-Tools/eaw-schema';
const schemaTag = 'v2.3.1';
const extRepo = 'AlamoEngine-Tools/pg-starwarsgame-lsp';
const extPath = 'PG.StarWarsGame.LSP.Client.VSCode/aet-eaw-edit';
const pinned = { repository: extRepo, tag: 'v0.5.2', path: extPath };
const fixtureRoot = join(import.meta.dirname, 'fixtures');
const schemaPrefix = rawUrl(schemaRepo, schemaTag, '');
const extPrefix = rawUrl(extRepo, 'v0.5.2', `${extPath}/`);

const fakeFetch = (async (input: string | URL | Request) => {
  const url = String(input);
  const release = `https://github.com/${extRepo}/releases/download/v0.5.2/`;
  if (url.startsWith(release)) return new Response(new Uint8Array(await readFile(join(fixtureRoot, 'sbom-mini', url.slice(release.length)))), { status: 200 });
  const file = url.startsWith(extPrefix) ? join(fixtureRoot, 'extension-mini', url.slice(extPrefix.length)) : join(fixtureRoot, 'schema-mini', url.slice(schemaPrefix.length));
  return new Response(new Uint8Array(await readFile(file)), { status: 200 });
}) as typeof fetch;

const sarif = join(fixtureRoot, 'diagnostics-mini.sarif.json');
const base = { schema: { repository: schemaRepo, tag: schemaTag }, diagnostics: { file: sarif } };

let cacheDir: string;
let model: SiteModel;
beforeAll(async () => {
  cacheDir = await mkdtemp(join(tmpdir(), 'editor-model-'));
  model = await loadSiteModel({ sources: { ...base, extension: pinned }, cacheDir, warn: () => {}, fetch: fakeFetch });
});
afterAll(() => rm(cacheDir, { recursive: true, force: true }));

describe('site model with the extension', () => {
  test('loads the pinned extension into the model', () => {
    expect(model.extension?.version).toBe('0.5.2');
    expect(model.extension?.commands).toHaveLength(5);
    expect(model.extensionSource).toEqual(pinned);
  });

  test('loads the SBOMs of the pinned release', () => {
    expect(model.sbom?.release).toBe('v0.5.2');
    expect(model.sbom?.extension?.packages).toHaveLength(5);
    expect(model.sbom?.server?.packages).toHaveLength(4);
  });

  test('without a pin the model has no SBOM', async () => {
    const bare = await loadSiteModel({ sources: base, cacheDir, warn: () => {}, fetch: fakeFetch });
    expect(bare.sbom).toBeUndefined();
  });

  test('without a pin the model has no extension and the build says so', async () => {
    const warnings: string[] = [];
    const bare = await loadSiteModel({ sources: base, cacheDir, warn: (m) => warnings.push(m), fetch: fakeFetch });
    expect(bare.extension).toBeUndefined();
    expect(bare.extensionSource).toBeUndefined();
    expect(warnings.some((w) => w.includes('extension') && w.includes('sources.json'))).toBe(true);
  });

  test('url helpers', () => {
    expect(editorCommandUrl('aet-eaw-edit.lsp.restartServer')).toBe('/eaw-edit/commands/#aet-eaw-edit.lsp.restartServer');
    expect(editorSettingUrl('aet-eaw-edit.lsp.debug.logLevel')).toBe('/eaw-edit/settings/#aet-eaw-edit.lsp.debug.logLevel');
    expect(extensionSourceUrl(pinned, 'package.json')).toBe(`https://github.com/${extRepo}/blob/v0.5.2/${extPath}/package.json`);
  });
});

describe('editor reference kinds', () => {
  let withExtension: RefIndex;
  beforeAll(async () => {
    const extension = await loadExtension(join(fixtureRoot, 'extension-mini'), () => {});
    withExtension = buildRefIndex({ ...model, extension });
  });

  test('a command and a setting resolve to their anchors', () => {
    expect(resolveRef(withExtension, 'editorCommand', 'aet-eaw-edit.lsp.restartServer')).toBe('/eaw-edit/commands/#aet-eaw-edit.lsp.restartServer');
    expect(resolveRef(withExtension, 'editorSetting', 'aet-eaw-edit.lsp.debug.logLevel')).toBe('/eaw-edit/settings/#aet-eaw-edit.lsp.debug.logLevel');
    expect(resolveRef(withExtension, 'editorSetting', 'aet-eaw-edit.nope')).toBeUndefined();
  });

  test('a command also resolves by its title, with or without its category', () => {
    expect(resolveRef(withExtension, 'editorCommand', 'EaWEdit: Restart LSP Server')).toBe('/eaw-edit/commands/#aet-eaw-edit.lsp.restartServer');
    expect(resolveRef(withExtension, 'editorCommand', 'Lua Debug: Refresh Scripts')).toBe('/eaw-edit/commands/#aet-eaw-edit.luaDebug.refreshScripts');
    expect(resolveRef(withExtension, 'editorCommand', 'Refresh Scripts')).toBe('/eaw-edit/commands/#aet-eaw-edit.luaDebug.refreshScripts');
  });

  test('an index built without the extension has empty editor maps', () => {
    const without = buildRefIndex({ ...model, extension: undefined });
    expect(resolveRef(without, 'editorCommand', 'aet-eaw-edit.lsp.restartServer')).toBeUndefined();
  });
});
