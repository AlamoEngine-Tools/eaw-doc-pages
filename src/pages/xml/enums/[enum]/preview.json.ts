/** The hover preview of an enum page (`/xml/enums/<Enum>/preview.json`); same paths as the page. */
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { pageLang } from '../../../../lib/i18n';
import { previewFor, previewResponse } from '../../../../lib/preview';
import type { EnumFile } from '../../../../loaders/xml-types';
import { getSiteModel } from '../../../../model/build-context';

export async function getStaticPaths() {
  return (await getCollection('xmlEnums')).map((e) => ({ params: { enum: e.id }, props: { entry: e.data as EnumFile } }));
}

export const GET: APIRoute = async ({ props, locals, currentLocale }) =>
  previewResponse(previewFor('xmlEnum', (props as { entry: EnumFile }).entry, await getSiteModel(), locals, pageLang(currentLocale)));
