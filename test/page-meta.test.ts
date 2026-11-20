import { expect, test } from 'vitest';
import type { TagGroup } from '../src/loaders/xml';
import { pageDescription } from '../src/lib/page-meta';

const ascii = (d: string) => /^[\x20-\x7e]*$/.test(d);

test('Lua and diagnostics kinds compose from the catalogue templates', () => {
  expect(pageDescription('luaFunction', { name: 'FindPlanet' })).toBe('Lua function FindPlanet');
  expect(pageDescription('luaFunction', { name: 'FindPlanet', description: 'Finds a planet by name.' })).toBe('Finds a planet by name.');
  expect(pageDescription('luaClass', { name: 'GameObject', count: 1234 })).toBe('Lua class GameObject: 1,234 members');
  expect(pageDescription('luaLibrary', { name: 'PGCommands', count: 12 })).toBe('Lua library PGCommands: 12 functions');
  expect(pageDescription('diagnosticGroup', { group: 'Values', count: 3 })).toBe('Empire at War Edit diagnostics, Values: 3 rules');
  expect(pageDescription('diagnostic', { id: 'aetswg-003-0069', group: 'Values' })).toBe('Empire at War Edit diagnostic aetswg-003-0069 (Values)');
});

const owner = (typeName: string, entry: TagGroup['owners'][number]['entry']) => ({
  typeName,
  spelling: entry.tag,
  entry,
  file: `tags/${typeName}.yaml`,
  line: 1,
});

test('a tag without description composes from the template and names both owners', () => {
  const group: TagGroup = {
    key: 'texture_name',
    canonical: 'Texture_Name',
    owners: [owner('GameObjectType', { tag: 'Texture_Name', type: 'String' }), owner('SFXEvent', { tag: 'Texture_name', type: 'String' })],
  };
  const d = pageDescription('tag', group);
  expect(d).toBe('XML tag Texture_Name (GameObjectType, SFXEvent): String');
  expect(ascii(d)).toBe(true);
});

test('a tag uses the first described owner description', () => {
  const group: TagGroup = {
    key: 'max_speed',
    canonical: 'Max_Speed',
    owners: [owner('GameObjectType', { tag: 'Max_Speed', type: 'Float', description: { en: 'Top speed.' } })],
  };
  expect(pageDescription('tag', group)).toBe('Top speed.');
});

test('type, enum, set, kind and diagnostic templates', () => {
  expect(pageDescription('type', { name: 'Faction', count: 1234 })).toBe('XML object type Faction: 1,234 tags');
  expect(pageDescription('enum', { name: 'AbilityFlagType', count: 3 })).toBe('Enum AbilityFlagType: 3 values');
  expect(pageDescription('set', { name: 'AbilityType', count: 2 })).toBe('Hardcoded set AbilityType: 2 values');
  expect(pageDescription('kind', { name: 'Planet' })).toBe('Object kind Planet');
  expect(pageDescription('diagnostic', { id: 'aetswg-003-0069', group: 'Values' })).toBe('Empire at War Edit diagnostic aetswg-003-0069 (Values)');
});

test('a schema description wins over the template', () => {
  expect(pageDescription('type', { name: 'Faction', count: 3, description: { en: 'A faction.' } })).toBe('A faction.');
});

test('long descriptions truncate at 160 at a word boundary with ...', () => {
  const words = Array.from({ length: 60 }, (_, i) => `word${i}`).join(' ');
  const d = pageDescription('type', { name: 'X', count: 0, description: { en: words } });
  expect(d.length).toBeLessThanOrEqual(160);
  expect(d.endsWith('...')).toBe(true);
  expect(words.startsWith(d.slice(0, -3))).toBe(true);
  expect(d.slice(0, -3)).toMatch(/word\d+$/);
});

test('ASCII only: typographic punctuation is folded and line breaks collapse', () => {
  const d = pageDescription('enum', { name: 'E', count: 1, description: { en: 'The “first” — café…\nnext line ✓' } });
  expect(ascii(d)).toBe(true);
  expect(d).toBe('The "first" - cafe... next line');
});
