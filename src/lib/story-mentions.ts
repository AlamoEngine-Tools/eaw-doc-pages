/** The hand-written pages that link to a generated page ("Mentioned In" on the story pages). */
import { getCollection } from 'astro:content';

type Page = { url: string; title: string; body: string };
let pages: Promise<Page[]> | undefined;

/** Pages whose source links to `url`, sorted by title. */
export async function mentionsOf(url: string): Promise<{ url: string; title: string }[]> {
  pages ??= getCollection('docs').then((entries) =>
    entries
      .map((e) => ({ url: e.id === 'index' ? '/' : `/${e.id}/`, title: e.data.title, body: e.body ?? '' }))
      .sort((a, b) => a.title.localeCompare(b.title, 'en')),
  );
  return (await pages).filter((p) => p.body.includes(`](${url})`)).map(({ url: u, title }) => ({ url: u, title }));
}
