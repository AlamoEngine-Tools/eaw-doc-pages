import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { expect, test } from 'vitest';
import Giscus from '../../src/components/Giscus.astro';
import MarkdownContent from '../../src/components/overrides/MarkdownContent.astro';
import { render, starlightLocals } from './helpers';

test('Giscus carries the repository attributes and a catalogue heading', async () => {
  const html = await render(Giscus, {});
  expect(html).toContain('src="https://giscus.app/client.js"');
  expect(html).toContain('data-repo="AlamoEngine-Tools/eaw-doc-pages"');
  expect(html).toContain('data-repo-id="MDEwOlJlcG9zaXRvcnkzNDg2MzIwMzg="');
  expect(html).toContain('data-category-id="DIC_kwDOFMez5s4CYtkS"');
  expect(html).toContain('data-mapping="title"');
  expect(html).toContain('data-lang="en"');
  expect(html).toContain('>Comments</h2>');
  expect(html).toContain('dataset.theme');
});

async function renderContent(data: Record<string, unknown>): Promise<string> {
  const container = await AstroContainer.create();
  const locals = { ...starlightLocals, starlightRoute: { entry: { data } } } as unknown as App.Locals;
  return container.renderToString(MarkdownContent, { locals, slots: { default: '<p>Body</p>' } });
}

test('MarkdownContent appends Giscus only for comments: true', async () => {
  const on = await renderContent({ title: 'Home', comments: true });
  expect(on).toContain('<p>Body</p>');
  expect(on).toContain('giscus.app/client.js');
  const off = await renderContent({ title: 'Tag' });
  expect(off).toContain('<p>Body</p>');
  expect(off).not.toContain('giscus');
});
