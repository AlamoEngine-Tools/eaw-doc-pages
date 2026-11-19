import { afterAll, beforeAll, expect, test } from 'vitest';
import LuaLibraryBody from '../../src/components/LuaLibraryBody.astro';
import { loadFixture, render, type Fixture } from './helpers';
import { fn } from './luaFixture';

let fx: Fixture;
beforeAll(async () => (fx = await loadFixture()));
afterAll(() => fx.dispose());

const f = (name: string) => ({ kind: 'function' as const, fn: { ...fn, name, isEntryPoint: false, entryKinds: [] } });
const text = (line: string) => ({ kind: 'text' as const, file: 'x.lua', line: 1, lines: [line] });

test('library body interleaves text blocks and functions in stub order, one anchor per function', async () => {
  const items = [text('Opening prose.'), f('Alpha'), text('Middle prose.'), f('Beta')];
  const html = await render(LuaLibraryBody, { items, index: fx.index });
  const at = (s: string) => html.indexOf(s);
  expect(at('Opening prose.')).toBeGreaterThan(-1);
  expect(at('Opening prose.')).toBeLessThan(at('id="Alpha"'));
  expect(at('id="Alpha"')).toBeLessThan(at('Middle prose.'));
  expect(at('Middle prose.')).toBeLessThan(at('id="Beta"'));
  expect(html.match(/id="(Alpha|Beta)"/g)).toHaveLength(2);
  expect(html).toMatch(/<h2[^>]*id="Alpha"/);
});

test('library body shows no Requires heading when the stub names none', async () => {
  const html = await render(LuaLibraryBody, { items: [f('Alpha')], index: fx.index });
  expect(html).not.toContain('Requires');
});
