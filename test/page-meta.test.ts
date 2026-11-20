import { expect, test } from 'vitest';
import type { TagGroup } from '../src/loaders/xml';
import { luaDocLine, pageDescription, searchTitle } from '../src/lib/page-meta';

const ascii = (d: string) => /^[\x20-\x7e]*$/.test(d);
const GAME = 'Star Wars: Empire at War and Forces of Corruption';

test('Lua descriptions name the function, its owner and the game, then the stub text', () => {
  expect(pageDescription('luaFunction', { name: 'FindPlanet', library: 'engine' })).toBe(`FindPlanet, a Lua function of the game engine in ${GAME}.`);
  expect(pageDescription('luaFunction', { name: 'Escort', library: 'PGTaskForce', description: 'Escorts a unit.' })).toBe(
    `Escort, a Lua function of the PGTaskForce library in ${GAME}. Escorts a unit.`,
  );
  expect(pageDescription('luaClass', { name: 'LuaUserVar', count: 1 })).toBe(`LuaUserVar, a Lua class of the game engine in ${GAME}, with its members.`);
  expect(pageDescription('luaLibrary', { name: 'PGCommands', count: 12 })).toBe(`PGCommands, a vanilla Lua library of ${GAME}, with its functions.`);
});

test('a stub line that only says there is no documentation is skipped', () => {
  expect(luaDocLine(['', 'Not documented on the site; see the library source.'])).toBeUndefined();
  expect(luaDocLine(['Not documented on the site; see the library source.', 'Not available in older versions of the game.'])).toBe(
    'Not available in older versions of the game.',
  );
});

test('diagnostic descriptions, retired rules included', () => {
  expect(pageDescription('diagnosticGroup', { group: 'Values', count: 3 })).toBe('Empire at War Edit diagnostics, Values: 3 rules');
  expect(pageDescription('diagnostic', { id: 'aetswg-003-0069', group: 'Values' })).toBe('Empire at War Edit diagnostic aetswg-003-0069 (Values)');
  expect(pageDescription('diagnostic', { id: 'aetswg-010-0001', group: 'Symbols', name: 'DuplicateSymbol', retired: true, description: 'RETIRED in 0.5.0' })).toBe(
    'Retired Empire at War Edit diagnostic aetswg-010-0001 (DuplicateSymbol, Symbols). The extension no longer reports it; a suppression that names it does nothing.',
  );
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
  expect(d).toBe(`Texture_Name, an XML tag of GameObjectType, SFXEvent in ${GAME}. Value: String.`);
  expect(ascii(d)).toBe(true);
});

test('a described tag leads with its name and owner', () => {
  const group: TagGroup = {
    key: 'max_speed',
    canonical: 'Max_Speed',
    owners: [owner('GameObjectType', { tag: 'Max_Speed', type: 'Float', description: { en: 'Top speed.' } })],
  };
  expect(pageDescription('tag', group)).toBe('Max_Speed (GameObjectType): Top speed.');
});

test('type, enum, set and kind templates', () => {
  expect(pageDescription('type', { name: 'Faction', count: 1234 })).toBe(`Faction, an XML object type of ${GAME}, with every tag it reads.`);
  expect(pageDescription('enum', { name: 'AbilityFlagType', count: 3 })).toBe(`AbilityFlagType, an XML enum of ${GAME}, with its values.`);
  expect(pageDescription('set', { name: 'AbilityType', count: 2 })).toBe(`AbilityType, a hardcoded value set of ${GAME} XML, with its values.`);
  expect(pageDescription('kind', { name: 'Planet' })).toBe(`Planet, an object kind of ${GAME}.`);
});

test('a schema description follows the name', () => {
  expect(pageDescription('type', { name: 'Faction', count: 3, description: { en: 'A faction.' } })).toBe('Faction: A faction.');
});

test('long descriptions truncate at 160 at a word boundary with ...', () => {
  const words = Array.from({ length: 60 }, (_, i) => `word${i}`).join(' ');
  const d = pageDescription('type', { name: 'X', count: 0, description: { en: words } });
  expect(d.length).toBeLessThanOrEqual(160);
  expect(d.endsWith('...')).toBe(true);
  expect(`X: ${words}`.startsWith(d.slice(0, -3))).toBe(true);
  expect(d.slice(0, -3)).toMatch(/word\d+$/);
});

test('ASCII only: typographic punctuation is folded and line breaks collapse', () => {
  const d = pageDescription('enum', { name: 'E', count: 1, description: { en: 'The “first” — café…\nnext line ✓' } });
  expect(ascii(d)).toBe(true);
  expect(d).toBe('E: The "first" - cafe... next line');
});

test('search titles say what the page is; a shared tag leaves out the owners', () => {
  expect(searchTitle('tag', { name: 'Max_Game_Speed', owners: ['GameConstants'] })).toBe('Max_Game_Speed (GameConstants XML Tag)');
  expect(searchTitle('tag', { name: 'Texture_Name', owners: ['GameObjectType', 'SFXEvent'] })).toBe('Texture_Name (XML Tag)');
  expect(searchTitle('tag', { name: 'Name', owners: ['A', 'A'] })).toBe('Name (A XML Tag)');
  expect(searchTitle('type', { name: 'Faction' })).toBe('Faction (XML Type)');
  expect(searchTitle('luaFunction', { name: 'FindPlanet' })).toBe('FindPlanet (Lua Function)');
  expect(searchTitle('diagnosticRetired', { id: 'aetswg-010-0001' })).toBe('aetswg-010-0001 (Retired Diagnostic)');
});
