import { expect, test } from 'vitest';
import BackToTop from '../../src/components/BackToTop.astro';
import { render } from './helpers';

test('BackToTop is an icon button named from the catalogue, hidden until scrolled', async () => {
  const html = await render(BackToTop, {});
  expect(html).toMatch(/<button type="button" class="back-to-top"[^>]*aria-label="Back to top"/);
  expect(html).toContain('title="Back to top"');
  expect(html).toMatch(/data-back-to-top[^>]*hidden/);
  expect(html).toContain('<svg');
});
