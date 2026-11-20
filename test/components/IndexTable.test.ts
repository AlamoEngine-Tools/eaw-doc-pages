import { afterAll, beforeAll, expect, test } from 'vitest';
import IndexTable from '../../src/components/IndexTable.astro';
import { loadFixture, render, type Fixture } from './helpers';

let fx: Fixture;
beforeAll(async () => (fx = await loadFixture()));
afterAll(() => fx.dispose());

const names = (html: string) => [...html.matchAll(/<tr[^>]*data-name="([^"]*)"/g)].map((m) => m[1]);

test('rows are sorted by code point: Width before width, Texture_Name before Zoom', async () => {
  const rows = ['width', 'Zoom', 'Width', 'Texture_Name'].map((name) => ({ name, kind: 'xmlTag' as const }));
  const html = await render(IndexTable, { rows, index: fx.index });
  expect(names(html)).toEqual(['texture_name', 'width', 'zoom', 'width']);
  const order = ['>Texture_Name<', '>Width<', '>Zoom<', '>width<'].map((s) => html.indexOf(s));
  expect(order.every((p) => p >= 0)).toBe(true);
  expect([...order].sort((a, b) => a - b)).toEqual(order);
});

test('the Name cell is a chip link with kind and preview; the description is its first sentence', async () => {
  const rows = [{ name: 'Faction', kind: 'xmlType' as const, description: 'A playable side. It owns units.' }];
  const html = await render(IndexTable, { rows, index: fx.index });
  expect(html).toMatch(/<a class="ref-chip" href="\/xml\/types\/Faction\/" data-kind="xmlType"[^>]*data-preview="\/xml\/types\/Faction\/preview.json"/);
  expect(html).not.toContain('<svg');
  expect(html).toContain('A playable side.');
  expect(html).not.toContain('It owns units.');
  expect(html).toContain('data-text="a playable side."');
  expect(html).toContain('data-name="faction"');
});

test('a row without description has an empty description cell, no placeholder', async () => {
  const html = await render(IndexTable, { rows: [{ name: 'Faction', kind: 'xmlType' as const }], index: fx.index });
  expect(html).toContain('</th><td></td></tr>');
  expect(html).toMatch(/data-text(="")?[\s>]/);
});

test('the count column appears only when a count label is given', async () => {
  const rows = [{ name: 'Faction', kind: 'xmlType' as const, count: 1234 }];
  const without = await render(IndexTable, { rows, index: fx.index });
  expect(without).not.toContain('index-table--count');
  expect(without).not.toContain('>Tags<');
  const withCount = await render(IndexTable, { rows, countLabel: 'Tags', index: fx.index });
  expect(withCount).toMatch(/<th[^>]*scope="col"[^>]*>Tags<\/th>/);
  expect(withCount).toContain('>1,234<');
});

test('a row with an href and no kind is a plain link', async () => {
  const html = await render(IndexTable, { rows: [{ name: 'Values', href: '/eaw-edit/diagnostics/values/', count: 2 }], countLabel: 'Rules' });
  expect(html).toContain('<a href="/eaw-edit/diagnostics/values/"');
  expect(html).toContain('>Values</a>');
});

test('the filter box and the row count sit above the table', async () => {
  const rows = ['A', 'B', 'C'].map((name) => ({ name, kind: 'xmlType' as const }));
  const html = await render(IndexTable, { rows, index: fx.index });
  expect(html).toMatch(/<input[^>]*type="search"[^>]*aria-label="Filter"/);
  expect(html).toContain('Rows: 3');
  expect(html.indexOf('type="search"')).toBeLessThan(html.indexOf('<table'));
});

test('letter anchors and jump links appear only over the threshold', async () => {
  const many = Array.from({ length: 201 }, (_, i) => ({ name: `${i % 2 ? 'B' : 'A'}_${String(i).padStart(3, '0')}`, kind: 'xmlTag' as const }));
  const html = await render(IndexTable, { rows: [...many, { name: '_x', kind: 'xmlTag' as const }], index: fx.index });
  expect(html).toMatch(/<tr id="letter-a"[^>]*data-name="a_000"/);
  expect(html).toMatch(/<tr id="letter-b"[^>]*data-name="b_001"/);
  expect(html).toMatch(/<tr id="letter-other"[^>]*data-name="_x"/);
  expect(html).toContain('href="#letter-a"');
  expect(html).toContain('href="#letter-other"');
  expect(html.indexOf('href="#letter-a"')).toBeLessThan(html.indexOf('type="search"'));
  const few = await render(IndexTable, { rows: many.slice(0, 200), index: fx.index });
  expect(few).not.toContain('letter-');
});
