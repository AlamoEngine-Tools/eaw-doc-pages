import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import type { AstroComponentFactory } from 'astro/runtime/server/index.js';
import { rawUrl } from '../../src/loaders/schema-fetch';
import { buildRefIndex, type RefIndex } from '../../src/model/refs';
import { loadSiteModel, type SiteModel } from '../../src/model/site-model';

const repository = 'AlamoEngine-Tools/eaw-schema';
const tag = 'v2.3.1';
const fixtureRoot = join(import.meta.dirname, '..', 'fixtures');
const prefix = rawUrl(repository, tag, '');
const fakeFetch = (async (input: string | URL | Request) => {
  const rel = String(input).slice(prefix.length);
  return new Response(new Uint8Array(await readFile(join(fixtureRoot, 'schema-mini', rel))), { status: 200 });
}) as typeof fetch;

export type Fixture = { model: SiteModel; index: RefIndex; dispose: () => Promise<void> };

/**
 * The mini fixture's site model and reference index, without network. The index gains the Lua
 * classes the component tests link to (the mini stubs declare only `Player`).
 */
export async function loadFixture(): Promise<Fixture> {
  const cacheDir = await mkdtemp(join(tmpdir(), 'components-'));
  const model = await loadSiteModel({
    sources: { schema: { repository, tag }, diagnostics: { file: join(fixtureRoot, 'diagnostics-mini.sarif.json') } },
    cacheDir,
    warn: () => {},
    fetch: fakeFetch,
  });
  const index = buildRefIndex(model);
  index.maps.luaClass.set('GameObject', '/lua/classes/GameObject/');
  index.maps.luaClass.set('AITargetLocation', '/lua/classes/AITargetLocation/');
  return { model, index, dispose: () => rm(cacheDir, { recursive: true, force: true }) };
}

/**
 * A Starlight-like `locals.t` for components that call Starlight internals (`AnchorHeading`).
 * It knows no `site.` keys, so the components fall back to en.json.
 */
export const starlightLocals = {
  t: Object.assign((key: string) => key, { exists: () => false }),
} as unknown as App.Locals;

export async function render(
  component: AstroComponentFactory,
  props: Record<string, unknown>,
  slots?: Record<string, string>,
): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(component, { props, slots, locals: starlightLocals });
}
