/** The hover preview of a story reward page (`/xml/story-rewards/<NAME>/preview.json`); same paths as the page. */
import type { APIRoute } from 'astro';
import { pageLang } from '../../../../lib/i18n';
import { previewFor, previewResponse } from '../../../../lib/preview';
import { storyValues } from '../../../../lib/story-types';
import type { EnumValue } from '../../../../loaders/xml-types';
import { getSiteModel } from '../../../../model/build-context';

export async function getStaticPaths() {
  return storyValues(await getSiteModel(), 'reward').map((value) => ({ params: { name: value.name }, props: { value } }));
}

export const GET: APIRoute = async ({ props, locals, currentLocale }) =>
  previewResponse(previewFor('storyReward', (props as { value: EnumValue }).value, await getSiteModel(), locals, pageLang(currentLocale)));
