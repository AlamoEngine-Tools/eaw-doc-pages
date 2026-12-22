import { expect, test } from 'vitest';
import SourceNote from '../../src/components/SourceNote.astro';
import { render } from './helpers';

test('SourceNote text and link', async () => {
  const href = 'https://github.com/AlamoEngine-Tools/eaw-schema/tree/v2.3.1';
  const html = await render(SourceNote, { kind: 'schema', version: 'v2.3.1', href });
  expect(html).toContain(`href="${href}"`);
  expect(html).toContain('Source: eaw-schema v2.3.1');
  expect(html).not.toContain('Generated from');
});

test('SourceNote with file and line', async () => {
  const html = await render(SourceNote, { kind: 'schema', version: 'v2.3.1', href: '#', file: 'GameObjectType.yaml', line: 112 });
  expect(html).toContain('Source: eaw-schema v2.3.1, GameObjectType.yaml:112');
});

test('SourceNote for diagnostics', async () => {
  expect(await render(SourceNote, { kind: 'diagnostics', version: '1.4.2', href: '#' })).toContain('Source: aetswg 1.4.2');
});
