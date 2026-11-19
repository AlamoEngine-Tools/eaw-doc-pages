/** The hover preview of a Lua class page (`/lua/classes/<Class>/preview.json`); same paths as the page. */
import type { APIRoute } from 'astro';
import { pageLang } from '../../../../lib/i18n';
import { previewFor, previewResponse } from '../../../../lib/preview';
import { classIndex } from '../../../../loaders/lua';
import type { LuaClass } from '../../../../loaders/lua-types';
import { getSiteModel } from '../../../../model/build-context';

export async function getStaticPaths() {
  const classes = [...classIndex((await getSiteModel()).lua).values()];
  return classes.map((cls) => ({ params: { class: cls.name }, props: { cls } }));
}

export const GET: APIRoute = async ({ props, locals, currentLocale }) =>
  previewResponse(previewFor('luaClass', (props as { cls: LuaClass }).cls, await getSiteModel(), locals, pageLang(currentLocale)));
