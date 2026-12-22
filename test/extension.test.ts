import { cp, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ensureExtension, loadExtension, type ExtensionModel } from '../src/loaders/extension';
import { rawUrl, SchemaFetchError } from '../src/loaders/schema-fetch';

const repository = 'AlamoEngine-Tools/pg-starwarsgame-lsp';
const tag = 'v0.5.2';
const path = 'PG.StarWarsGame.LSP.Client.VSCode/aet-eaw-edit';
const fixtureRoot = join(import.meta.dirname, 'fixtures', 'extension-mini');

let work: string;
beforeEach(async () => {
  work = await mkdtemp(join(tmpdir(), 'extension-'));
});
afterEach(() => rm(work, { recursive: true, force: true }));

async function load(dir = fixtureRoot): Promise<{ model: ExtensionModel; warnings: string[] }> {
  const warnings: string[] = [];
  const model = await loadExtension(dir, (m) => warnings.push(m));
  return { model, warnings };
}

/** A copy of the fixture with `package.json` edited by `edit`. */
async function variant(edit: (pkg: any) => void): Promise<string> {
  const dir = join(work, 'variant');
  await cp(fixtureRoot, dir, { recursive: true });
  const pkg = JSON.parse(await readFile(join(dir, 'package.json'), 'utf8'));
  edit(pkg);
  await writeFile(join(dir, 'package.json'), JSON.stringify(pkg));
  return dir;
}

describe('commands', () => {
  test('titles resolve through package.nls.json; an unresolved key stays raw and warns', async () => {
    const { model, warnings } = await load();
    const byId = Object.fromEntries(model.commands.map((c) => [c.id, c]));
    expect(model.commands).toHaveLength(5);
    expect(byId['aet-eaw-edit.lsp.restartServer'].title).toBe('EaWEdit: Restart LSP Server');
    expect(byId['aet-eaw-edit.luaDebug.refreshScripts']).toMatchObject({ title: 'Refresh Scripts', category: 'Lua Debug' });
    expect(byId['aet-eaw-edit.lsp.notInTable'].title).toBe('%command.notInTable.title%');
    expect(warnings.filter((w) => w.includes('command.notInTable.title'))).toHaveLength(1);
    expect(warnings).toHaveLength(1);
  });

  test('palette is false for a command hidden with when "false"', async () => {
    const { model } = await load();
    const palette = Object.fromEntries(model.commands.map((c) => [c.id, c.palette]));
    expect(palette['aet-eaw-edit.lsp.openStoryFile']).toBe(false);
    expect(palette['aet-eaw-edit.lsp.previewModel']).toBe(true);
    expect(palette['aet-eaw-edit.lsp.restartServer']).toBe(true);
  });

  test('contexts are the menus naming the command, deduplicated, without the palette', async () => {
    const { model } = await load();
    const ctx = Object.fromEntries(model.commands.map((c) => [c.id, c.contexts]));
    expect(ctx['aet-eaw-edit.lsp.previewModel']).toEqual(['editor/context', 'explorer/context']);
    expect(ctx['aet-eaw-edit.luaDebug.refreshScripts']).toEqual(['view/title', 'view/item/context']);
    expect(ctx['aet-eaw-edit.lsp.restartServer']).toEqual([]);
  });
});

describe('settings', () => {
  test('descriptions resolve, Markdown stays Markdown, defaults and scope are kept', async () => {
    const { model } = await load();
    const byId = Object.fromEntries(model.settings.map((s) => [s.id, s]));
    expect(model.settings).toHaveLength(6);
    const base = byId['aet-eaw-edit.lsp.source.baseGameDirectory'];
    expect(base.description).toContain('**base game**');
    expect(base).toMatchObject({ type: 'string', default: '', scope: 'machine-overridable' });
    expect('default' in byId['aet-eaw-edit.lsp.source.expansionDirectory']).toBe(false);
    expect(byId['aet-eaw-edit.tools.aloViewerExecutable'].description).toBe('Path of the ALO viewer.');
    expect(byId['aet-eaw-edit.experimental.storyEditing']).toMatchObject({ type: 'boolean', default: false });
  });

  test('groups come from the configuration sections, mapped to catalogue keys, in source order', async () => {
    const { model } = await load();
    expect(model.settings.map((s) => [s.id.replace('aet-eaw-edit.', ''), s.group])).toEqual([
      ['lsp.source.baseGameDirectory', 'game'],
      ['lsp.source.expansionDirectory', 'game'],
      ['lsp.localisation.language', 'localisation'],
      ['tools.aloViewerExecutable', 'game'],
      ['experimental.storyEditing', 'experimental'],
      ['lsp.debug.logLevel', 'development'],
    ]);
  });

  test('enum values keep their descriptions (enumDescriptions, markdownEnumDescriptions)', async () => {
    const { model } = await load();
    const byId = Object.fromEntries(model.settings.map((s) => [s.id, s]));
    expect(byId['aet-eaw-edit.lsp.localisation.language'].enumValues).toEqual([
      { value: 'ENGLISH', description: "The game's English text." },
      { value: 'GERMAN', description: "The game's **German** text." },
      { value: 'FRENCH' },
    ]);
    expect(byId['aet-eaw-edit.lsp.debug.logLevel'].enumValues).toEqual([
      { value: 'Information', description: 'Default output.' },
      { value: 'Debug', description: 'Adds trace detail.' },
    ]);
    expect(byId['aet-eaw-edit.tools.aloViewerExecutable'].enumValues).toBeUndefined();
  });

  test('without sections the group derives from the id second segment', async () => {
    const dir = await variant((pkg) => {
      const props = Object.assign({}, ...pkg.contributes.configuration.map((s: any) => s.properties));
      pkg.contributes.configuration = { title: 'x', properties: props };
    });
    const { model } = await load(dir);
    const group = Object.fromEntries(model.settings.map((s) => [s.id.replace('aet-eaw-edit.', ''), s.group]));
    expect(group['lsp.source.baseGameDirectory']).toBe('language');
    expect(group['lsp.localisation.language']).toBe('language');
    expect(group['tools.aloViewerExecutable']).toBe('game');
    expect(group['experimental.storyEditing']).toBe('experimental');
    expect(group['lsp.debug.logLevel']).toBe('language');
  });
});

describe('debugger', () => {
  test('attributes merge across launch and attach with their requests', async () => {
    const { model } = await load();
    expect(model.debugger?.type).toBe('eaw-lua');
    expect(model.debugger?.label).toBe('Empire at War Lua');
    expect(model.debugger?.attributes).toEqual([
      { name: 'program', requests: ['launch'], type: 'string', description: 'The game executable.' },
      { name: 'sourceRoots', requests: ['launch', 'attach'], type: 'string[]', description: 'Folders the sources map to.' },
      { name: 'host', requests: ['attach'], type: 'string', default: '127.0.0.1', description: 'Host the debug server listens on.' },
    ]);
  });

  test('initial configurations keep their order with names resolved', async () => {
    const { model } = await load();
    expect(model.debugger?.initialConfigurations).toEqual([
      { type: 'eaw-lua', request: 'attach', name: 'Attach to the game' },
      { type: 'eaw-lua', request: 'launch', name: 'Launch it', program: '' },
    ]);
  });

  test('no initial configurations gives an empty list', async () => {
    const dir = await variant((pkg) => delete pkg.contributes.debuggers[0].initialConfigurations);
    expect((await load(dir)).model.debugger?.initialConfigurations).toEqual([]);
  });

  test('no debuggers contribution gives undefined', async () => {
    const dir = await variant((pkg) => delete pkg.contributes.debuggers);
    expect((await load(dir)).model.debugger).toBeUndefined();
  });
});

describe('releases', () => {
  test('newest first with sections, bullets as entries and prose kept', async () => {
    const { model } = await load();
    expect(model.version).toBe('0.5.2');
    expect(model.releases.map((r) => r.version)).toEqual(['0.3.0', '0.2.0']);
    const [r3, r2] = model.releases;
    expect(r3.sections.map((s) => s.title)).toEqual(['Highlights', 'Features', 'Fixes']);
    const features = r3.sections[1];
    expect(features.entries).toHaveLength(2);
    expect(features.entries[0]).toMatch(/^\*\*Turret handles on hover\*\* - pointing at a turret/);
    expect(features.entries[0]).toContain('[#437](https://github.com/AlamoEngine-Tools/pg-starwarsgame-lsp/issues/437)');
    expect(features.entries[0]).not.toMatch(/^\s/m);
    const highlights = r3.sections[0];
    expect(highlights.entries).toEqual([]);
    expect(highlights.prose).toContain('#### Simplified setup');
    expect(highlights.prose).toContain('Nothing is downloaded');
    expect(highlights.prose).not.toContain('media/whats-new');
    expect(r2.sections[0].entries[0]).toContain('- A nested point.');
  });
});

describe('pgproj schema', () => {
  test('keys depth first with nested objects and array items, types, values, defaults and required', async () => {
    const { model } = await load();
    expect(model.pgproj?.file).toBe('resources/pgproj.schema.json');
    const keys = model.pgproj!.keys;
    expect(keys.map((k) => k.key)).toEqual([
      '$schema',
      '_type',
      'game',
      'directories',
      'directories.xml',
      'localisation',
      'localisation.type',
      'localisation.directory',
      'localisation.credits',
      'localisation.credits.detection',
      'projectReferences',
      'projectReferences[].path',
      'untyped',
    ]);
    const byKey = Object.fromEntries(keys.map((k) => [k.key, k]));
    expect(byKey._type).toEqual({ key: '_type', type: 'string', description: 'What this document is.', values: ['aetswg.ModProject'], required: false });
    expect(byKey.game.values).toEqual(['eaw', 'foc']);
    expect(byKey['directories.xml']).toEqual({ key: 'directories.xml', type: 'string[]', required: false });
    expect(byKey['localisation.type']).toMatchObject({ type: 'string', required: true });
    expect(byKey['localisation.type'].values).toBeUndefined();
    expect(byKey['localisation.directory'].required).toBe(true);
    expect(byKey['localisation.credits'].required).toBe(false);
    expect(byKey['localisation.credits.detection']).toEqual({
      key: 'localisation.credits.detection',
      type: 'string',
      description: '`convention`: files whose name begins with `credits` (the default).',
      values: ['convention', 'explicit', 'none'],
      default: 'convention',
      required: false,
    });
    expect(byKey.projectReferences.type).toBe('object[]');
    expect(byKey['projectReferences[].path'].required).toBe(true);
    expect(byKey.untyped).toEqual({ key: 'untyped', type: '', required: false });
  });

  test('a manifest without a .pgproj jsonValidation entry gives no schema', async () => {
    const dir = await variant((pkg) => delete pkg.contributes.jsonValidation);
    expect((await load(dir)).model.pgproj).toBeUndefined();
  });

  test('a remote schema URL warns and gives no schema', async () => {
    const dir = await variant((pkg) => (pkg.contributes.jsonValidation = [{ fileMatch: ['*.pgproj'], url: 'https://example.com/p.json' }]));
    const { model, warnings } = await load(dir);
    expect(model.pgproj).toBeUndefined();
    expect(warnings.some((w) => w.includes('https://example.com/p.json'))).toBe(true);
  });

  test('a schema path the fetch does not download fails naming it', async () => {
    const dir = await variant((pkg) => (pkg.contributes.jsonValidation = [{ fileMatch: '*.pgproj', url: './schemas/other.json' }]));
    await expect(load(dir)).rejects.toThrow(/schemas\/other\.json/);
  });

  test('a missing schema file fails naming it', async () => {
    const dir = await variant(() => {});
    await rm(join(dir, 'resources'), { recursive: true });
    await expect(load(dir)).rejects.toThrow(/pgproj\.schema\.json is missing/);
  });

  test('a schema without properties gives no keys', async () => {
    const dir = await variant(() => {});
    await writeFile(join(dir, 'resources', 'pgproj.schema.json'), '{"type":"object"}');
    expect((await load(dir)).model.pgproj).toEqual({ file: 'resources/pgproj.schema.json', keys: [] });
  });
});

describe('engines', () => {
  test('engines.vscode is kept as written; without it the model has none', async () => {
    expect((await load()).model.vscodeEngine).toBe('^1.107.0');
    const dir = await variant((pkg) => delete pkg.engines);
    expect((await load(dir)).model.vscodeEngine).toBeUndefined();
  });
});

describe('ensureExtension', () => {
  const prefix = rawUrl(repository, tag, `${path}/`);
  function fakeFetch(override: Record<string, number> = {}) {
    const requested: string[] = [];
    const impl = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      expect(url.startsWith(prefix)).toBe(true);
      const file = url.slice(prefix.length);
      requested.push(file);
      if (override[file]) return new Response('nope', { status: override[file] });
      return new Response(new Uint8Array(await readFile(join(fixtureRoot, file))), { status: 200 });
    });
    return { impl: impl as unknown as typeof fetch, spy: impl, requested };
  }

  test('downloads the files into <cache>/<tag> and reuses the cache', async () => {
    const f = fakeFetch();
    const dir = await ensureExtension({ repository, tag, path, cacheDir: work, fetch: f.impl, warn: () => {} });
    expect(dir).toBe(join(work, tag));
    expect(f.requested.sort()).toEqual(['CHANGELOG.md', 'package.json', 'package.nls.json', 'resources/pgproj.schema.json']);
    expect((await readdir(dir)).sort()).toEqual(['.complete', 'CHANGELOG.md', 'package.json', 'package.nls.json', 'resources']);
    expect(await readFile(join(dir, 'package.json'), 'utf8')).toBe(await readFile(join(fixtureRoot, 'package.json'), 'utf8'));
    expect(await readFile(join(dir, 'resources', 'pgproj.schema.json'), 'utf8')).toBe(
      await readFile(join(fixtureRoot, 'resources', 'pgproj.schema.json'), 'utf8'),
    );

    const again = fakeFetch();
    await ensureExtension({ repository, tag, path, cacheDir: work, fetch: again.impl, warn: () => {} });
    expect(again.spy).not.toHaveBeenCalled();
  });

  test('a cache from before a file joined the list is fetched again', async () => {
    const dir = await ensureExtension({ repository, tag, path, cacheDir: work, fetch: fakeFetch().impl, warn: () => {} });
    await rm(join(dir, 'resources'), { recursive: true });
    const again = fakeFetch();
    await ensureExtension({ repository, tag, path, cacheDir: work, fetch: again.impl, warn: () => {} });
    expect(again.requested).toContain('resources/pgproj.schema.json');
    expect((await readdir(dir)).sort()).toContain('resources');
  });

  test('a missing file fails the build naming it and leaves no complete cache', async () => {
    const f = fakeFetch({ 'CHANGELOG.md': 404 });
    const run = ensureExtension({ repository, tag, path, cacheDir: work, fetch: f.impl, warn: () => {}, retryDelays: [] });
    await expect(run).rejects.toBeInstanceOf(SchemaFetchError);
    await expect(run).rejects.toThrow(/CHANGELOG\.md/);
    expect((await readdir(work)).filter((n) => !n.endsWith('.partial'))).toEqual([]);
  });
});
