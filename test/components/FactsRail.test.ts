import { afterAll, beforeAll, expect, test } from 'vitest';
import FactsRail from '../../src/components/FactsRail.astro';
import { loadFixture, render, type Fixture } from './helpers';

let fx: Fixture;
beforeAll(async () => (fx = await loadFixture()));
afterAll(() => fx.dispose());

test('FactsRail renders group titles with icons and key/value rows', async () => {
  const html = await render(FactsRail, {
    index: fx.index,
    groups: [
      { title: 'Value', icon: 'symbol-field', rows: [{ key: 'Shape', value: 'Float' }] },
      { title: 'Owner', rows: [{ key: 'Type', value: { kind: 'xmlType', name: 'Faction' } }] },
    ],
  });
  expect(html).toMatch(/Value<\/h2>/);
  expect(html).toContain('<svg');
  expect(html).toMatch(/<dt[^>]*>Shape<\/dt>\s*<dd[^>]*>Float<\/dd>/);
  expect(html).toContain('href="/xml/types/Faction/"');
  expect(html).toContain('ref-name');
});

test('FactsRail skips empty groups', async () => {
  const html = await render(FactsRail, { index: fx.index, groups: [{ title: 'Empty', rows: [] }] });
  expect(html).not.toContain('Empty');
});
