import { afterAll, beforeAll, expect, test } from 'vitest';
import LuaSignature from '../../src/components/LuaSignature.astro';
import { loadFixture, render, type Fixture } from './helpers';
import { fn } from './luaFixture';

let fx: Fixture;
beforeAll(async () => (fx = await loadFixture()));
afterAll(() => fx.dispose());

test('LuaSignature marks optional params and entry points', async () => {
  const html = await render(LuaSignature, { fn, index: fx.index });
  expect(html).toContain('Find_Nearest');
  expect(html).toContain('filter?');
  expect(html).toContain('href="/lua/classes/GameObject/"');
  expect(html).toContain('-&gt;');
  expect(html).toContain('fun(from: GameObject): GameObject');
  expect(html).toContain('Deprecated');
  expect(html).toContain('Entry point: object, story');
});

test('LuaSignature without badges for a plain function', async () => {
  const html = await render(LuaSignature, {
    fn: { ...fn, deprecated: false, isEntryPoint: false, entryKinds: [], overloads: [], returns: [] },
    index: fx.index,
  });
  expect(html).not.toContain('Deprecated');
  expect(html).not.toContain('Entry point');
  expect(html).not.toContain('-&gt;');
});
