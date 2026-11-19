import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import Datasheet from '../../src/components/Datasheet.astro';
import IndexTable from '../../src/components/IndexTable.astro';
import Ref from '../../src/components/Ref.astro';
import { loadFixture, render, type Fixture } from './helpers';

let fx: Fixture;
beforeAll(async () => (fx = await loadFixture()));
afterAll(() => fx.dispose());

const source = (name: string) => readFileSync(join(import.meta.dirname, '..', '..', 'src', 'components', name), 'utf8');
/** The declaration block of the first rule whose selector contains `selector`. */
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const rule = (css: string, selector: string) => new RegExp(`(?:^|\\n)\\s*${escape(selector)}\\s*\\{([^}]*)\\}`).exec(css)?.[1] ?? '';

test('a Ref chip carries the class and the style keeps the identifier whole', async () => {
  const html = await render(Ref, { kind: 'xmlEnum', name: 'AbilityFlagType', chip: true, index: fx.index });
  expect(html).toContain('class="ref-chip"');
  const block = rule(source('Ref.astro'), '.ref-chip');
  expect(block).toContain('white-space: nowrap');
});

test('an IndexTable name cell holds the chip and its rule is nowrap', async () => {
  const rows = [{ name: 'Faction', kind: 'xmlType' as const, description: 'A side.' }];
  const html = await render(IndexTable, { rows, index: fx.index });
  expect(html).toMatch(/<th scope="row">\s*<a class="ref-chip"/);
  const block = rule(source('IndexTable.astro'), '.index-table tbody th');
  expect(block).toContain('white-space: nowrap');
  expect(block).toContain('overflow-wrap: normal');
  expect(block).toContain('width: 1%');
  expect(source('IndexTable.astro')).toMatch(/\.index-table \{\s*overflow-x: auto/);
});

test('XmlTypeTable and ParamTable name cells are nowrap', () => {
  for (const file of ['XmlTypeTable.astro', 'ParamTable.astro', 'LuaGlobalsTable.astro']) {
    const block = rule(source(file), '.mono');
    expect(block, file).toContain('white-space: nowrap');
    expect(block, file).toContain('overflow-wrap: normal');
  }
  expect(rule(source('FactsRail.astro'), 'dd')).toContain('white-space: nowrap');
  expect(rule(source('LuaSignature.astro'), '.lua-signature__line')).toContain('white-space: nowrap');
});

test('Datasheet with wide emits the width override; without it, none', async () => {
  const props = { index: fx.index, title: 'Max_Speed', rail: [] };
  const wide = await render(Datasheet, { ...props, wide: true }, { default: '<p>x</p>' });
  expect(wide).toContain('data-wide');
  expect(source('Datasheet.astro')).toMatch(/\.datasheet\[data-wide\]\) \{\s*--sl-content-width: 96rem/);
  expect(source('Datasheet.astro')).toContain('grid-template-columns: 18rem minmax(0, 1fr)');
  const narrow = await render(Datasheet, { ...props, wide: false }, { default: '<p>x</p>' });
  expect(narrow).not.toContain('data-wide');
});
