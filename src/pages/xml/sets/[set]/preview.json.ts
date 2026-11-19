/** The hover preview of a set page (`/xml/sets/<Set>/preview.json`); same paths as the page. */
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { pageLang } from '../../../../lib/i18n';
import { previewFor, previewResponse } from '../../../../lib/preview';
import type { SetFile } from '../../../../loaders/xml-types';
import { getSiteModel } from '../../../../model/build-context';

export async function getStaticPaths() {
  return (await getCollection('xmlSets')).map((e) => ({ params: { set: e.id }, props: { entry: e.data as SetFile } }));
}

export const GET: APIRoute = async ({ props, locals, currentLocale }) =>
  previewResponse(previewFor('xmlSet', (props as { entry: SetFile }).entry, await getSiteModel(), locals, pageLang(currentLocale)));
