/** The hover preview of a kind page (`/xml/kinds/<Kind>/preview.json`); same paths as the page. */
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { pageLang } from '../../../../lib/i18n';
import { previewFor, previewResponse } from '../../../../lib/preview';
import type { KindEntry } from '../../../../loaders/xml-types';
import { getSiteModel } from '../../../../model/build-context';

export async function getStaticPaths() {
  return (await getCollection('xmlKinds')).map((e) => ({ params: { kind: e.id }, props: { entry: e.data as KindEntry } }));
}

export const GET: APIRoute = async ({ props, locals, currentLocale }) =>
  previewResponse(previewFor('xmlKind', (props as { entry: KindEntry }).entry, await getSiteModel(), locals, pageLang(currentLocale)));
