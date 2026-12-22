import { expect, test } from 'vitest';
import Notes from '../../src/components/Notes.astro';
import { render } from './helpers';

test('Notes renders nothing for undefined', async () => {
  expect((await render(Notes, {})).trim()).toBe('');
  expect((await render(Notes, { notes: [] })).trim()).toBe('');
});

test('Notes maps every known kind and falls back for unknown', async () => {
  const html = await render(Notes, {
    notes: [
      { kind: 'BuggedInEngine', text: { en: 'Crashes.' } },
      { kind: 'Deprecated', text: { en: 'Old.' } },
      { kind: 'Untested', text: { en: 'Unverified.' } },
      { kind: 'Remark', text: { en: 'Aside.' } },
      { kind: 'Since', value: '1.05' },
      { kind: 'Mystery', text: { en: 'Odd.' } },
    ],
  });
  expect(html).toContain('starlight-aside--danger');
  expect(html).toContain('starlight-aside--caution');
  expect(html.match(/starlight-aside--note/g)?.length).toBe(3);
  expect(html).toContain('Bugged in engine');
  expect(html).toContain('Since: 1.05');
  expect(html).toContain('Mystery');
  expect(html).toContain('Crashes.');
});
