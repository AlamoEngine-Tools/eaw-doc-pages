import { afterAll, beforeAll, expect, test } from 'vitest';
import LuaGlobalsTable from '../../src/components/LuaGlobalsTable.astro';
import type { LuaGlobal } from '../../src/loaders/lua-types';
import { loadFixture, render, type Fixture } from './helpers';

let fx: Fixture;
beforeAll(async () => (fx = await loadFixture()));
afterAll(() => fx.dispose());

const globals: LuaGlobal[] = [
  { name: 'PlayerObject', file: 'globals.d.lua', line: 3, type: { text: 'GameObject|nil', members: ['GameObject', 'nil'] }, doc: ['The AI player, see `Player`.'] },
  { name: 'LUA_PATH', file: 'globals.d.lua', line: 9, type: { text: 'string', members: ['string'] }, doc: [] },
];

test('each global gets a row anchored by its name, a linked type and its description', async () => {
  const html = await render(LuaGlobalsTable, { globals, index: fx.index });
  expect(html.match(/id="PlayerObject"/g)).toHaveLength(1);
  expect(html.match(/id="LUA_PATH"/g)).toHaveLength(1);
  expect(html).toContain('href="/lua/classes/GameObject/"');
  expect(html).toContain('<code>Player</code>');
  expect(html).toContain('>Name<');
  expect(html).toContain('>Type<');
  expect(html).toContain('>Description<');
});

test('globals without any doc have no description column', async () => {
  const html = await render(LuaGlobalsTable, { globals: [globals[1]], index: fx.index });
  expect(html).not.toMatch(/undefined|null/);
  expect(html).not.toContain('>Description<');
});

test('no globals render no table and no heading', async () => {
  const html = await render(LuaGlobalsTable, { globals: [], index: fx.index });
  expect(html.trim()).toBe('');
});

test('rows carry lower-cased data-name and data-text for the page filter', async () => {
  const html = await render(LuaGlobalsTable, { globals, index: fx.index });
  expect(html).toMatch(/<tr id="PlayerObject" data-name="playerobject" data-text="gameobject\|nil the ai player, see `player`."/);
  expect(html).toContain('data-name="lua_path"');
});
