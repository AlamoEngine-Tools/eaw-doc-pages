import type { LocalisedText } from '../loaders/xml-types';

/**
 * Schema prose for a page: the exact locale, else `en`, else undefined. The only way a
 * `description` or `notes[].text` block reaches a page. An empty string counts as absent.
 */
export function resolveText(text: LocalisedText | undefined, locale: string): string | undefined {
  if (!text) return undefined;
  const blocks = text as Record<string, unknown>;
  for (const key of [locale, 'en']) {
    const value = blocks[key];
    if (typeof value === 'string' && value !== '') return value;
  }
  return undefined;
}
