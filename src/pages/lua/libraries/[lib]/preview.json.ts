/** The hover preview of a Lua library page (`/lua/libraries/<Lib>/preview.json`); same paths as the page. */
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { pageLang } from '../../../../lib/i18n';
import { previewFor, previewResponse } from '../../../../lib/preview';
import { getSiteModel } from '../../../../model/build-context';

export async function getStaticPaths() {
  return (await getCollection('luaLibraries')).map((l) => ({ params: { lib: l.id }, props: { name: l.id } }));
}

export const GET: APIRoute = async ({ props, locals, currentLocale }) =>
  previewResponse(previewFor('luaLibrary', (props as { name: string }).name, await getSiteModel(), locals, pageLang(currentLocale)));
