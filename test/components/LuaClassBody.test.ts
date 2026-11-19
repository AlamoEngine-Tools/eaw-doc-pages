import { afterAll, beforeAll, expect, test } from 'vitest';
import LuaClassBody from '../../src/components/LuaClassBody.astro';
import { luaFunctionUrl } from '../../src/model/site-model';
import { loadFixture, render, type Fixture } from './helpers';
import { fn } from './luaFixture';

let fx: Fixture;
beforeAll(async () => (fx = await loadFixture()));
afterAll(() => fx.dispose());

const cls = {
  name: 'GameObject',
  file: 'api.d.lua',
  line: 1,
  parent: 'Base',
  doc: ['A game object.'],
  fields: [{ name: 'Health', type: { text: 'number', members: ['number'] }, doc: 'Current `health`.' }],
};
const member = (name: string) => ({ ...fn, name, isEntryPoint: false, entryKinds: [] });

test('class body lists fields, then members in order under the anchors luaFunctionUrl points to', async () => {
  const members = [member('GameObject.Get_Health'), member('GameObject.Attack')];
  const html = await render(LuaClassBody, { cls, members, index: fx.index });
  expect(html).toContain('A game object.');
  expect(html).toContain('Fields');
  expect(html).toContain('<code>health</code>');
  expect(html.indexOf('id="Get_Health"')).toBeGreaterThan(0);
  expect(html.indexOf('id="Get_Health"')).toBeLessThan(html.indexOf('id="Attack"'));
  expect(html).toMatch(/<h2[^>]*id="Get_Health"/);
  for (const m of members) expect(luaFunctionUrl(m.name)).toBe(`/lua/classes/GameObject/#${m.name.split('.')[1]}`);
});

test('a class with neither fields nor members renders its doc only', async () => {
  const html = await render(LuaClassBody, { cls: { ...cls, fields: [] }, members: [], index: fx.index });
  expect(html).toContain('A game object.');
  expect(html).not.toContain('Fields');
  expect(html).not.toContain('lua-function-entry');
  expect(html).not.toContain('<table');
});
