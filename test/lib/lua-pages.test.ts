import { afterAll, beforeAll, expect, test } from 'vitest';
import { classMembers, groupEntryPoints, libraryContent, libraryRequires, standaloneFunctions } from '../../src/lib/lua-pages';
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
