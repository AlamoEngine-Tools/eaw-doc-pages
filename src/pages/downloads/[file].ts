import type { APIRoute, GetStaticPaths } from 'astro';
import { SHOWCASE_STATES, showcaseZip, type ShowcaseState } from '../../lib/showcase';

/** The showcase mod's states as zips: `/downloads/StevesEwokMod-start.zip` and `-finished.zip`. */
export const getStaticPaths = (() =>
  (Object.keys(SHOWCASE_STATES) as ShowcaseState[]).map((state) => ({
    params: { file: `StevesEwokMod-${state}.zip` },
    props: { state },
  }))) satisfies GetStaticPaths;

export const GET: APIRoute = ({ props }) =>
  new Response(new Uint8Array(showcaseZip((props as { state: ShowcaseState }).state)), {
    headers: { 'Content-Type': 'application/zip' },
  });
