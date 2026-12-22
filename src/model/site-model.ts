import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadDiagnostics, type DiagnosticRule } from '../loaders/sarif';
import { ensureExtension, loadExtension, type ExtensionModel } from '../loaders/extension';
import { ensureSbom, type SbomModel } from '../loaders/sbom';
import { ensureSchema } from '../loaders/schema-fetch';
import { loadLuaApi } from '../loaders/lua';
import type { LuaApi } from '../loaders/lua-types';
import { groupTagsByName, loadXmlSchema, type TagGroup, type XmlSchema } from '../loaders/xml';

/** The pinned release of the VS Code extension and the folder of its manifest in that repository. */
export type ExtensionSource = { repository: string; tag: string; path: string };

export type Sources = {
  schema: { repository: string; tag: string };
  /** Optional: a build without it skips the editor's generated pages with a warning. */
  extension?: ExtensionSource;
  diagnostics: {
    file: string;
    /** GitHub `owner/name` of the server the bridge read; with `generatedFrom` it names the source link. */
    repository?: string;
    /** Short commit of the server checkout the catalogue was generated from. */
    generatedFrom?: string;
  };
};

export type SiteModel = {
  schemaTag: string;
  schemaHashVerified: boolean;
  xml: XmlSchema;
  tagGroups: TagGroup[];
  lua: LuaApi;
  diagnostics: DiagnosticRule[];
  diagnosticsVersion?: string;
  /** GitHub tree of the server commit the catalogue came from, when `sources.json` names both parts. */
  diagnosticsSourceUrl?: string;
  /** The extension's manifest and changelog at the pinned tag; absent when `sources.json` has no pin. */
  extension?: ExtensionModel;
  extensionSource?: ExtensionSource;
  /** The SBOMs of the release that describes the extension pin; absent without a pin. */
  sbom?: SbomModel;
};

export type LoadSiteModelOptions = {
  sources: Sources;
  cacheDir: string;
  /** Where the extension download is cached (`<dir>/<tag>`); defaults to `<cacheDir>/extension`. */
  extensionCacheDir?: string;
  /** Where the release SBOMs are cached (`<dir>/<release>`); defaults to `<cacheDir>/sbom`. */
  sbomCacheDir?: string;
  warn: (m: string) => void;
  /** Injectable for tests; defaults to the global fetch. */
  fetch?: typeof fetch;
  /** Directory the diagnostics file is resolved against; defaults to the working directory. */
  root?: string;
};

export async function loadSiteModel(opts: LoadSiteModelOptions): Promise<SiteModel> {
  const { sources, cacheDir, warn } = opts;
  const paths = await ensureSchema({
    repository: sources.schema.repository,
    tag: sources.schema.tag,
    cacheDir,
    fetch: opts.fetch,
    warn,
  });
  const xml = await loadXmlSchema(paths.eawDir, warn);
  const tagGroups = groupTagsByName(xml, warn);
  const lua = await loadLuaApi(paths.luaDir);

  const file = resolve(opts.root ?? process.cwd(), sources.diagnostics.file);
  let diagnostics: DiagnosticRule[] = [];
  let diagnosticsVersion: string | undefined;
  if (existsSync(file)) {
    const result = await loadDiagnostics(file, warn);
    diagnostics = result.rules;
    diagnosticsVersion = result.toolVersion;
  } else {
    warn(`diagnostics: ${sources.diagnostics.file} not found; no diagnostic pages`);
  }

  const { repository, generatedFrom } = sources.diagnostics;
  const diagnosticsSourceUrl = repository && generatedFrom ? `https://github.com/${repository}/tree/${generatedFrom}` : undefined;

  let extension: ExtensionModel | undefined;
  let sbom: SbomModel | undefined;
  if (sources.extension) {
    const dir = await ensureExtension({ ...sources.extension, cacheDir: opts.extensionCacheDir ?? resolve(cacheDir, 'extension'), fetch: opts.fetch, warn });
    extension = await loadExtension(dir, warn);
    sbom = await ensureSbom({
      repository: sources.extension.repository,
      tag: sources.extension.tag,
      version: extension.version,
      cacheDir: opts.sbomCacheDir ?? resolve(cacheDir, 'sbom'),
      fetch: opts.fetch,
      warn,
    });
  } else {
    warn('extension: no "extension" pin in sources.json; no editor commands, settings or what\'s new pages');
  }

  return {
    schemaTag: paths.tag,
    schemaHashVerified: paths.hashVerified,
    xml,
    tagGroups,
    lua,
    diagnostics,
    diagnosticsVersion,
    diagnosticsSourceUrl,
    extension,
    extensionSource: extension ? sources.extension : undefined,
    sbom,
  };
}

/** Lower-case, runs of characters outside [a-z0-9] become one dash. */
export function slugify(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-');
}

export const typeUrl = (name: string) => `/xml/types/${name}/`;
export const tagUrl = (group: Pick<TagGroup, 'canonical'>) => `/xml/tags/${group.canonical}/`;
export const enumUrl = (name: string) => `/xml/enums/${name}/`;
export const kindUrl = (name: string) => `/xml/kinds/${name}/`;
/** A reference type (`StoryFlag`) has no page of its own; it is a row of Story Names. */
export const referenceTypeUrl = (name: string) => `/story/names/#${name}`;
/** A story event or reward type; separate folders, since one name is both (`STORY_OBJECTIVE_TIMEOUT`). */
export const storyEventUrl = (name: string) => `/story/events/${name}/`;
export const storyRewardUrl = (name: string) => `/story/rewards/${name}/`;
export const filesUrl = '/xml/files/';
export const fileAnchor = (path: string) => `${filesUrl}#${slugify(path)}`;
export const luaClassUrl = (name: string) => `/lua/classes/${name}/`;
/** A dotted `Class.Member` (a class member function) anchors on the class page. */
export const luaFunctionUrl = (name: string) => {
  const dot = name.indexOf('.');
  return dot > 0 ? `${luaClassUrl(name.slice(0, dot))}#${name.slice(dot + 1)}` : `/lua/functions/${name}/`;
};
export const luaEngineUrl = () => '/lua/engine/';
/** A host global anchors on the one globals page. */
export const luaGlobalUrl = (name: string) => `/lua/globals/#${name}`;
/** An entry point anchors on the one entry points page. */
export const luaEntryPointUrl = (name: string) => `/lua/entry-points/#${name}`;
export const luaLibraryUrl = (name: string) => `/lua/libraries/${name}/`;
export const diagnosticUrl = (id: string) => `/eaw-edit/diagnostics/${id}/`;
/** A group's slug: its name slugged, else `group-<number>` for a group the catalogue does not name. */
export const diagnosticGroupSlug = (g: { group?: string; groupNumber: number }) => (g.group ? slugify(g.group) : `group-${g.groupNumber}`);
export const diagnosticGroupUrl = (g: { group?: string; groupNumber: number }) => `/eaw-edit/diagnostics/${diagnosticGroupSlug(g)}/`;

/** A command or setting anchors on its generated page by its id. */
export const editorCommandUrl = (id: string) => `/eaw-edit/commands/#${id}`;
export const editorSettingUrl = (id: string) => `/eaw-edit/settings/#${id}`;
/** A file of the extension on GitHub at the pinned tag. */
export const extensionSourceUrl = (source: ExtensionSource, file: string) =>
  `https://github.com/${source.repository}/blob/${source.tag}/${source.path}/${file}`;

export const SCHEMA_REPOSITORY = 'AlamoEngine-Tools/eaw-schema';
/** The schema YAML on GitHub at the pinned tag; `file` is relative to `eaw/`, `line` 1-based (0: no anchor). */
export const schemaSourceUrl = (tag: string, file: string, line?: number) =>
  `https://github.com/${SCHEMA_REPOSITORY}/blob/${tag}/eaw/${file}${line ? `#L${line}` : ''}`;
