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
  // A target with no page is a plain word: no chip, no "Type:" title.
  expect(html).not.toContain('ref-chip--unresolved');
  expect(html).toContain('<span class="story-card__ref-text">NoSuchType</span>');
  expect(html).not.toContain('title="Type: NoSuchType"');
  // The position reaches assistive technology as the catalogue's Param N.
  expect(html).toContain('<span class="sr-only">Param 1</span>');
  expect(html).not.toMatch(/<dt[^>]*title=/);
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
  const groups = [...html.matchAll(/data-family-group="(\w+)"/g)].map((m) => m[1]);
  expect(groups).toEqual(['flag', 'media', 'reward']);
  // Each grid has a visible caption (swatch and family word) that names the group.
  expect(html).toContain('aria-labelledby="story-family-reward-flag"');
  expect(html).toMatch(/<p class="story-family__caption"[^>]*id="story-family-reward-flag"[^>]*>.*?Flags<\/p>/s);
  expect(html).toContain('Media and dialogue');
  expect(html).toContain('Other rewards');
  expect(html).toContain('id="set_flag"');
});

test('the grid fails loudly on a value without an anchor', async () => {
  await expect(render(StoryCardGrid, { values: [{ name: 'A' }], ids: new Map(), category: 'reward', index: fx.index })).rejects.toThrow(/no anchor/);
});

test('an unknown note kind is a titled callout without a header glyph', async () => {
  const html = await card({ id: 'x', category: 'event', value: { name: 'STORY_X', notes: [{ kind: 'Measured', text: { en: 'Seen in a trace.' } }] } });
  expect(html).toContain('aria-label="Measured"');
  expect(html).toContain('Seen in a trace.');
  expect(html).not.toContain('story-card__note"');
  expect(html).not.toContain('data-bugged');
});

test('HTML in a value or parameter description is escaped', async () => {
  const html = await card({
    id: 'x',
    category: 'reward',
    value: { name: 'X', description: { en: 'Bold <b>text</b> & more' }, params: [{ position: 0, type: 'Int', description: { en: 'Uses <i>x</i> here.' } }] },
  });
  expect(html).toContain('<p>Bold &lt;b&gt;text&lt;/b&gt; &amp; more</p>');
  expect(html).toContain('&lt;i&gt;x&lt;/i&gt;');
  // No markup from the source becomes an element (attribute values such as data-text may hold `<`).
  const markup = html.replace(/\s[\w-]+="[^"]*"/g, '');
  expect(markup).not.toContain('<b>');
  expect(markup).not.toContain('<i>');
});

test('a parameter without a position numbers after the highest given one', async () => {
  const html = await card({
    id: 'x',
    category: 'event',
    value: { name: 'STORY_X', params: [{ type: 'Int', label: { en: 'Late' } }, { position: 1, type: 'Int', label: { en: 'Second' } }, { position: 0, type: 'Int', label: { en: 'First' } }] },
  });
  const labels = [...html.matchAll(/class="story-card__label"[^>]*>([^<]*)</g)].map((m) => m[1]);
  expect(labels).toEqual(['First', 'Second', 'Late']);
  const positions = [...html.matchAll(/<span class="sr-only">([^<]*)</g)].map((m) => m[1]);
  expect(positions).toEqual(['Param 1', 'Param 2', 'Param 3']);
});

test('parameter notes render under their row', async () => {
  const html = await card({
    id: 'x',
    category: 'event',
    value: { name: 'STORY_X', params: [{ position: 0, type: 'Int', label: { en: 'Count' }, notes: [{ kind: 'BuggedInEngine', text: { en: 'Count is ignored.' } }] }] },
  });
  const row = html.slice(html.indexOf('class="story-card__param"'), html.indexOf('</dd>'));
  expect(row).toContain('Count is ignored.');
  expect(row).toContain('aria-label="Bugged in engine"');
  // A parameter note does not mark the whole value as bugged.
  expect(html).not.toContain('data-bugged');
});
