import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from 'vitest';

const css = () => readFile(join(import.meta.dirname, '..', '..', 'src', 'styles', 'tokens.css'), 'utf8');

test('tokens define both themes and the kind colours', async () => {
  const text = await css();
  expect(text).toContain(":root[data-theme='dark']");
  for (const k of ['type', 'enum', 'set', 'kind', 'lua', 'warning', 'error', 'tag']) expect(text).toContain(`--kind-${k}:`);
  expect(text).toContain('--sl-font:');
  expect(text).toContain('--sl-font-mono:');
});

test('tokens handle reduced motion and focus-visible', async () => {
  const text = await css();
  expect(text).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
  expect(text).toMatch(/:focus-visible/);
});

test('no third-party font host', async () => {
  expect(await css()).not.toMatch(/fonts\.googleapis|fonts\.gstatic|https?:\/\//);
});
