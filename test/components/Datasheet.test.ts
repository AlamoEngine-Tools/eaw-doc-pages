import { afterAll, beforeAll, expect, test } from 'vitest';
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

test('XmlIndexLists links each index page with its entry count, no references', async () => {
  const html = await render(XmlIndexLists, { model: fx.model });
  for (const [list, n] of [['types', fx.model.xml.types.length], ['enums', fx.model.xml.enums.length], ['sets', fx.model.xml.sets.length], ['kinds', fx.model.xml.kinds.length]] as const) {
    expect(html).toMatch(new RegExp(`<tr data-list="${list}"[^>]*>[\\s\\S]*?href="/xml/${list}/"[\\s\\S]*?>${n}</td>`));
  }
  expect(html).toContain('>Index Pages<');
  expect(html).not.toContain('ref-name');
});

test('XmlIndexLists leaves out a list without entries', async () => {
  const model = structuredClone(fx.model);
  model.xml.sets = [];
  const html = await render(XmlIndexLists, { model });
  expect(html).not.toContain('/xml/sets/');
  expect(html).toContain('/xml/types/');
});
