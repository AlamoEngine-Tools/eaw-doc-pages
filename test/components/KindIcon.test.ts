import { expect, test } from 'vitest';
import KindIcon from '../../src/components/KindIcon.astro';
import { render } from './helpers';

test('KindIcon renders an aria-label from the catalogue', async () => {
  const html = await render(KindIcon, { kind: 'xmlEnum' });
  expect(html).toContain('<svg');
  expect(html).toContain('aria-label="Enum"');
  expect(html).toContain('title="Enum"');
});

test('KindIcon covers severities', async () => {
  expect(await render(KindIcon, { kind: 'error' })).toContain('aria-label="Error"');
  expect(await render(KindIcon, { kind: 'note' })).toContain('aria-label="Note"');
});

test('KindIcon can be decorative', async () => {
  const html = await render(KindIcon, { kind: 'xmlType', decorative: true });
  expect(html).toContain('aria-hidden="true"');
  expect(html).not.toContain('aria-label');
});
