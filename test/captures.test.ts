import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import Capture from '../src/components/Capture.astro';
import { CAPTURE_ROOT, resolveCapture } from '../src/lib/captures';
import { render } from './components/helpers';

const at = (name: string) => `${CAPTURE_ROOT}${name}`;

test('a recording wins, with its poster', () => {
  const files = resolveCapture('xml/completion', { [at('xml/completion.poster.png')]: 'P', [at('xml/completion.png')]: 'I' }, { [at('xml/completion.webm')]: '/v.webm' });
  expect(files).toEqual({ kind: 'recording', video: '/v.webm', poster: 'P' });
});

test('a light and dark pair is themed; one of them alone is not enough', () => {
  expect(resolveCapture('overview/hero', { [at('overview/hero.light.png')]: 'L', [at('overview/hero.dark.png')]: 'D' }, {})).toEqual({ kind: 'themed', light: 'L', dark: 'D' });
  expect(resolveCapture('overview/hero', { [at('overview/hero.light.png')]: 'L' }, {})).toBeUndefined();
});

test('a plain screenshot, and nothing for a capture not taken yet', () => {
  expect(resolveCapture('xml/hover', { [at('xml/hover.png')]: 'I' }, {})).toEqual({ kind: 'image', image: 'I' });
  expect(resolveCapture('xml/hover', {}, {})).toBeUndefined();
});

test('the capture list and the pages name the same captures', () => {
  const root = join(import.meta.dirname, '..');
  const listed = (JSON.parse(readFileSync(join(root, 'scripts', 'captures.json'), 'utf8')).captures as { id: string }[]).map((c) => c.id);
  const docs = join(root, 'src', 'content', 'docs');
  const placed = (readdirSync(docs, { recursive: true }) as string[])
    .filter((f) => f.endsWith('.mdx'))
    .flatMap((f) => [...readFileSync(join(docs, f), 'utf8').matchAll(/<Capture id="([^"]+)"/g)].map((m) => m[1]));
  expect(new Set(listed).size).toBe(listed.length);
  expect([...new Set(placed)].sort()).toEqual([...listed].sort());
});

test('the component renders nothing until the capture exists', async () => {
  const html = await render(Capture, { id: 'xml/not-taken-yet', alt: 'x', caption: 'y' });
  expect(html.trim()).toBe('');
});
