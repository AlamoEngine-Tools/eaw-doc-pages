import { afterAll, beforeAll, expect, test } from 'vitest';
import KindPredicate from '../../src/components/KindPredicate.astro';
import { loadFixture, render, type Fixture } from './helpers';

let fx: Fixture;
beforeAll(async () => (fx = await loadFixture()));
afterAll(() => fx.dispose());

test('KindPredicate renders the three lists and links memberOf tags', async () => {
  const html = await render(KindPredicate, {
    kind: { kind: 'Thing', behaviors: ['PLANET'], flags: ['Is_Hero'], memberOf: ['Owner_Faction', 'Nope_Tag'] },
    index: fx.index,
  });
  expect(html).toContain('Behaviors, any');
  expect(html).toContain('Flags true, any');
  expect(html).toContain('Listed in another object, any tag');
  expect(html).toContain('PLANET');
  expect(html).toContain('href="/xml/tags/Owner_Faction/"');
  expect(html).toContain('>Nope_Tag<');
});

test('KindPredicate omits empty lists', async () => {
  const html = await render(KindPredicate, { kind: { kind: 'Planet', behaviors: ['PLANET'] }, index: fx.index });
  expect(html).not.toContain('Flags true');
  expect(html).not.toContain('Listed in');
});
