import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import Capture from '../src/components/Capture.astro';
import { CAPTURE_ROOT, captureFileNames, resolveCapture } from '../src/lib/captures';
import { render } from './components/helpers';

const at = (name: string) => `${CAPTURE_ROOT}${name}`;
const root = join(import.meta.dirname, '..');
const listed = JSON.parse(readFileSync(join(root, 'scripts', 'captures.json'), 'utf8')).captures as { id: string; kind: string }[];

test('a recording in both themes wins, each with its poster', () => {
  const images = {
    [at('xml/completion.light.poster.png')]: 'LP',
    [at('xml/completion.dark.poster.png')]: 'DP',
    [at('xml/completion.light.png')]: 'L',
    [at('xml/completion.dark.png')]: 'D',
  };
  const videos = { [at('xml/completion.light.webm')]: '/l.webm', [at('xml/completion.dark.webm')]: '/d.webm' };
  expect(resolveCapture('xml/completion', images, videos)).toEqual({
    kind: 'recording',
    light: { video: '/l.webm', poster: 'LP' },
    dark: { video: '/d.webm', poster: 'DP' },
  });
});

test('a recording missing a theme or a poster is not shown', () => {
  const videos = { [at('xml/completion.light.webm')]: '/l.webm', [at('xml/completion.dark.webm')]: '/d.webm' };
  expect(resolveCapture('xml/completion', { [at('xml/completion.light.poster.png')]: 'LP' }, videos)).toBeUndefined();
  expect(
    resolveCapture('xml/completion', { [at('xml/completion.light.poster.png')]: 'LP', [at('xml/completion.dark.poster.png')]: 'DP' }, { [at('xml/completion.light.webm')]: '/l.webm' }),
  ).toBeUndefined();
});

test('a screenshot needs both themes; one of them alone is not enough', () => {
  expect(resolveCapture('xml/hover', { [at('xml/hover.light.png')]: 'L', [at('xml/hover.dark.png')]: 'D' }, {})).toEqual({ kind: 'image', light: 'L', dark: 'D' });
  expect(resolveCapture('xml/hover', { [at('xml/hover.light.png')]: 'L' }, {})).toBeUndefined();
  expect(resolveCapture('xml/hover', { [at('xml/hover.png')]: 'I' }, {})).toBeUndefined();
});

test('the file names of a capture cover both themes', () => {
  expect(captureFileNames('xml/hover', 'png')).toEqual(['xml/hover.light.png', 'xml/hover.dark.png']);
  expect(captureFileNames('xml/rename', 'webm')).toEqual([
    'xml/rename.light.webm',
    'xml/rename.light.poster.png',
    'xml/rename.dark.webm',
    'xml/rename.dark.poster.png',
  ]);
});

test('the capture list and the pages name the same captures', () => {
  const ids = listed.map((c) => c.id);
  const docs = join(root, 'src', 'content', 'docs');
  const placed = (readdirSync(docs, { recursive: true }) as string[])
    .filter((f) => f.endsWith('.mdx'))
    .flatMap((f) => [...readFileSync(join(docs, f), 'utf8').matchAll(/<Capture id="([^"]+)"/g)].map((m) => m[1]));
  expect(new Set(ids).size).toBe(ids.length);
  expect([...new Set(placed)].sort()).toEqual([...ids].sort());
  expect(listed.filter((c) => c.kind !== 'png' && c.kind !== 'webm')).toEqual([]);
});

test('every listed capture has a brief of the same kind, and no brief is left over', () => {
  const briefs = readFileSync(join(root, 'scripts', 'capture-briefs.md'), 'utf8').split(/^## Captures$/m)[1];
  const kinds = new Map([...briefs.matchAll(/^### (\S+)\n[\s\S]*?\*\*Kind:\*\* (png|webm)\b/gm)].map((m) => [m[1], m[2]]));
  const headings = [...briefs.matchAll(/^### (\S+)$/gm)].map((m) => m[1]);
  expect(headings.sort()).toEqual(listed.map((c) => c.id).sort());
  expect(Object.fromEntries(kinds)).toEqual(Object.fromEntries(listed.map((c) => [c.id, c.kind])));
});

test('the component renders nothing until the capture exists', async () => {
  const html = await render(Capture, { id: 'xml/not-taken-yet', alt: 'x', caption: 'y' });
  expect(html.trim()).toBe('');
});
