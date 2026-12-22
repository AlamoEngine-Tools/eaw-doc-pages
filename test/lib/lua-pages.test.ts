import { afterAll, beforeAll, expect, test } from 'vitest';
import { classMembers, docLines, engineOverview, groupEntryPoints, hostGlobals, libraryContent, libraryRequires, standaloneFunctions } from '../../src/lib/lua-pages';
import { buildRefIndex, resolveRef } from '../../src/model/refs';
import { loadFixture, type Fixture } from '../components/helpers';

let fx: Fixture;
beforeAll(async () => (fx = await loadFixture()));
afterAll(() => fx.dispose());

test('standaloneFunctions lists only names without a dot', () => {
  const names = standaloneFunctions(fx.model).map((f) => f.name);
  expect(names.length).toBeGreaterThan(0);
  expect(names.every((n) => !n.includes('.'))).toBe(true);
  expect(new Set(names).size).toBe(names.length);
});

test('classMembers lists Class.Member functions of that class only', () => {
  const model = structuredClone(fx.model);
  const base = standaloneFunctions(fx.model)[0];
  const fn = (name: string) => ({ ...base, name });
  model.lua.engine = [
    { file: 'x.lua', items: [{ kind: 'function', fn: fn('Game.B') }, { kind: 'function', fn: fn('GameObject.C') }, { kind: 'function', fn: fn('Game.A') }] },
  ];
  expect(classMembers(model, 'Game').map((f) => f.name)).toEqual(['Game.B', 'Game.A']);
  expect(classMembers(model, 'NoSuchClass')).toEqual([]);
});

const g = (name: string, file: string) => ({ kind: 'global' as const, g: { name, file, line: 1, type: { text: 'table', members: ['table'] }, doc: [`${name} doc`] } });
const text = (file: string, ...lines: string[]) => ({ kind: 'text' as const, file, line: 1, lines });

const lib = (...items: unknown[]) => {
  const model = structuredClone(fx.model);
  model.lua.libraries = [{ name: 'PGX', file: 'pgx.d.lua', stub: { file: 'pgx.d.lua', items: items as never } }, ...model.lua.libraries];
  return libraryContent(model, 'PGX')!;
};

test('libraryContent drops the maintainer note, the Requires line and the Functions divider', () => {
  const content = lib(
    text('pgx.d.lua', 'PGX.lua, the vanilla library. Hand-maintained; the prose was', 'migrated on a date, and `any` is one the source does not settle. Every name here is a', 'global.', 'Requires: pgbase.'),
    text('pgx.d.lua', 'Functions'),
  );
  expect(content.items).toEqual([{ kind: 'text', lines: ['PGX.lua, the vanilla library. Every name here is a', 'global.'] }]);
  // Spelled as the library is named.
  expect(content.requires).toEqual(['PGBase']);
});

test('libraryContent turns a one-line divider and a ## line into headings and groups globals', () => {
  const content = lib(
    text('pgx.d.lua', 'Used by every script.', '## Defined globals', 'Leave them alone.'),
    text('pgx.d.lua', 'Globals the library assigns (at load time)'),
    g('A', 'pgx.d.lua'),
    g('B', 'pgx.d.lua'),
  );
  expect(content.items.map((i) => i.kind)).toEqual(['text', 'heading', 'text', 'heading', 'globals']);
  expect(content.items[1]).toEqual({ kind: 'heading', text: 'Defined globals' });
  expect(content.items[4]).toMatchObject({ globals: [{ name: 'A' }, { name: 'B' }] });
});

test('libraryContent is undefined for an unknown library', () => {
  expect(libraryContent(fx.model, 'Nope')).toBeUndefined();
});

test('docLines drops the stand-in for missing documentation and opens an edition paragraph', () => {
  expect(docLines(['Not documented on the site; see the library source.'])).toEqual([]);
  expect(docLines(['Returns a time.', '=== "Forces of Corruption"', 'In seconds.', '=== "Empire at War"'])).toEqual(['Returns a time.', '', 'Forces of Corruption: In seconds.']);
});

test('libraryRequires reads the Requires line of the stub text', () => {
  expect(libraryRequires([{ file: 'a', line: 1, lines: ['x', 'Requires: PGBase, PGDebug.'] }])).toEqual(['PGBase', 'PGDebug']);
  expect(libraryRequires([{ file: 'a', line: 1, lines: ['Requires an integer seed.'] }])).toEqual([]);
  expect(libraryRequires([{ file: 'a', line: 1, lines: ['Requires: nothing.'] }])).toEqual([]);
});

test('groupEntryPoints groups by caller, engine first', () => {
  const groups = groupEntryPoints([
    { name: 'b', caller: 'library', kinds: [], description: '' },
    { name: 'a', caller: 'engine', kinds: [], description: '' },
  ]);
  expect(groups.map((g) => g.caller)).toEqual(['engine', 'library']);
});


test('hostGlobals groups globals by stub file in file order, with the leading text as intro', () => {
  const model = structuredClone(fx.model);
  model.lua.engine = [
    { file: 'api.d.lua', items: [g('Script', 'api.d.lua')] },
    { file: 'stdlib.d.lua', items: [{ kind: 'alias', a: { name: 'A', values: [], doc: [] } }] },
    {
      file: 'globals.d.lua',
      items: [text('globals.d.lua', 'Host globals.'), text('globals.d.lua', 'Second block.'), g('Object', 'globals.d.lua'), text('globals.d.lua', 'Later text.'), g('Target', 'globals.d.lua')],
    },
  ];
  expect(hostGlobals(model).map((f) => ({ file: f.file, intro: f.intro, names: f.globals.map((x) => x.name) }))).toEqual([
    { file: 'api.d.lua', intro: [], names: ['Script'] },
    { file: 'globals.d.lua', intro: ['Host globals.', '', 'Second block.'], names: ['Object', 'Target'] },
  ]);
});

test('hostGlobals is empty when no stub declares a global', () => {
  const model = structuredClone(fx.model);
  model.lua.engine = [{ file: 'api.d.lua', items: [text('api.d.lua', 'Only text.')] }];
  expect(hostGlobals(model)).toEqual([]);
});

test('engineOverview counts every list and samples the first entries', () => {
  const model = structuredClone(fx.model);
  model.lua.engine = [{ file: 'g.lua', items: ['A', 'B', 'C'].map((n) => g(n, 'g.lua')) }];
  model.lua.libraries = [];
  model.lua.entryPoints = [{ name: 'main', caller: 'engine', kinds: [], description: '' }];
  const sections = engineOverview(model, 2);
  expect(sections.map((s) => s.list)).toEqual(['functions', 'classes', 'globals', 'entryPoints']);
  expect(sections.find((s) => s.list === 'globals')).toMatchObject({ total: 3, names: ['A', 'B'], href: '/lua/globals/' });
  expect(sections.find((s) => s.list === 'entryPoints')).toMatchObject({ total: 1, names: ['main'] });
  expect(sections.find((s) => s.list === 'functions')!.total).toBe(0);
});

test('hostGlobals drops a leading generator notice from the intro and keeps other lead text', () => {
  const model = structuredClone(fx.model);
  model.lua.engine = [
    { file: 'api.d.lua', items: [text('api.d.lua', 'GENERATED by tools/lua/generate.js - do not edit.', 'Custom annotation: ---@aetref'), g('Script', 'api.d.lua')] },
    { file: 'other.d.lua', items: [text('other.d.lua', 'Made by a tool; Do Not Edit by hand.'), text('other.d.lua', 'Kept.'), g('X', 'other.d.lua')] },
    { file: 'globals.d.lua', items: [text('globals.d.lua', 'Globals a host maps into a script.'), g('Object', 'globals.d.lua')] },
  ];
  expect(hostGlobals(model).map((f) => f.intro)).toEqual([[], ['Kept.'], ['Globals a host maps into a script.']]);
});

test('every name luaGlobal resolves has a row on the globals page; a library global does not resolve', () => {
  const model = structuredClone(fx.model);
  const lib = model.lua.libraries[0];
  lib.stub.items.push(g('LibraryOnlyGlobal', lib.file));
  model.lua.engine = [...model.lua.engine, { file: 'globals.d.lua', items: [g('Object', 'globals.d.lua')] }];
  const index = buildRefIndex(model);
  const rows = new Set(hostGlobals(model).flatMap((f) => f.globals.map((x) => x.name)));
  const resolved = [...index.maps.luaGlobal.keys()].filter((name) => resolveRef(index, 'luaGlobal', name));
  expect(resolved).toContain('Object');
  for (const name of resolved) expect(rows.has(name)).toBe(true);
  expect(resolveRef(index, 'luaGlobal', 'LibraryOnlyGlobal')).toBeUndefined();
});
