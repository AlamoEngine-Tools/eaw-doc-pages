import { afterAll, beforeAll, expect, test } from 'vitest';
import IndexSheet from '../../src/components/IndexSheet.astro';
import { luaIndexGroups } from '../../src/lib/lua-pages';
import { loadFixture, render, type Fixture } from './helpers';

let fx: Fixture;
beforeAll(async () => (fx = await loadFixture()));
afterAll(() => fx.dispose());

test('an index sheet shows the count, the lettered chip groups and the source note', async () => {
  const groups = luaIndexGroups(fx.model, 'functions');
  const total = groups.reduce((n, g) => n + g.names.length, 0);
  const html = await render(IndexSheet, { title: 'Lua functions', count: String(total), icon: 'moon', groups, schemaTag: 'v2.3.1', index: fx.index });
  expect(html).toContain('Count');
  expect(html).toContain(`>${total}<`);
  expect(html).toMatch(/<h2[^>]*id="D"/);
  expect(html).toContain('>Dirty_Floor<');
  expect(html).toContain('Source: eaw-schema v2.3.1');
});

test('an unlabelled group is a bare chip list without section headings', async () => {
  const groups = [{ kind: 'xmlType' as const, names: ['Faction'] }];
  const html = await render(IndexSheet, { title: 'XML types', count: '1', icon: 'list-format', groups, schemaTag: 'v2.3.1', index: fx.index });
  expect(html).toContain('href="/xml/types/Faction/"');
  expect(html).not.toContain('section-heading');
});

test('luaIndexGroups keeps short class and library lists in one group', () => {
  expect(luaIndexGroups(fx.model, 'libraries')).toEqual([{ kind: 'luaLibrary', names: ['PGBase'] }]);
});

test('index chips carry no inline icons', async () => {
  const groups = luaIndexGroups(fx.model, 'functions');
  const html = await render(IndexSheet, { title: 'Lua functions', count: '1', icon: 'moon', groups, schemaTag: 'v2.3.1', index: fx.index });
  const chips = html.match(/<a class="ref-chip"[\s\S]*?<\/a>/g) ?? [];
  expect(chips.length).toBeGreaterThan(0);
  for (const chip of chips) expect(chip).not.toContain('<svg');
});
