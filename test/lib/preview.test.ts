import { afterAll, beforeAll, expect, test } from 'vitest';
import { previewFor } from '../../src/lib/preview';
import { allFunctions } from '../../src/loaders/lua';
import { loadFixture, type Fixture } from '../components/helpers';

let fx: Fixture;
beforeAll(async () => (fx = await loadFixture()));
afterAll(() => fx.dispose());

const group = (key: string) => fx.model.tagGroups.find((g) => g.key === key)!;
const fn = (name: string) => allFunctions(fx.model.lua).find((f) => f.name === name)!;
const rule = (id: string) => fx.model.diagnostics.find((r) => r.id === id)!;

test('a tag preview has the hover header, the value shape as status, the description and an Owner fact', () => {
  const p = previewFor('xmlTag', group('owner_faction'), fx.model, undefined, 'en');
  expect(p.header).toBe('GameObjectType::Owner_Faction');
  expect(p.status).toBe('FactionReference');
  expect(p.description).toBe('Faction that owns the object.');
  expect(p.facts).toContainEqual({ key: 'Owner', value: 'GameObjectType' });
  expect(p.facts).toContainEqual({ key: 'Target', value: 'Faction' });
  expect(p.url).toBe('/xml/tags/Owner_Faction/');
});

test('a tag owned by several types heads with the first owner and names each owner', () => {
  const p = previewFor('xmlTag', group('special_weapon'), fx.model, undefined, 'en');
  expect(p.header).toBe('Faction::Special_Weapon');
  expect(p.facts).toContainEqual({ key: 'Owner', value: 'Faction, GameObjectType' });
  expect(p.facts).toContainEqual({ key: 'Repeats', value: 'yes' });
});

test('a function preview has the signature header, the doc as description and the Returns fact', () => {
  const p = previewFor('luaFunction', fn('Has_Ability'), fx.model, undefined, 'en');
  expect(p.header).toBe('function Has_Ability(ability_type)');
  expect(p.facts).toContainEqual({ key: 'Returns', value: 'boolean' });
  expect(p.facts).toContainEqual({ key: 'Library', value: 'Engine' });
  expect(p.url).toBe('/lua/functions/Has_Ability/');
  expect('description' in p).toBe(false);
});

test('a documented function carries its first paragraph', () => {
  expect(previewFor('luaFunction', fn('Base_Definitions'), fx.model, undefined, 'en').description).toBe(
    'Called once when the script state is created.',
  );
});

test('a rule preview has the id as header, the level as status and the Group fact', () => {
  const p = previewFor('diagnostic', rule('aetswg-003-0069'), fx.model, undefined, 'en');
  expect(p.header).toBe('aetswg-003-0069');
  expect(p.status).toBe('Warning');
  expect(p.description).toBe('Value is out of range.');
  expect(p.facts).toContainEqual({ key: 'Group', value: 'Values' });
  expect(p.facts).toContainEqual({ key: 'Validation', value: 'range-check' });
  expect(p.url).toBe('/eaw-edit/diagnostics/aetswg-003-0069/');
});

test('a rule without level or description leaves both out', () => {
  const p = previewFor('diagnostic', rule('aetswg-001-0001'), fx.model, undefined, 'en');
  expect(p.status).toBeUndefined();
  expect(p.description).toBeUndefined();
  expect(Object.keys(p)).not.toContain('description');
  expect(p.facts).toContainEqual({ key: 'Name', value: 'MinimalRule' });
});

test('a tag without description has no description key', () => {
  const g = { key: 'bare', canonical: 'Bare', owners: [{ typeName: 'Faction', spelling: 'Bare', entry: { tag: 'Bare', type: 'Float' }, file: 'tags/Faction.yaml', line: 1 }] };
  const p = previewFor('xmlTag', g, fx.model, undefined, 'en');
  expect(Object.keys(p)).not.toContain('description');
  expect(p.header).toBe('Faction::Bare');
});

test('a story type preview has its display name as status and its parameters as facts', () => {
  const value = {
    name: 'STORY_FLAG',
    label: { en: 'Evaluate Flag' },
    description: { en: 'Checks a flag.' },
    params: [
      { position: 1, type: 'Int', label: { en: 'Value' } },
      { position: 0, type: 'NameReference', referenceType: 'StoryFlag', label: { en: 'Flag' } },
      { position: 2, type: 'DynamicEnumValue', enumName: 'StoryFlagCompareMethod', optional: true, label: { en: 'Operator' } },
    ],
  };
  const p = previewFor('storyEvent', value, fx.model, undefined, 'en');
  expect(p.header).toBe('STORY_FLAG');
  expect(p.status).toBe('Evaluate Flag');
  expect(p.facts).toEqual([
    { key: 'Flag', value: 'StoryFlag' },
    { key: 'Value', value: 'Int' },
    { key: 'Operator', value: 'StoryFlagCompareMethod, optional' },
  ]);
  expect(p.url).toBe('/story/events/STORY_FLAG/');
  expect(previewFor('storyReward', { name: 'NEW_REWARD' }, fx.model, undefined, 'en').status).toBe('Story reward');
});
