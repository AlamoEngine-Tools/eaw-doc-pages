import { defineCollection } from 'astro:content';
import type { Loader } from 'astro/loaders';
import { z } from 'astro/zod';
import { docsLoader, i18nLoader } from '@astrojs/starlight/loaders';
import { docsSchema, i18nSchema } from '@astrojs/starlight/schema';
import catalogue from './content/i18n/en.json';
import { renderReleases, renderSettings, type MarkdownRenderer } from './lib/editor-pages';
import type { ExtensionModel } from './loaders/extension';
import { getSiteModel, warn } from './model/build-context';
import type { SiteModel } from './model/site-model';

/** An entity ready for the store: its id (the URL slug) and plain, serialisable data. */
type Entity = { id: string; data: Record<string, unknown> };

/**
 * A collection loader fed by the site model. The loader types are already validated when the
 * schema is read, so the Zod schemas only pin the ids and the data round-trip.
 */
function modelLoader(name: string, entities: (model: SiteModel) => Entity[]): Loader {
  return {
    name,
    load: async ({ store, parseData, logger }) => {
      const model = await getSiteModel();
      store.clear();
      const list = entities(model);
      for (const { id, data } of list) {
        store.set({ id, data: await parseData({ id, data }) });
      }
      logger.info(`${list.length} entries`);
      console.log(`[docs] collection ${name}: ${list.length}`);
    },
  };
}

/**
 * A collection loader for the extension's entries whose Markdown the build renders: the loader
 * context's `renderMarkdown` is Astro's own Markdown pipeline. Without a pinned extension the
 * collection is empty.
 */
function extensionLoader(name: string, entities: (ext: ExtensionModel, render: MarkdownRenderer) => Promise<Entity[]>): Loader {
  return {
    name,
    load: async ({ store, parseData, renderMarkdown, logger }) => {
      const model = await getSiteModel();
      store.clear();
      const list = model.extension ? await entities(model.extension, async (md) => (await renderMarkdown(md)).html) : [];
      for (const { id, data } of list) {
        store.set({ id, data: await parseData({ id, data }) });
      }
      logger.info(`${list.length} entries`);
      console.log(`[docs] collection ${name}: ${list.length}`);
    },
  };
}

const loose = z.looseObject({});

/** Every `site.` key of the English catalogue, as optional strings; a new key needs only the JSON. */
const siteStrings = z.object(Object.fromEntries(Object.keys(catalogue).map((key) => [key, z.string().optional()])));

export const collections = {
  docs: defineCollection({
    loader: docsLoader(),
    // Hand-written pages carry the Giscus thread (MarkdownContent override); `comments: false` opts out.
    schema: docsSchema({ extend: z.object({ comments: z.boolean().optional() }) }),
  }),
  i18n: defineCollection({ loader: i18nLoader(), schema: i18nSchema({ extend: siteStrings }) }),

  xmlTypes: defineCollection({
    loader: modelLoader('xmlTypes', (m) => m.xml.types.map((t) => ({ id: t.typeName, data: { ...t } }))),
    schema: z.looseObject({ typeName: z.string() }),
  }),
  xmlTags: defineCollection({
    loader: modelLoader('xmlTags', (m) => m.tagGroups.map((g) => ({ id: g.key, data: { ...g } }))),
    schema: z.looseObject({ key: z.string(), canonical: z.string(), owners: z.array(z.any()) }),
  }),
  xmlEnums: defineCollection({
    loader: modelLoader('xmlEnums', (m) => m.xml.enums.map((e) => ({ id: e.name, data: { ...e } }))),
    schema: z.looseObject({ name: z.string() }),
  }),
  xmlSets: defineCollection({
    loader: modelLoader('xmlSets', (m) => m.xml.sets.map((s) => ({ id: s.name, data: { ...s } }))),
    schema: z.looseObject({ name: z.string() }),
  }),
  xmlKinds: defineCollection({
    loader: modelLoader('xmlKinds', (m) => m.xml.kinds.map((k) => ({ id: k.kind, data: { ...k } }))),
    schema: z.looseObject({ kind: z.string() }),
  }),
  luaFunctions: defineCollection({
    loader: modelLoader('luaFunctions', (m) => {
      const out = new Map<string, Entity>();
      const add = (library: string, items: SiteModel['lua']['engine'][number]['items']) => {
        for (const item of items) {
          if (item.kind === 'function') {
            const prior = out.get(item.fn.name)?.data.fn as { file: string } | undefined;
            if (prior) warn(`lua: function ${item.fn.name} is defined in both ${prior.file} and ${item.fn.file}; keeping the latter`);
            out.set(item.fn.name, { id: item.fn.name, data: { library, fn: item.fn } });
          }
        }
      };
      for (const stub of m.lua.engine) add('engine', stub.items);
      for (const lib of m.lua.libraries) add(lib.name, lib.stub.items);
      return [...out.values()];
    }),
    schema: z.object({ library: z.string(), fn: loose }),
  }),
  luaLibraries: defineCollection({
    loader: modelLoader('luaLibraries', (m) =>
      m.lua.libraries.map((l) => ({ id: l.name, data: { name: l.name, file: l.file, items: l.stub.items } })),
    ),
    schema: z.object({ name: z.string(), file: z.string(), items: z.array(z.any()) }),
  }),
  diagnostics: defineCollection({
    loader: modelLoader('diagnostics', (m) => m.diagnostics.map((r) => ({ id: r.id, data: { ...r } }))),
    schema: z.looseObject({ id: z.string(), name: z.string(), group: z.string().optional() }),
  }),
  // `order` keeps the manifest's and the changelog's own order, which the store does not.
  editorSettings: defineCollection({
    loader: extensionLoader('editorSettings', async (ext, render) =>
      (await renderSettings(ext.settings, render)).map((s, order) => ({ id: s.id, data: { ...s, order } })),
    ),
    schema: z.looseObject({ id: z.string(), group: z.string(), order: z.number() }),
  }),
  editorReleases: defineCollection({
    loader: extensionLoader('editorReleases', async (ext, render) =>
      (await renderReleases(ext.releases, render)).map((r, order) => ({ id: r.version, data: { ...r, order } })),
    ),
    schema: z.looseObject({ version: z.string(), order: z.number() }),
  }),
};
