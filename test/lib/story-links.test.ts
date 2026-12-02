import { expect, test } from 'vitest';
import { previewsInHtml } from '../../src/lib/story-links';

test('a link to a story page gets its preview; other links and the list page do not', () => {
  expect(previewsInHtml('<a href="/xml/story-events/STORY_FLAG/"><code>STORY_FLAG</code></a>')).toBe(
    '<a data-preview="/xml/story-events/STORY_FLAG/preview.json" href="/xml/story-events/STORY_FLAG/"><code>STORY_FLAG</code></a>',
  );
  const other = '<a href="/xml/story-events-and-rewards/">x</a><a href="/xml/tags/A/">y</a>';
  expect(previewsInHtml(other)).toBe(other);
  const link = '<a class="ref-name" href="/xml/story-rewards/SET_FLAG/" data-preview="/xml/story-rewards/SET_FLAG/preview.json">z</a>';
  expect(previewsInHtml(link)).toBe(link);
});
