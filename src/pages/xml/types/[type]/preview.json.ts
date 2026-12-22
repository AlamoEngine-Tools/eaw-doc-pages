/** The hover preview of a type page (`/xml/types/<Type>/preview.json`); same paths as the page. */
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { pageLang } from '../../../../lib/i18n';
import { previewFor, previewResponse } from '../../../../lib/preview';
import type { TypeEntry } from '../../../../loaders/xml-types';
import { getSiteModel } from '../../../../model/build-context';

export async function getStaticPaths() {
  return (await getCollection('xmlTypes')).map((e) => ({ params: { type: e.id }, props: { type: e.data as TypeEntry } }));
}

export const GET: APIRoute = async ({ props, locals, currentLocale }) =>
  previewResponse(previewFor('xmlType', (props as { type: TypeEntry }).type, await getSiteModel(), locals, pageLang(currentLocale)));
