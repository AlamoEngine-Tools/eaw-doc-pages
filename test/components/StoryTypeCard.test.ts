import { afterAll, beforeAll, expect, test } from 'vitest';
import StoryCardGrid from '../../src/components/StoryCardGrid.astro';
import StoryTypeCard from '../../src/components/StoryTypeCard.astro';
import { loadFixture, render, type Fixture } from './helpers';

let fx: Fixture;
beforeAll(async () => {
  fx = await loadFixture();
  fx.index.maps.xmlEnum.set('StoryEventFilter', '/xml/enums/StoryEventFilter/');
  fx.index.maps.xmlType.set('Planet', '/xml/types/Planet/');
});
afterAll(() => fx.dispose());

const card = (props: Record<string, unknown>) => render(StoryTypeCard, { index: fx.index, ...props });

test('a value without parameters has a header and description, no parameter section', async () => {
  const html = await card({ id: 'story_full_stop', category: 'event', value: { name: 'STORY_FULL_STOP', description: { en: 'Fires when the game stops.' } } });
  expect(html).toContain('id="story_full_stop"');
  expect(html).toContain('href="#story_full_stop"');
  expect(html).toContain('data-family="event"');
  expect(html).toContain('aria-label="Event type"');
  expect(html).toContain('Fires when the game stops.');
  expect(html).not.toContain('story-card__section');
  expect(html).not.toContain('Trigger');
  expect(html).not.toContain('data-bugged');
});

test('parameters render label, type chip, optional mark and description', async () => {
  const html = await card({
    id: 'story_conquer',
    category: 'event',
    value: {
      name: 'STORY_CONQUER',
      description: { en: 'Fires when a planet is conquered.' },
      params: [
        { position: 0, type: 'NameReferenceList', referenceType: 'Planet', label: { en: 'Planets' }, description: { en: 'Planets to watch.' } },
        { position: 2, type: 'DynamicEnumValue', enumName: 'StoryEventFilter', optional: true, description: { en: 'Conqueror filter. Empty means friendly.' } },
        { position: 1, type: 'Int', optional: true },
        { position: 3, type: 'NameReference', referenceType: 'NoSuchType', label: { en: 'Thing' } },
      ],
    },
  });
  expect(html).toContain('Trigger');
  // Rows by position, 1-based: the label, else the description's first phrase, else Param N.
  const labels = [...html.matchAll(/class="story-card__label"[^>]*>([^<]*)</g)].map((m) => m[1]);
  expect(labels).toEqual(['Planets', 'Param 2', 'Conqueror filter', 'Thing']);
  expect(html).toContain('href="/xml/types/Planet/"');
  expect(html).toContain('href="/xml/enums/StoryEventFilter/"');
  // A list shape is shown beside its chip; a plain reference shape is not.
  expect(html).toContain('>NameReferenceList</code>');
  expect(html).not.toContain('>DynamicEnumValue</code>');
  expect(html).toContain('>Int</code>');
  // An unknown referenced type is a dashed chip, not an error.
  expect(html).toContain('ref-chip--unresolved');
  expect(html.match(/aria-label="Optional"/g)).toHaveLength(2);
  expect(html).toContain('Conqueror filter. Empty means friendly.');
  expect(html).toContain('Planets to watch.');
});

test('a bugged value takes the bugged mark, glyph and callout', async () => {
  const html = await card({
    id: 'story_capture_hero',
    category: 'event',
    value: { name: 'STORY_CAPTURE_HERO', notes: [{ kind: 'BuggedInEngine', text: { en: 'Nothing raises it.' } }, { kind: 'Untested', text: { en: 'Never used.' } }] },
  });
  expect(html).toContain('data-bugged');
  expect(html).toContain('data-untested');
  expect(html).toContain('aria-label="Bugged in engine"');
  expect(html).toContain('aria-label="Untested"');
  expect(html).toContain('Nothing raises it.');
  expect(html).not.toContain('data-deprecated');
});

test('an unknown name takes the category family; no category is neutral', async () => {
  expect(await card({ id: 'credits', category: 'reward', value: { name: 'CREDITS', params: [{ position: 0, type: 'Int' }] } })).toContain('data-family="reward"');
  const reward = await card({ id: 'x', category: 'reward', value: { name: 'NOT_A_KNOWN_NAME', params: [{ position: 0, type: 'Int' }] } });
  expect(reward).toContain('data-family="reward"');
  expect(reward).toContain('Reward');
  expect(reward).toContain('aria-label="Reward type"');
  const neutral = await card({ id: 'text', value: { name: 'TEXT', params: [{ position: 0, type: 'NameReference', referenceKind: 'localisationKey' }] } });
  expect(neutral).not.toContain('data-family');
  expect(neutral).toContain('Parameters');
  expect(neutral).not.toContain('story-card__kind');
});

test('an absent description leaves no text block', async () => {
  const html = await card({ id: 'story_none', category: 'event', value: { name: 'STORY_NONE' } });
  expect(html).not.toContain('story-card__text');
  expect(html).toContain('STORY_NONE');
});

test('the grid groups cards by family in the editor order with the family as group name', async () => {
  const values = [{ name: 'CREDITS' }, { name: 'SET_FLAG' }, { name: 'SPEECH' }];
  const ids = new Map(values.map((v) => [v.name, v.name.toLowerCase()]));
  const html = await render(StoryCardGrid, { values, ids, category: 'reward', index: fx.index });
  const groups = [...html.matchAll(/aria-label="([^"]+)" data-family-group="(\w+)"/g)].map((m) => m[2]);
  expect(groups).toEqual(['flag', 'media', 'reward']);
  expect(html).toContain('aria-label="Flags"');
  expect(html).toContain('id="set_flag"');
});
