import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { buildRefIndex, type RefIndex } from './refs';
import { loadSiteModel, type SiteModel, type Sources } from './site-model';

/** Every warning the loaders raised during this build, in order. */
export const buildWarnings: string[] = [];

export function warn(message: string): void {
  buildWarnings.push(message);
  console.error(`[docs] ${message}`);
}

// Astro may evaluate content.config.ts and the page modules as separate module instances,
// so the memo lives on globalThis rather than in module state.
const MEMO = Symbol.for('eaw-docs.siteModel');
type Holder = { [MEMO]?: Promise<SiteModel> };
const holder = globalThis as unknown as Holder;

/**
 * The one site model of this build. `load` is a test seam. The schema is cached under
 * `.cache/schema`, so a second module graph that misses the memo reloads without network.
 */
export function getSiteModel(load: typeof loadSiteModel = loadSiteModel, root = process.cwd()): Promise<SiteModel> {
  holder[MEMO] ??= (async () => {
    const sources = JSON.parse(await readFile(resolve(root, 'sources.json'), 'utf8')) as Sources;
    return load({ sources, cacheDir: resolve(root, '.cache', 'schema'), extensionCacheDir: resolve(root, '.cache', 'extension'), sbomCacheDir: resolve(root, '.cache', 'sbom'), warn, root });
  })();
  return holder[MEMO];
}

export function resetSiteModel(): void {
  delete holder[MEMO];
  delete refHolder[REFS];
}

const REFS = Symbol.for('eaw-docs.refIndex');
type RefHolder = { [REFS]?: Promise<RefIndex> };
const refHolder = globalThis as unknown as RefHolder;

/** The build's reference index, built once from the site model. */
export function getRefIndex(): Promise<RefIndex> {
  refHolder[REFS] ??= getSiteModel().then((model) => buildRefIndex(model, warn));
  return refHolder[REFS];
}
