import { afterAll, beforeAll, expect, test } from 'vitest';
import {
  assertCaseUnique,
  baseName,
  groupByOwner,
  kindsForType,
  luaFunctionsTargeting,
  luaFunctionsTypedWith,
  mergeNames,
  metafilesForType,
  ownerAnchors,
  sourceHref,
  tagIndexRows,
  xmlIndexRows,
} from '../../src/lib/xml-pages';
import { loadFixture, type Fixture } from '../components/helpers';

let fx: Fixture;
beforeAll(async () => (fx = await loadFixture()));
afterAll(() => fx.dispose());

test('sourceHref maps Lua stubs under lua/ and schema files under eaw/', () => {
  expect(sourceHref('v2.3.1', { file: 'api.d.lua', line: 224, context: '' })).toBe(
    'https://github.com/AlamoEngine-Tools/eaw-schema/blob/v2.3.1/lua/api.d.lua#L224',
  );
  expect(sourceHref('v2.3.1', { file: 'tags/Faction.yaml', context: '' })).toBe(
    'https://github.com/AlamoEngine-Tools/eaw-schema/blob/v2.3.1/eaw/tags/Faction.yaml',
  );
  expect(sourceHref('v2.3.1', { file: 'diagnostics', context: '' })).toBeUndefined();
});

test('assertCaseUnique throws on paths that differ only by case', () => {
  expect(() => assertCaseUnique(['Texture_Name', 'Max_Speed'], 'tags')).not.toThrow();
  expect(() => assertCaseUnique(['Texture_Name', 'texture_name'], 'tags')).toThrow(/differ only by case/);
});

test('groupByOwner groups and sorts', () => {
  expect(
    groupByOwner([
      { typeName: 'B', tag: 'z' },
      { typeName: 'A', tag: 'y' },
      { typeName: 'B', tag: 'x' },
    ]),
  ).toEqual([
    { typeName: 'A', tags: ['y'] },
    { typeName: 'B', tags: ['x', 'z'] },
  ]);
});

test('xmlIndexRows gives each entity its kind, schema description and count', () => {
  const types = xmlIndexRows(fx.model, 'types', 'en');
  expect(types).toHaveLength(fx.model.xml.types.length);
  const faction = types.find((r) => r.name === 'Faction')!;
  expect(faction.kind).toBe('xmlType');
  expect(faction.count).toBe(fx.model.xml.tagFiles.find((f) => f.typeName === 'Faction')?.tags.length ?? 0);
  const enumRow = xmlIndexRows(fx.model, 'enums', 'en')[0];
  expect(enumRow.count).toBe(fx.model.xml.enums[0].values?.length ?? 0);
  expect(xmlIndexRows(fx.model, 'sets', 'en')[0].count).toBe(fx.model.xml.sets[0].values.length);
  expect(xmlIndexRows(fx.model, 'kinds', 'en').every((r) => r.count === undefined && r.kind === 'xmlKind')).toBe(true);
});

test('tagIndexRows counts owners and takes the first owner description', () => {
  const rows = tagIndexRows(fx.model, 'en');
  expect(rows).toHaveLength(fx.model.tagGroups.length);
  const group = fx.model.tagGroups.find((g) => g.owners.length > 0)!;
  const row = rows.find((r) => r.name === group.canonical)!;
  expect(row.count).toBe(group.owners.length);
  expect(row.kind).toBe('xmlTag');
});

test('baseName', () => {
  expect(baseName('data/xml/gameobjectfiles.xml')).toBe('gameobjectfiles.xml');
  expect(baseName('data/xml/enum/')).toBe('enum');
});

test('luaFunctionsTypedWith finds a parameter typed with the alias inside a union', () => {
  const found = luaFunctionsTypedWith(fx.model, 'AbilityType');
  expect(found).toContain('Has_Ability');
  expect(found).not.toContain('ScriptMessage');
  expect(luaFunctionsTypedWith(fx.model, 'Faction')).toEqual([]);
  expect(mergeNames(['b', 'a'], ['a', 'c'])).toEqual(['a', 'b', 'c']);
});

test('type relations from the fixture', () => {
  expect(metafilesForType(fx.model, 'Faction').map((m) => m.path)).toEqual(['data/xml/factionfiles.xml']);
  expect(metafilesForType(fx.model, 'GameObjectType')).toEqual([]);
  expect(kindsForType(fx.model, 'Faction').map((k) => k.kind)).not.toContain('Planet');
  expect(luaFunctionsTargeting(fx.model, 'XmlObject', 'Nowhere')).toEqual(['ScriptMessage']);
  expect(luaFunctionsTargeting(fx.model, 'Enum', 'Nowhere')).toEqual([]);
});

test('ownerAnchors numbers a second owner of the same type', () => {
  expect(ownerAnchors([{ typeName: 'A' }, { typeName: 'B' }, { typeName: 'A' }, { typeName: 'A' }])).toEqual(['A', 'B', 'A-2', 'A-3']);
});
