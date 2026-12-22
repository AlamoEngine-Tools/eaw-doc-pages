import { afterAll, beforeAll, expect, test } from 'vitest';
import XmlTypeTable from '../../src/components/XmlTypeTable.astro';
import en from '../../src/content/i18n/en.json';
import { loadFixture, render, type Fixture } from './helpers';

let fx: Fixture;
beforeAll(async () => (fx = await loadFixture()));
afterAll(() => fx.dispose());

test('XmlTypeTable lists tags with value, target, repeats and note count', async () => {
  const tags = fx.model.xml.tagFiles.find((f) => f.typeName === 'GameObjectType')!.tags;
  const html = await render(XmlTypeTable, { typeName: 'GameObjectType', tags, index: fx.index });
  expect(html).toContain('<table');
  for (const h of ['Tag', 'Value', 'Target', 'Repeats', 'Notes']) expect(html).toMatch(new RegExp(`<th[^>]*>${h}</th>`));
  expect(html).toContain('href="/xml/tags/Owner_Faction/"');
  expect(html).toContain('href="/xml/types/Faction/"');
  expect(html).toContain(`>${en['site.refText.textureFile']}<`);
  expect(html).toContain('aria-label="Notes: 5"');
});

test('XmlTypeTable: only targets, which differ in kind, carry an icon', async () => {
  const tags = fx.model.xml.tagFiles.find((f) => f.typeName === 'GameObjectType')!.tags;
  const html = await render(XmlTypeTable, { typeName: 'GameObjectType', tags, index: fx.index });
  expect(html).toContain('data-kind="xmlTag"');
  expect(html).toContain('data-kind="xmlType"');
  expect(html).toContain('data-icon-kind="xmlType"');
  expect(html).not.toContain('data-icon-kind="xmlTag"');
});
