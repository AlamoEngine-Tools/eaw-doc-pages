/** The hover preview of a tag page (`/xml/tags/<Tag>/preview.json`); same paths as the page. */
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { pageLang } from '../../../../lib/i18n';
import { previewFor, previewResponse } from '../../../../lib/preview';
import type { TagGroup } from '../../../../loaders/xml';
import { getSiteModel } from '../../../../model/build-context';

export async function getStaticPaths() {
  const groups = (await getCollection('xmlTags')).map((e) => e.data as TagGroup);
  return groups.map((group) => ({ params: { tag: group.canonical }, props: { group } }));
}

export const GET: APIRoute = async ({ props, locals, currentLocale }) =>
  previewResponse(previewFor('xmlTag', (props as { group: TagGroup }).group, await getSiteModel(), locals, pageLang(currentLocale)));
