import { join } from 'node:path';
import { beforeAll, describe, expect, test } from 'vitest';
import CommandsTable from '../../src/components/CommandsTable.astro';
import DebuggerAttributes from '../../src/components/DebuggerAttributes.astro';
import DebuggerLaunchJson from '../../src/components/DebuggerLaunchJson.astro';
import PgprojKeys from '../../src/components/PgprojKeys.astro';
import ReleaseNotes from '../../src/components/ReleaseNotes.astro';
import SettingsBody from '../../src/components/SettingsBody.astro';
import SourceNote from '../../src/components/SourceNote.astro';
import VscodeMinimum from '../../src/components/VscodeMinimum.astro';
import { groupSettings, minimumVersion, releaseAnchor, renderInline, renderReleases, renderSettings, whereWords } from '../../src/lib/editor-pages';
import { loadExtension, type ExtensionModel } from '../../src/loaders/extension';
import { render } from './helpers';

/** The rendered HTML without scoped-style attributes, entities of quotes decoded. */
const view = async (component: Parameters<typeof render>[0], props: Record<string, unknown>) =>
  (await render(component, props)).replace(/ data-astro-cid-[\w-]+(="[^"]*")?/g, '').replaceAll('&quot;', '"').replaceAll('&#39;', "'");

let ext: ExtensionModel;
beforeAll(async () => {
  ext = await loadExtension(join(import.meta.dirname, '..', 'fixtures', 'extension-mini'), () => {});
});

/** A stand-in for the Markdown pipeline: paragraphs and `**bold**`, `[text](url)`, list items. */
const fakeMarkdown = async (md: string) =>
  md
    .split(/\n\n+/)
    .map((block) => {
      const inline = (s: string) => s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
      if (block.startsWith('- ')) return `<ul>${block.split(/\n(?=- )/).map((li) => `<li>${inline(li.slice(2))}</li>`).join('')}</ul>`;
      const heading = /^(#+) (.*)$/.exec(block);
      if (heading) return `<h${heading[1].length} id="x">${heading[2]}</h${heading[1].length}>`;
      return `<p>${inline(block)}</p>`;
    })
    .join('\n');

const rows = (html: string) => [...html.matchAll(/<tr[^>]*data-name="([^"]*)"/g)].map((m) => m[1]);

describe('CommandsTable', () => {
  test('rows sorted by title, each with the command id as anchor, Id in code and Where as words', async () => {
    const html = await view(CommandsTable, { commands: ext.commands });
    expect(rows(html)).toEqual([
      '%command.notintable.title%',
      'eawedit: open story file',
      'eawedit: preview model',
      'eawedit: restart lsp server',
      'lua debug: refresh scripts',
    ]);
    expect(html).toMatch(/<tr id="aet-eaw-edit\.lsp\.restartServer"/);
    expect(html).toContain('<code>aet-eaw-edit.lsp.restartServer</code>');
    expect(html).toMatch(/<th[^>]*scope="col"[^>]*>Name<\/th><th[^>]*>Id<\/th><th[^>]*>Where<\/th>/);
    expect(html).toContain('Rows: 5');
    expect(html).toContain('type="search"');
  });

  test('Where lists the palette first, then the menus as short words; a hidden command has no Palette', async () => {
    const html = await view(CommandsTable, { commands: ext.commands });
    const cell = (id: string) =>
      new RegExp(`id="${id.replaceAll('.', '\\.')}".*?</code></td><td>(.*?)</td></tr>`, 's').exec(html)?.[1].replace(/<[^>]+>/g, '');
    expect(cell('aet-eaw-edit.lsp.previewModel')).toBe('Palette, Editor menu, Explorer menu');
    expect(cell('aet-eaw-edit.lsp.openStoryFile')).toBe('Editor menu');
    expect(cell('aet-eaw-edit.luaDebug.refreshScripts')).toBe('Palette, View title, Item menu');
    expect(cell('aet-eaw-edit.lsp.restartServer')).toBe('Palette');
  });

  test('the name shows the category prefix as written', async () => {
    const html = await view(CommandsTable, { commands: ext.commands });
    expect(html).toContain('>Lua Debug: Refresh Scripts<');
    expect(html).toContain('>EaWEdit: Restart LSP Server<');
  });

  test('an unknown menu shows as its id', () => {
    expect(whereWords({ palette: false, contexts: ['webview/context'] })).toEqual(['webview/context']);
  });

  test('no commands renders nothing', async () => {
    const html = await view(CommandsTable, { commands: [] });
    expect(html).not.toContain('<table');
    expect(html).not.toContain('<h2');
  });
});

describe('SettingsBody', () => {
  test('groups appear in the fixed order under section headings, each with its rows and anchors', async () => {
    const html = await view(SettingsBody, { settings: ext.settings });
    const headings = [...html.matchAll(/<h2[^>]*>(.*?)<\/h2>/g)].map((m) => m[1].replace(/<[^>]+>/g, ''));
    expect(headings).toEqual(['Game installation and tools', 'Localisation', 'Experimental', 'Development']);
    expect(html.match(/<table/g)).toHaveLength(4);
    expect(html.match(/type="search"/g)).toHaveLength(1);
    expect(html).toMatch(/<tr id="aet-eaw-edit\.lsp\.source\.baseGameDirectory"/);
    expect(html).toMatch(/<th[^>]*>Setting<\/th><th[^>]*>Type<\/th><th[^>]*>Default<\/th><th[^>]*>Description<\/th>/);
    expect(html).toContain('Rows: 6');
  });

  test('defaults render as JSON, empty when none', async () => {
    const html = await view(SettingsBody, { settings: ext.settings });
    const row = (id: string) => new RegExp(`<tr id="${id.replaceAll('.', '\\.')}".*?</tr>`, 's').exec(html)![0];
    expect(row('aet-eaw-edit.lsp.source.baseGameDirectory')).toContain('<code>""</code>');
    expect(row('aet-eaw-edit.experimental.storyEditing')).toContain('<code>false</code>');
    expect(row('aet-eaw-edit.lsp.source.expansionDirectory')).toMatch(/<td><\/td><td>/);
  });

  test('descriptions use the rendered HTML, else the escaped source; enum values list under the description', async () => {
    const rendered = await renderSettings(ext.settings, fakeMarkdown);
    const html = await view(SettingsBody, { settings: rendered });
    expect(html).toContain('Folder of the <strong>base game</strong>');
    expect(html).toContain('<a href="/eaw-edit/setup/">the set-up page</a>');
    expect(html).toContain('<li><code>GERMAN</code> <span>The game\'s <strong>German</strong> text.</span></li>');
    expect(html).toContain('<li><code>FRENCH</code></li>');
    expect(html).not.toMatch(/<td><p>/);

    const plain = await view(SettingsBody, { settings: ext.settings });
    expect(plain).toContain('Folder of the **base game**');
    expect(plain).toContain('<li><code>Debug</code> <span>Adds trace detail.</span></li>');
  });

  test('a group with no setting has no heading; no settings renders nothing', async () => {
    const html = await view(SettingsBody, { settings: ext.settings.filter((s) => s.group === 'game') });
    expect([...html.matchAll(/<h2/g)]).toHaveLength(1);
    expect(await view(SettingsBody, { settings: [] })).not.toContain('<h2');
  });

  test('groupSettings orders by the fixed list and folds unknown keys into Other', () => {
    const groups = groupSettings([{ group: 'development' }, { group: 'zzz' }, { group: 'language' }]);
    expect(groups.map((g) => g.group)).toEqual(['language', 'development', 'other']);
    expect(groups[2].settings).toEqual([{ group: 'zzz' }]);
  });
});

describe('ReleaseNotes', () => {
  test('one section per release with an anchor, subheadings per section, and an index of versions on top', async () => {
    const releases = await renderReleases(ext.releases, fakeMarkdown);
    const html = await view(ReleaseNotes, { releases });
    expect(html).toMatch(/<nav[^>]*aria-label="Releases"[^>]*>.*<a href="#v0-3-0">0\.3\.0<\/a>.*<a href="#v0-2-0">0\.2\.0<\/a>/s);
    expect(html.indexOf('<nav')).toBeLessThan(html.indexOf('id="v0-3-0"'));
    expect(html.indexOf('id="v0-3-0"')).toBeLessThan(html.indexOf('id="v0-2-0"'));
    expect(html).toMatch(/<h2[^>]*id="v0-3-0"[^>]*>(?:<[^>]+>)*0\.3\.0/);
    const subs = [...html.matchAll(/<h3[^>]*>(.*?)<\/h3>/g)].map((m) => m[1].replace(/<[^>]+>/g, ''));
    expect(subs).toEqual(['Highlights', 'Features', 'Fixes', 'Features']);
  });

  test('entries render as Markdown and keep their issue links', async () => {
    const releases = await renderReleases(ext.releases, fakeMarkdown);
    const html = await view(ReleaseNotes, { releases });
    expect(html).toContain('<strong>Turret handles on hover</strong>');
    expect(html).toContain('<a href="https://github.com/AlamoEngine-Tools/pg-starwarsgame-lsp/issues/437">#437</a>');
    expect(html).not.toMatch(/ id="x"/);
  });

  test('without rendered HTML the entries show as escaped text; nothing renders for no releases', async () => {
    const html = await view(ReleaseNotes, { releases: ext.releases });
    expect(html).toContain('<li>**Reset all turrets** - one button puts every turret back');
    const none = await view(ReleaseNotes, { releases: [] });
    expect(none).not.toContain('<h2');
    expect(none).not.toContain('<nav');
  });

  test('releaseAnchor', () => expect(releaseAnchor('0.5.2')).toBe('v0-5-2'));
});

describe('renderInline', () => {
  test('a single paragraph is unwrapped, several stay paragraphs', async () => {
    expect(await renderInline('a **b**', fakeMarkdown)).toBe('a <strong>b</strong>');
    expect(await renderInline('a\n\nb', fakeMarkdown)).toBe('<p>a</p>\n<p>b</p>');
  });
});

describe('DebuggerAttributes', () => {
  test('lists attribute, request, default and description', async () => {
    const html = await view(DebuggerAttributes, { attributes: ext.debugger!.attributes });
    expect(html).toMatch(/<th[^>]*>Attribute<\/th><th[^>]*>Request<\/th><th[^>]*>Default<\/th><th[^>]*>Description<\/th>/);
    expect(html).toContain('<code>host</code>');
    expect(html).toContain('<code>"127.0.0.1"</code>');
    expect(html).toContain('<td>attach</td>');
    expect(html).toContain('<td>launch, attach</td>');
    expect(html).toContain('The game executable.');
    expect(html).not.toContain('type="search"');
  });

  test('no attributes renders nothing', async () => {
    expect(await view(DebuggerAttributes, { attributes: [] })).not.toContain('<table');
  });
});

describe('PgprojKeys', () => {
  test('lists key, type, default and description, sorted, without $schema', async () => {
    const html = await view(PgprojKeys, { keys: ext.pgproj!.keys });
    expect(html).toMatch(/<th[^>]*>Key<\/th><th[^>]*>Type<\/th><th[^>]*>Default<\/th><th[^>]*>Description<\/th>/);
    expect(rows(html)).toEqual([
      '_type',
      'directories',
      'directories.xml',
      'game',
      'localisation',
      'localisation.credits',
      'localisation.credits.detection',
      'localisation.directory',
      'localisation.type',
      'projectreferences',
      'projectreferences[].path',
      'untyped',
    ]);
    expect(html).not.toContain('$schema');
    expect(html).not.toContain('type="search"');
  });

  test('enum and const values stand in for the type, in code; defaults are JSON', async () => {
    const html = await view(PgprojKeys, { keys: ext.pgproj!.keys });
    const row = (id: string) => new RegExp(`<tr id="${id}"[^>]*>(.*?)</tr>`, 's').exec(html)?.[1] ?? '';
    const detection = row('pgproj-localisation-credits-detection');
    expect(detection).toContain('<code>convention</code>, <code>explicit</code>, <code>none</code>');
    expect(detection).toContain('<code>"convention"</code>');
    expect(detection).toContain('<code>convention</code>: files whose name begins with <code>credits</code> (the default).');
    expect(row('pgproj-_type')).toContain('<code>aetswg.ModProject</code>');
    expect(row('pgproj-directories-xml')).toContain('<code>string[]</code>');
    expect(row('pgproj-projectreferences-path')).toContain('<code>projectReferences[].path</code>');
  });

  test('a key its parent requires is flagged; one without type or description has empty cells', async () => {
    const html = await view(PgprojKeys, { keys: ext.pgproj!.keys });
    const row = (id: string) => new RegExp(`<tr id="${id}"[^>]*>(.*?)</tr>`, 's').exec(html)?.[1] ?? '';
    expect(row('pgproj-localisation-type')).toContain('>Required</span>');
    expect(row('pgproj-localisation-credits')).not.toContain('Required');
    expect(row('pgproj-untyped')).toMatch(/<\/th><td><\/td><td><\/td><td><\/td>$/);
  });

  test('no keys renders nothing', async () => {
    expect(await view(PgprojKeys, { keys: [] })).not.toContain('<table');
  });
});

describe('VscodeMinimum', () => {
  test('shows the lowest version of the engine range', async () => {
    expect((await view(VscodeMinimum, { engine: ext.vscodeEngine })).trim()).toBe('1.107');
    expect((await view(VscodeMinimum, { engine: '1.x' })).trim()).toBe('1.x');
  });

  test('minimumVersion reads caret, tilde and >= ranges and drops a zero patch only', () => {
    expect(minimumVersion('^1.107.0')).toBe('1.107');
    expect(minimumVersion('>=1.90.0')).toBe('1.90');
    expect(minimumVersion('~1.107.3')).toBe('1.107.3');
    expect(minimumVersion('*')).toBeUndefined();
    expect(minimumVersion('^1.80.0 || ^1.90.0')).toBeUndefined();
    expect(minimumVersion(undefined)).toBeUndefined();
  });
});

describe('DebuggerLaunchJson', () => {
  test('prints the initial configurations as a launch.json', async () => {
    const html = await view(DebuggerLaunchJson, { configurations: ext.debugger!.initialConfigurations });
    expect(html).toContain('launch.json');
    expect(html).toContain('0.2.0');
    expect(html).toContain('Attach to the game');
    expect(html).toContain('Launch it');
  });

  test('no configurations renders nothing', async () => {
    expect((await view(DebuggerLaunchJson, { configurations: [] })).trim()).toBe('');
  });
});

describe('SourceNote for the extension', () => {
  test('names the version and the file, linked', async () => {
    const href = 'https://github.com/AlamoEngine-Tools/pg-starwarsgame-lsp/blob/v0.5.2/x/package.json';
    const html = await view(SourceNote, { kind: 'extension', version: 'v0.5.2', href, file: 'package.json' });
    expect(html).toContain('Source: aet-eaw-edit v0.5.2, package.json');
    expect(html).toContain(`href="${href}"`);
  });
});
