import { afterAll, beforeAll, expect, test } from 'vitest';
import ColourKey from '../../src/components/ColourKey.astro';
import Datasheet from '../../src/components/Datasheet.astro';
import XmlIndexLists from '../../src/components/XmlIndexLists.astro';
import { loadFixture, render, type Fixture } from './helpers';

let fx: Fixture;
beforeAll(async () => (fx = await loadFixture()));
afterAll(() => fx.dispose());

test('Datasheet puts the rail before the content and names it', async () => {
  const html = await render(
    Datasheet,
    {
      index: fx.index,
      title: 'Max_Speed',
      subtitle: 'XML tag',
      rail: [{ title: 'Value', rows: [{ key: 'Shape', value: 'Float' }] }],
    },
    { default: '<p id="body">Body</p>' },
  );
  expect(html).toContain('aria-label="Facts: Max_Speed"');
  expect(html).toContain('XML tag');
  const rail = html.indexOf('datasheet__rail');
  const content = html.indexOf('datasheet__content');
  expect(rail).toBeGreaterThan(-1);
  expect(rail).toBeLessThan(content);
  expect(html.indexOf('Shape')).toBeLessThan(html.indexOf('id="body"'));
  expect(html).toContain('colour-key');
  expect(html).toContain('data-identifier');
});

test('Datasheet lists an outline only when there are several sections', async () => {
  const one = await render(Datasheet, { index: fx.index, title: 'T', rail: [], outline: [{ slug: 'A', text: 'A' }] });
  expect(one).not.toContain('datasheet__outline');
  const two = await render(Datasheet, {
    index: fx.index,
    title: 'T',
    rail: [],
    identifier: false,
    outline: [
      { slug: 'GameObjectType', text: 'GameObjectType' },
      { slug: 'SFXEvent', text: 'SFXEvent' },
    ],
  });
  expect(two).toContain('href="#GameObjectType"');
  expect(two).toContain('Contents');
  expect(two).not.toContain('data-identifier');
});

test('ColourKey names every kind with a localised word and a glyph', async () => {
  const html = await render(ColourKey, {});
  for (const word of ['Type', 'Enum', 'Set', 'Kind', 'Tag', 'Lua', 'Warning', 'Error']) expect(html).toContain(`${word}</li>`);
  for (const c of ['type', 'enum', 'set', 'kind', 'tag', 'lua', 'warning', 'error']) expect(html).toContain(`data-colour="${c}"`);
  expect(html).toContain('<svg');
  expect(html).toContain('aria-label="Key"');
});

test('XmlIndexLists renders types, enums, sets and kinds as chips under headings', async () => {
  const html = await render(XmlIndexLists, { model: fx.model, index: fx.index });
  expect(html).toContain('href="/xml/types/GameObjectType/"');
  expect(html).toContain('href="/xml/enums/AbilityFlagType/"');
  expect(html).toContain('href="/xml/sets/AbilityType/"');
  expect(html).toContain('ref-chip');
  for (const h of ['Types', 'Enums', 'Sets', 'Kinds']) expect(html).toMatch(new RegExp(`<h2[^>]*>[\\s\\S]*?${h}</h2>`));
});

test('XmlIndexLists renders one list without heading on request', async () => {
  const html = await render(XmlIndexLists, { model: fx.model, index: fx.index, lists: ['enums'], headings: false });
  expect(html).toContain('/xml/enums/AbilityFlagType/');
  expect(html).not.toContain('/xml/types/');
  expect(html).not.toContain('<h2');
  expect(html).not.toContain('colour-key');
});

test('XmlIndexLists places the colour key under the first list on request', async () => {
  const html = await render(XmlIndexLists, { model: fx.model, index: fx.index, colourKey: true });
  const key = html.indexOf('colour-key');
  expect(key).toBeGreaterThan(html.indexOf('/xml/types/GameObjectType/'));
  expect(key).toBeLessThan(html.indexOf('/xml/enums/AbilityFlagType/'));
});
