import { afterAll, beforeAll, expect, test } from 'vitest';
import StoryParamTable from '../../src/components/StoryParamTable.astro';
import { loadFixture, render, type Fixture } from './helpers';

let fx: Fixture;
beforeAll(async () => {
  fx = await loadFixture();
  fx.index.maps.xmlEnum.set('StoryEventFilter', '/xml/enums/StoryEventFilter/');
  fx.index.maps.xmlType.set('Planet', '/xml/types/Planet/');
  fx.index.maps.xmlTag.set('event_param1', '/xml/tags/Event_Param1/');
});
afterAll(() => fx.dispose());

const table = (props: Record<string, unknown>) => render(StoryParamTable, { index: fx.index, ...props });
const labels = (html: string) => [...html.matchAll(/<th scope="row"[^>]*>([^<]*)</g)].map((m) => m[1]);

test('a value without parameters has no table', async () => {
  expect(await table({ category: 'event', value: { name: 'STORY_FULL_STOP' } })).not.toContain('<table');
});

test('rows by position with the tag, label, value, requirement and description', async () => {
  const html = await table({
    category: 'event',
    value: {
      name: 'STORY_CONQUER',
      params: [
        { position: 0, type: 'NameReferenceList', referenceType: 'Planet', label: { en: 'Planets' }, description: { en: 'Planets to watch.' } },
        { position: 2, type: 'DynamicEnumValue', enumName: 'StoryEventFilter', optional: true, description: { en: 'Conqueror filter. Empty means friendly.' } },
        { position: 1, type: 'Int', optional: true },
        { position: 3, type: 'NameReference', referenceType: 'NoSuchType', label: { en: 'Thing' } },
      ],
    },
  });
  expect(labels(html)).toEqual(['Planets', 'Param 2', 'Conqueror filter', 'Thing']);
  expect(html).toContain('href="/xml/tags/Event_Param1/"');
  expect(html).toContain('>Event_Param2</code>');
  expect(html).toContain('href="/xml/types/Planet/"');
  expect(html).toContain('href="/xml/enums/StoryEventFilter/"');
  // A list shape is shown beside its link; a plain reference shape is not.
  expect(html).toContain('>NameReferenceList</code>');
  expect(html).not.toContain('>DynamicEnumValue</code>');
  // A target with no page is a plain word: no link, no "Type:" title.
  expect(html).not.toContain('ref-name--unresolved');
  expect(html).toContain('>NoSuchType</span>');
  expect(html.match(/<td[^>]*>no<\/td>/g)).toHaveLength(2);
  expect(html.match(/<td[^>]*>yes<\/td>/g)).toHaveLength(2);
  expect(html).toContain('Planets to watch.');
});

test('without a category the first column is the number', async () => {
  const html = await table({ value: { name: 'TEXT', params: [{ position: 0, type: 'NameReference', referenceKind: 'localisationKey' }] } });
  expect(html).toContain('>Number<');
  expect(html).not.toContain('_Param1');
});

test('source text is escaped and parameter notes show in their row', async () => {
  const html = await table({
    category: 'reward',
    value: { name: 'X', params: [{ position: 0, type: 'Int', description: { en: 'Count. Uses <i>x</i>.' }, notes: [{ kind: 'BuggedInEngine', text: { en: 'Count is ignored.' } }] }] },
  });
  expect(html).toContain('&lt;i&gt;x&lt;/i&gt;');
  expect(html).toContain('Count is ignored.');
  expect(html).toContain('aria-label="Bugged in engine"');
});
