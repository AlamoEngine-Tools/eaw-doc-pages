import { afterAll, beforeAll, expect, test } from 'vitest';
import ParamTable from '../../src/components/ParamTable.astro';
import { loadFixture, render, type Fixture } from './helpers';
import { fn } from './luaFixture';

let fx: Fixture;
beforeAll(async () => (fx = await loadFixture()));
afterAll(() => fx.dispose());

test('paramTableLinksUnionMembers', async () => {
  const html = await render(ParamTable, { fn, index: fx.index });
  expect(html).toContain('href="/lua/classes/GameObject/"');
  expect(html).toContain('href="/lua/classes/AITargetLocation/"');
  expect(html).toMatch(/>nil</);
  expect(html).not.toContain('href="/lua/classes/nil/"');
});

test('ParamTable shows optional, aetref targets, vararg, returns and return cast', async () => {
  const html = await render(ParamTable, { fn, index: fx.index });
  expect(html).toContain('filter?');
  expect(html).toContain('href="/xml/types/Faction/"');
  expect(html).toContain('href="/xml/enums/AbilityFlagType/"');
  expect(html).toContain('>...<');
  expect(html).toContain('Parameters');
  expect(html).toContain('Returns');
  expect(html).toContain('The object.');
  expect(html).toContain('Return cast: GameObject');
});

test('ParamTable omits the returns table when there are none', async () => {
  const html = await render(ParamTable, { fn: { ...fn, returns: [], returnCast: undefined }, index: fx.index });
  expect(html).not.toContain('Returns');
});
