import { afterAll, beforeAll, expect, test } from 'vitest';
import EditorFact from '../../src/components/EditorFact.astro';
import { loadFixture, render, type Fixture } from './helpers';

let fx: Fixture;
beforeAll(async () => (fx = await loadFixture()));
afterAll(() => fx.dispose());

test('EditorFact renders nothing without facts', async () => {
  expect((await render(EditorFact, { facts: [], index: fx.index })).trim()).toBe('');
});

test('EditorFact joins ids and facts in the nominal form', async () => {
  const html = await render(EditorFact, { facts: ['completion'], diagnosticIds: ['aetswg-003-0069'], index: fx.index });
  expect(html).toContain('EaWEdit: ');
  expect(html).toContain('href="/eaw-edit/diagnostics/aetswg-003-0069/"');
  expect(html).toMatch(/aetswg-003-0069[\s\S]*; [\s\S]*completion/);
  expect(html).not.toContain('Checked by the editor');
});

test('EditorFact shows the severity icon of each rule', async () => {
  const html = await render(EditorFact, { facts: [], diagnosticIds: ['aetswg-003-0069'], levels: { 'aetswg-003-0069': 'error' }, index: fx.index });
  expect(html).toContain('data-icon-kind="error"');
});
