import { expect, test } from 'vitest';
import en from '../../src/content/i18n/en.json';
import { t } from '../../src/lib/i18n';
import { buildWarnings } from '../../src/model/build-context';

test('t falls back to en.json and substitutes placeholders', () => {
  expect(t('site.heading.parameters')).toBe(en['site.heading.parameters']);
  expect(t('site.note.since', { value: '1.05' })).toBe('Since: 1.05');
});

test('t prefers locals.t when the key exists there', () => {
  const lt = Object.assign((key: string) => (key === 'site.note.since' ? 'Seit: {value}' : key), {
    exists: (key: string) => key === 'site.note.since',
  });
  const locals = { t: lt } as unknown as App.Locals;
  expect(t('site.note.since', { value: 2 }, locals)).toBe('Seit: 2');
  expect(t('site.heading.parameters', undefined, locals)).toBe(en['site.heading.parameters']);
});

test('a missing key returns the key and records a warning', () => {
  const before = buildWarnings.length;
  expect(t('site.does.not.exist')).toBe('site.does.not.exist');
  expect(buildWarnings.slice(before).join('\n')).toContain('site.does.not.exist');
});

test('every catalogue key is under site.', () => {
  for (const key of Object.keys(en)) expect(key.startsWith('site.')).toBe(true);
});
