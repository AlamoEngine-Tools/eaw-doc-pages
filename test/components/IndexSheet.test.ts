import { afterAll, beforeAll, expect, test } from 'vitest';
import IndexSheet from '../../src/components/IndexSheet.astro';
import { luaIndexRows } from '../../src/lib/lua-pages';
import { loadFixture, render, type Fixture } from './helpers';

let fx: Fixture;
beforeAll(async () => (fx = await loadFixture()));
afterAll(() => fx.dispose());

test('an index sheet shows the count, the filter, one sorted table and the source note', async () => {
  const rows = luaIndexRows(fx.model, 'functions');
  const html = await render(IndexSheet, { title: 'Lua functions', count: String(rows.length), icon: 'symbol-method', rows, schemaTag: 'v2.3.1', index: fx.index });
  expect(html).toContain('Count');
  expect(html).toContain(`>${rows.length}<`);
  expect(html).toContain(`Rows: ${rows.length}`);
  expect(html).toContain('type="search"');
  expect(html.match(/<table/g)).toHaveLength(1);
  expect(html).toContain('>Dirty_Floor<');
  expect(html).not.toContain('section-heading');
  expect(html).not.toContain('chip-list');
  expect(html).toContain('Source: eaw-schema v2.3.1');
});

test('an index sheet passes the count label to its table', async () => {
  const rows = [{ name: 'Faction', kind: 'xmlType' as const, count: 3 }];
  const html = await render(IndexSheet, { title: 'XML types', count: '1', icon: 'symbol-class', rows, countLabel: 'Tags', schemaTag: 'v2.3.1', index: fx.index });
  expect(html).toContain('href="/xml/types/Faction/"');
  expect(html).toMatch(/<th[^>]*>Tags<\/th>/);
  expect(html).toContain('<td>3</td></tr>');
});

test('luaIndexRows: functions carry their doc summary, classes their member count, libraries their function count', () => {
  const fns = luaIndexRows(fx.model, 'functions');
  expect(fns.every((r) => r.kind === 'luaFunction' && r.count === undefined)).toBe(true);
  expect(fns.some((r) => r.description)).toBe(true);
  for (const r of fns.filter((x) => x.description)) expect(r.description).not.toMatch(/\n/);
  const libs = luaIndexRows(fx.model, 'libraries');
  expect(libs.map((r) => r.name)).toEqual(['PGBase']);
  const pgbase = fx.model.lua.libraries[0].stub.items.filter((i) => i.kind === 'function').length;
  expect(libs[0].count).toBe(pgbase);
  for (const c of luaIndexRows(fx.model, 'classes')) expect(typeof c.count).toBe('number');
});

test('index chips carry no inline icons', async () => {
  const rows = luaIndexRows(fx.model, 'functions');
  const html = await render(IndexSheet, { title: 'Lua functions', count: '1', icon: 'symbol-method', rows, schemaTag: 'v2.3.1', index: fx.index });
  const chips = html.match(/<a class="ref-chip"[\s\S]*?<\/a>/g) ?? [];
  expect(chips.length).toBeGreaterThan(0);
  for (const chip of chips) expect(chip).not.toContain('<svg');
});
