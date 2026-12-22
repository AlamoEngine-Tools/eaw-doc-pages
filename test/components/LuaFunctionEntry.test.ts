import { afterAll, beforeAll, expect, test } from 'vitest';
import LuaFunctionEntry from '../../src/components/LuaFunctionEntry.astro';
import { loadFixture, render, type Fixture } from './helpers';
import { fn } from './luaFixture';

let fx: Fixture;
beforeAll(async () => (fx = await loadFixture()));
afterAll(() => fx.dispose());

test('LuaFunctionEntry renders an anchored heading, signature, doc and parameters', async () => {
  const html = await render(LuaFunctionEntry, { fn, index: fx.index, headingLevel: 2 });
  expect(html).toMatch(/<h2[^>]*id="Find_Nearest"/);
  expect(html).toContain('href="#Find_Nearest"');
  expect(html).toContain('&lt;object&gt;');
  expect(html).toMatch(/<code[^>]*>paragraph<\/code>/);
  expect(html).toContain('Parameters');
  expect(html).toContain('lua-signature--block');
  expect(html).not.toContain('hover-card');
});

test('LuaFunctionEntry anchors a class member on the member name', async () => {
  const html = await render(LuaFunctionEntry, { fn: { ...fn, name: 'GameObject.Get_Owner' }, index: fx.index, headingLevel: 3 });
  expect(html).toMatch(/<h3[^>]*id="Get_Owner"/);
});

test('LuaFunctionEntry as an embed is framed as a hover card', async () => {
  const html = await render(LuaFunctionEntry, { fn, index: fx.index, headingLevel: 3, card: true });
  expect(html).toContain('hover-card');
  expect(html).not.toContain('lua-signature--block');
});
