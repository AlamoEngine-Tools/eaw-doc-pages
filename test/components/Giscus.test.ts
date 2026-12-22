import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { expect, test, vi } from 'vitest';

// The docs collection holds one hand-written page here; the real one is checked in dist.
vi.mock('astro:content', () => ({ getCollection: async () => [{ id: 'index' }, { id: 'lua/known-issues' }] }));
import Giscus from '../../src/components/Giscus.astro';
import MarkdownContent from '../../src/components/overrides/MarkdownContent.astro';
import { render, starlightLocals } from './helpers';

test('Giscus carries the repository attributes and a catalogue heading', async () => {
  const html = await render(Giscus, {});
  expect(html).toContain('src="https://giscus.app/client.js"');
  expect(html).toContain('data-repo="AlamoEngine-Tools/eaw-doc-pages"');
  expect(html).toContain('data-repo-id="MDEwOlJlcG9zaXRvcnkzNDg2MzIwMzg="');
  expect(html).toContain('data-category-id="DIC_kwDOFMez5s4CYtkS"');
  expect(html).toContain('data-mapping="specific"');
  expect(html).toContain('data-strict="1"');
  expect(html).toMatch(/data-term="\/[^"]*"/);
  expect(html).toContain('data-lang="en"');
  expect(html).toContain('>Comments</h2>');
  expect(html).toContain('dataset.theme');
});

async function renderContent(id: string, data: Record<string, unknown>): Promise<string> {
  const container = await AstroContainer.create();
  const locals = { ...starlightLocals, starlightRoute: { entry: { id, data } } } as unknown as App.Locals;
  return container.renderToString(MarkdownContent, { locals, slots: { default: '<p>Body</p>' } });
}

test('MarkdownContent appends Giscus to every hand-written page', async () => {
  const html = await renderContent('lua/known-issues', { title: 'Known Issues and Quirks' });
  expect(html).toContain('<p>Body</p>');
  expect(html).toContain('giscus.app/client.js');
});

test('MarkdownContent appends Giscus to the home page, whose route id is empty', async () => {
  const html = await renderContent('', { title: 'Empire at War Modding Documentation' });
  expect(html).toContain('giscus.app/client.js');
});

test('MarkdownContent leaves out Giscus on comments: false', async () => {
  const html = await renderContent('lua/known-issues', { title: 'Known Issues and Quirks', comments: false });
  expect(html).toContain('<p>Body</p>');
  expect(html).not.toContain('giscus');
});

test('MarkdownContent leaves out Giscus on generated pages', async () => {
  const html = await renderContent('xml/tags/active_plot', { title: 'Active_Plot' });
  expect(html).toContain('<p>Body</p>');
  expect(html).not.toContain('giscus');
});
