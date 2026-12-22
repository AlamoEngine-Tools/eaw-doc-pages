import { expect, test } from 'vitest';
import { resolveText } from '../../src/lib/text';

test('resolveText falls back to en', () => {
  expect(resolveText({ en: 'Speed' }, 'de')).toBe('Speed');
  expect(resolveText({ en: 'Speed', de: 'Tempo' } as { en: string }, 'de')).toBe('Tempo');
  expect(resolveText({}, 'en')).toBeUndefined();
  expect(resolveText(undefined, 'en')).toBeUndefined();
});

test('resolveText treats an empty string as absent', () => {
  expect(resolveText({ en: '' }, 'en')).toBeUndefined();
});
