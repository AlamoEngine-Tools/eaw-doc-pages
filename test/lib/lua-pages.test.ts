import { afterAll, beforeAll, expect, test } from 'vitest';
import { classMembers, engineOverview, groupEntryPoints, hostGlobals, libraryContent, libraryRequires, standaloneFunctions } from '../../src/lib/lua-pages';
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

test('libraryContent keeps stub order of text blocks and functions', () => {
  const lib = fx.model.lua.libraries[0];
  expect(lib).toBeDefined();
  const content = libraryContent(fx.model, lib.name)!;
  expect(content.items.length).toBe(lib.stub.items.filter((i) => i.kind === 'text' || i.kind === 'function').length);
  expect(libraryContent(fx.model, 'Nope')).toBeUndefined();
});

test('libraryRequires reads the Requires line of the stub text', () => {
  expect(libraryRequires([{ file: 'a', line: 1, lines: ['x', 'Requires: PGBase, PGDebug.'] }])).toEqual(['PGBase', 'PGDebug']);
  expect(libraryRequires([{ file: 'a', line: 1, lines: ['Requires an integer seed.'] }])).toEqual([]);
});

test('groupEntryPoints groups by caller, engine first', () => {
  const groups = groupEntryPoints([
    { name: 'b', caller: 'library', kinds: [], description: '' },
    { name: 'a', caller: 'engine', kinds: [], description: '' },
  ]);
  expect(groups.map((g) => g.caller)).toEqual(['engine', 'library']);
});

const g = (name: string, file: string) => ({ kind: 'global' as const, g: { name, file, line: 1, type: { text: 'table', members: ['table'] }, doc: [`${name} doc`] } });
const text = (file: string, ...lines: string[]) => ({ kind: 'text' as const, file, line: 1, lines });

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
