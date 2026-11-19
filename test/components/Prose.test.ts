import { expect, test } from 'vitest';
import Prose from '../../src/components/Prose.astro';
import { render } from './helpers';

test('descriptionIsEscaped', async () => {
  const html = await render(Prose, { lines: ['Uses <Behavior> & `Max_Speed`'] });
  expect(html).toContain('&lt;Behavior&gt; &amp;');
  expect(html).toMatch(/<code[^>]*>Max_Speed<\/code>/);
  expect(html).not.toContain('<Behavior>');
});

test('blank lines separate paragraphs', async () => {
  const html = await render(Prose, { lines: ['One', 'still one', '', 'Two'] });
  expect(html.match(/<p[\s>]/g)).toHaveLength(2);
});

test('Prose renders nothing for no text', async () => {
  expect((await render(Prose, { lines: ['', '  '] })).trim()).toBe('');
});
