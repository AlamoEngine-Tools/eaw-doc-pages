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

/** The `--name: #rrggbb` tokens of one theme block of tokens.css. */
function themeTokens(text: string, selector: string): Record<string, string> {
  const start = text.indexOf(selector);
  const block = text.slice(start, text.indexOf('\n}', start));
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6});/gi)].map((m) => [m[1], m[2]]));
}
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const luminance = (c: number[]) =>
  c
    .map((v) => v / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a: number[], b: number[]) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

test('story card headers keep AA contrast for the name in both themes', async () => {
  const text = (await css()).replaceAll('\r\n', '\n');
  for (const selector of [":root[data-theme='light']", ":root[data-theme='dark']"]) {
    const tokens = themeTokens(text, selector);
    const panel = rgb(tokens.panel);
    for (const hue of ['blue', 'green', 'orange', 'purple', 'red', 'yellow']) {
      expect(tokens[`data-${hue}`], `${selector} --data-${hue}`).toBeDefined();
      // color-mix(in srgb, hue 20%, panel): a straight mix of the sRGB channels.
      const wash = rgb(tokens[`data-${hue}`]).map((v, i) => 0.2 * v + 0.8 * panel[i]);
      expect(contrast(rgb(tokens.ink), wash), `${selector} ink on ${hue}`).toBeGreaterThanOrEqual(4.5);
    }
  }
});
