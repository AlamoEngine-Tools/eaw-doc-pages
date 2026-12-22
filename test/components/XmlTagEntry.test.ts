import { afterAll, beforeAll, expect, test } from 'vitest';
import XmlTagEntry from '../../src/components/XmlTagEntry.astro';
import type { TagGroup } from '../../src/loaders/xml';
import { loadFixture, render, type Fixture } from './helpers';

let fx: Fixture;
beforeAll(async () => (fx = await loadFixture()));
afterAll(() => fx.dispose());

const group = (entry: TagGroup['owners'][number]['entry'], line = 42): TagGroup => ({
  key: entry.tag.toLowerCase(),
  canonical: entry.tag,
  owners: [{ typeName: 'GameObjectType', spelling: entry.tag, entry, file: 'tags/GameObjectType.yaml', line }],
});

const renderEntry = (g: TagGroup, showHeading = false, card = !showHeading) =>
  render(XmlTagEntry, { owner: g.owners[0], group: g, model: fx.model, index: fx.index, showHeading, card });

test('XmlTagEntry shows Describe this tag link for a tag without description', async () => {
  const html = await renderEntry(group({ tag: 'Bare_Tag', type: 'Float' }, 112));
  expect(html).toContain('Describe this tag');
  expect(html).toContain('href="https://github.com/AlamoEngine-Tools/eaw-schema/blob/v2.3.1/eaw/tags/GameObjectType.yaml#L112"');
  expect(html).toContain('Float');
});

test('XmlTagEntry links the referenced type and the validation diagnostic', async () => {
  const html = await renderEntry(
    group({
      tag: 'Owner_Faction',
      type: 'FactionReference',
      referenceKind: 'xmlObject',
      referenceType: 'Faction',
      multipleAllowed: true,
      repeatMode: 'add',
      validationOverride: { validationId: 'range-check' },
      description: { en: 'Faction that owns the object.' },
    }),
  );
  expect(html).toContain('href="/xml/types/Faction/"');
  expect(html).toContain('href="/eaw-edit/diagnostics/aetswg-003-0069/"');
  expect(html).toContain('data-icon-kind="warning"');
  expect(html).toContain('range-check');
  expect(html).toContain('Repeats: yes');
  expect(html).toContain('Repeat: add');
  expect(html).toContain('completion');
  expect(html).not.toContain('Describe this tag');
  expect(html).not.toContain('May repeat');
});

test('XmlTagEntry renders the enum inline when enumName resolves', async () => {
  const html = await renderEntry(
    group({ tag: 'Flag', type: 'Enum', referenceKind: 'enum', enumName: 'AbilityFlagType', description: { en: 'A flag.' } }),
  );
  expect(html).toContain('CAN_BE_SQUASHED');
  expect(html).toContain('href="/xml/enums/AbilityFlagType/"');
});

test('XmlTagEntry heading only when asked', async () => {
  const g = group({ tag: 'Bare_Tag', type: 'Float' });
  expect(await renderEntry(g)).not.toMatch(/<h[2-4]/);
  expect(await renderEntry(g, true)).toMatch(/<h[2-4][^>]*>[\s\S]*GameObjectType/);
});

test('XmlTagEntry owner heading keeps the identifier case, no uppercase transform', async () => {
  const html = await renderEntry(group({ tag: 'Bare_Tag', type: 'Float' }), true);
  const heading = html.match(/<h2[^>]*>[\s\S]*?<\/h2>/)?.[0] ?? '';
  expect(heading).toContain('GameObjectType');
  expect(heading).not.toContain('GAMEOBJECTTYPE');
  expect(heading).toContain('section-heading--identifier');
  expect(heading).not.toContain('section-heading--caps');
});

test('XmlTagEntry heading takes the given anchor', async () => {
  const g = group({ tag: 'Bare_Tag', type: 'Float' });
  const html = await render(XmlTagEntry, { owner: g.owners[0], group: g, model: fx.model, index: fx.index, showHeading: true, anchor: 'GameObjectType-2' });
  expect(html).toContain('id="GameObjectType-2"');
  expect(html).not.toContain('id="GameObjectType"');
});

test('the only owner on its page has no card and leaves out what the rail says', async () => {
  const html = await renderEntry(group({ tag: 'Range', type: 'Float', multipleAllowed: true, description: { en: 'A range.' } }), false, false);
  expect(html).not.toContain('hover-card');
  expect(html).not.toContain('GameObjectType::Range');
  expect(html).not.toContain('Float');
  expect(html).not.toContain('Repeats');
  expect(html).not.toContain('<ul');
  expect(html).toContain('A range.');
});

test('one of several owners keeps its own value, without a card', async () => {
  const html = await renderEntry(group({ tag: 'Range', type: 'Float' }), true);
  expect(html).not.toContain('hover-card');
  expect(html).toContain('Float');
});
