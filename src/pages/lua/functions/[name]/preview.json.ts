/** The hover preview of a Lua function page (`/lua/functions/<Name>/preview.json`); same paths as the page. */
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { pageLang } from '../../../../lib/i18n';
import { previewFor, previewResponse } from '../../../../lib/preview';
import type { LuaFunction } from '../../../../loaders/lua-types';
import { getSiteModel } from '../../../../model/build-context';

type Entry = { library: string; fn: LuaFunction };

export async function getStaticPaths() {
  // A dotted `Class.Member` lives on its class page and has no preview of its own.
  const entries = (await getCollection('luaFunctions')).filter((e) => !e.id.includes('.'));
  return entries.map((e) => ({ params: { name: e.id }, props: { entry: e.data as Entry } }));
}

export const GET: APIRoute = async ({ props, locals, currentLocale }) =>
  previewResponse(previewFor('luaFunction', (props as { entry: Entry }).entry.fn, await getSiteModel(), locals, pageLang(currentLocale)));
