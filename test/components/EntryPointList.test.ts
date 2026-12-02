import { afterAll, beforeAll, expect, test } from 'vitest';
import EntryPointList from '../../src/components/EntryPointList.astro';
import { loadFixture, render, type Fixture } from './helpers';

let fx: Fixture;
beforeAll(async () => (fx = await loadFixture()));
afterAll(() => fx.dispose());

const entries = [
  { name: 'Lib_Hook', caller: 'library' as const, libraries: ['PGBase'], kinds: ['plan'], description: 'Called by `PGBase`.' },
  { name: 'main', caller: 'engine' as const, kinds: ['object', 'story'], description: 'The script thread.' },
];

test('entry points group by caller with the engine first and show kinds, library links and description', async () => {
  const html = await render(EntryPointList, { entries, index: fx.index });
  expect(html.indexOf('data-caller="engine"')).toBeGreaterThan(-1);
  expect(html.indexOf('data-caller="engine"')).toBeLessThan(html.indexOf('data-caller="library"'));
  expect(html.indexOf('>main<')).toBeLessThan(html.indexOf('>Lib_Hook<'));
  expect(html).toContain('object, story');
  expect(html).toContain('href="/lua/libraries/PGBase/"');
  expect(html).toContain('The script thread.');
  expect(html).toContain('<code>PGBase</code>');
});

test('an engine entry without libraries renders no Libraries row', async () => {
  const html = await render(EntryPointList, { entries: [entries[1]], index: fx.index });
  expect(html).not.toContain('Libraries');
  expect(html).not.toContain('data-caller="library"');
});

test('no entries render nothing', async () => {
  const html = await render(EntryPointList, { entries: [], index: fx.index });
  expect(html.trim()).toBe('');
});
