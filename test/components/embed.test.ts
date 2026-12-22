import { afterAll, beforeAll, expect, test } from 'vitest';
import { Diagnostic, LuaFunction, XmlTag } from '../../src/components/embed';
import { loadFixture, render, type Fixture } from './helpers';

let fx: Fixture;
beforeAll(async () => (fx = await loadFixture()));
afterAll(() => fx.dispose());

const ctx = () => ({ model: fx.model, index: fx.index });

test('XmlTag renders the entry of the named owner only', async () => {
  const html = await render(XmlTag, { name: 'special_weapon', type: 'GameObjectType', ...ctx() });
  expect(html).toContain('GameObjectType::Special_Weapon');
  expect(html).not.toContain('Faction::Special_Weapon');
  expect(html).toContain('hover-preview-template');
});

test('XmlTag without type renders every owner', async () => {
  const html = await render(XmlTag, { name: 'Special_Weapon', ...ctx() });
  expect(html).toContain('GameObjectType::Special_Weapon');
  expect(html).toContain('Faction::Special_Weapon');
});

test('XmlTag throws for an unknown name or owner', async () => {
  await expect(render(XmlTag, { name: 'No_Such_Tag', ...ctx() })).rejects.toThrow('Unknown xmlTag No_Such_Tag in MDX embed');
  await expect(render(XmlTag, { name: 'Owner_Faction', type: 'Faction', ...ctx() })).rejects.toThrow('Unknown xmlTag Faction::Owner_Faction in MDX embed');
});

test('LuaFunction renders the function entry', async () => {
  const html = await render(LuaFunction, { name: 'Has_Ability', ...ctx() });
  expect(html).toMatch(/<h3[^>]*id="Has_Ability"/);
  expect(html).toContain('lua-signature');
  expect(html).toContain('ability_type');
});

test('LuaFunction throws for an unknown name', async () => {
  await expect(render(LuaFunction, { name: 'Nope', ...ctx() })).rejects.toThrow('Unknown luaFunction Nope in MDX embed');
});

test('Diagnostic renders the rule with the tags that carry its validation id', async () => {
  const html = await render(Diagnostic, { id: 'aetswg-003-0069', ...ctx() });
  expect(html).toContain('id="aetswg-003-0069"');
  expect(html).toContain('range-check');
  expect(html).toContain('outside the range');
});

test('Diagnostic throws for an unknown id', async () => {
  await expect(render(Diagnostic, { id: 'aetswg-999-9999', ...ctx() })).rejects.toThrow('Unknown diagnostic aetswg-999-9999 in MDX embed');
});
