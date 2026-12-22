import { expect, test } from 'vitest';
import EnumValues from '../../src/components/EnumValues.astro';
import { render } from './helpers';

const enumOf = (n: number) => ({
  name: 'Big',
  values: Array.from({ length: n }, (_, i) => ({ name: `V_${i}`, description: { en: `Value ${i}` } })),
});

test('EnumValues collapses after the limit', async () => {
  const long = await render(EnumValues, { enum: enumOf(14) });
  expect(long).toContain('<details');
  expect(long).toContain('Values: 14');
  expect(long).toContain('V_13');
  const short = await render(EnumValues, { enum: enumOf(3) });
  expect(short).not.toContain('<details');
  expect(short).toContain('Value 2');
  expect(await render(EnumValues, { enum: enumOf(5), collapsedAfter: 4 })).toContain('<details');
});

test('EnumValues renders nothing without values', async () => {
  expect((await render(EnumValues, { enum: { name: 'Empty' } })).trim()).toBe('');
});
