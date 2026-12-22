import { access, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { fetchWithRetry, rawUrl, renameIntoPlace, RETRY_DELAYS, SchemaFetchError } from './schema-fetch';

/**
 * The extension's files this site reads, relative to the extension folder. The `.pgproj` schema is
 * the file the manifest's `jsonValidation` names for `*.pgproj`; the loader fails naming it when
 * that entry points anywhere else.
 */
export const EXTENSION_FILES = ['package.json', 'package.nls.json', 'CHANGELOG.md', 'resources/pgproj.schema.json'] as const;

export type ExtensionCommand = {
  id: string;
  title: string;
  category?: string;
  /** False when a `commandPalette` menu entry hides the command with `when: "false"`. */
  palette: boolean;
  /** The menus (other than the palette) that list the command, in first-seen order. */
  contexts: string[];
};

export type ExtensionSetting = {
  id: string;
  type: string;
  default?: unknown;
  /** Markdown text, as the manifest writes it. */
  description: string;
  enumValues?: { value: string; description?: string }[];
  scope?: string;
  /** A catalogue key suffix (`site.editor.group.<group>`). */
  group: string;
};

export type DebuggerAttribute = {
  name: string;
  requests: ('launch' | 'attach')[];
  type: string;
  default?: unknown;
  description: string;
};

export type ExtensionRelease = {
  version: string;
  sections: {
    title: string;
    /** Bullet entries, Markdown text without the bullet. */
    entries: string[];
    /** Text of the section that is not a bullet (paragraphs, sub-headings, tables), Markdown. */
    prose?: string;
  }[];
};

/** One key of the `.pgproj` file, from the JSON schema the extension validates it with. */
export type PgprojKey = {
  /** Dotted path from the root; `[]` stands for the items of an array (`projectReferences[].path`). */
  key: string;
  /** `string`, `object`, `string[]`, ...; empty when the schema gives no type. */
  type: string;
  /** `markdownDescription` or `description`, as written; absent when the schema has neither. */
  description?: string;
  /** The `enum` values, or the single `const` value. */
  values?: string[];
  default?: unknown;
  /** Listed in its parent's `required`. */
  required: boolean;
};

export type ExtensionModel = {
  /** The pinned tag without its `v`. */
  version: string;
  /** `engines.vscode` of the manifest as written (`^1.107.0`); absent when the manifest has none. */
  vscodeEngine?: string;
  /** The `.pgproj` schema `jsonValidation` names; absent when the manifest names none. */
  pgproj?: {
    /** Its path relative to the extension folder. */
    file: string;
    keys: PgprojKey[];
  };
  commands: ExtensionCommand[];
  settings: ExtensionSetting[];
  debugger?: {
    type: string;
    label: string;
    attributes: DebuggerAttribute[];
    /** `initialConfigurations` from the manifest, strings resolved; empty when it has none. */
    initialConfigurations: Record<string, unknown>[];
  };
  releases: ExtensionRelease[];
};

async function exists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

/**
 * Downloads the `EXTENSION_FILES` of the extension at `tag` into `<cacheDir>/<tag>` (same retry,
 * `.partial` and `.complete` rules as the schema fetch) and returns that directory. A cached
 * download is reused without network while it holds every file; one from before a file joined the
 * list is fetched again.
 */
export async function ensureExtension(opts: {
  repository: string;
  tag: string;
  path: string;
  cacheDir: string;
  fetch?: typeof fetch;
  warn?: (msg: string) => void;
  retryDelays?: number[];
}): Promise<string> {
  const { repository, tag, cacheDir } = opts;
  const doFetch = opts.fetch ?? fetch;
  const finalDir = join(cacheDir, tag);
  const cached = await Promise.all(['.complete', ...EXTENSION_FILES].map((file) => exists(join(finalDir, file))));
  if (cached.every(Boolean)) return finalDir;

  const workDir = `${finalDir}.partial`;
  await rm(workDir, { recursive: true, force: true });
  await mkdir(workDir, { recursive: true });
  for (const file of EXTENSION_FILES) {
    const relPath = `${opts.path}/${file}`;
    const response = await fetchWithRetry(doFetch, rawUrl(repository, tag, relPath), relPath, opts.retryDelays ?? RETRY_DELAYS);
    await mkdir(dirname(join(workDir, file)), { recursive: true });
    await writeFile(join(workDir, file), Buffer.from(await response.arrayBuffer()));
  }
  await writeFile(join(workDir, '.complete'), `${repository}@${tag}\n`);
  await rm(finalDir, { recursive: true, force: true });
  await renameIntoPlace(workDir, finalDir);
  return finalDir;
}

type Json = Record<string, any>;

async function readJson(dir: string, file: string): Promise<Json> {
  let text: string;
  try {
    text = await readFile(join(dir, file), 'utf8');
  } catch {
    throw new SchemaFetchError(`extension: ${file} is missing in ${dir}`);
  }
  try {
    const value = JSON.parse((text.charCodeAt(0) === 0xfeff ? text.slice(1) : text));
    if (typeof value !== 'object' || value === null) throw new Error('not a JSON object');
    return value as Json;
  } catch (e) {
    throw new SchemaFetchError(`extension: ${file} is not valid JSON: ${(e as Error).message}`);
  }
}

/** Configuration section ids and titles (lower-case) and setting-id segments to a group key. */
const GROUPS: Record<string, string> = {
  language: 'language',
  lsp: 'language',
  lua: 'language',
  project: 'language',
  game: 'game',
  tools: 'game',
  shaders: 'game',
  localisation: 'localisation',
  diagnostics: 'diagnostics',
  preview: 'preview',
  features: 'preview',
  experimental: 'experimental',
  development: 'development',
};

/** The group keys in the order the Settings page lists them; `other` holds what the table does not know. */
export const SETTING_GROUPS = ['language', 'game', 'localisation', 'diagnostics', 'preview', 'experimental', 'development', 'other'] as const;

const MENU_PALETTE = 'commandPalette';

function typeText(type: unknown, items?: Json): string {
  if (Array.isArray(type)) return type.map((t) => String(t)).join(' | ');
  if (typeof type !== 'string') return '';
  if (type === 'array' && typeof items?.type === 'string') return `${items.type}[]`;
  return type;
}

function semverParts(version: string): number[] {
  return (/^(\d+)\.(\d+)\.(\d+)/.exec(version)?.slice(1) ?? []).map(Number);
}

const byVersionDesc = (a: ExtensionRelease, b: ExtensionRelease) => {
  const x = semverParts(a.version);
  const y = semverParts(b.version);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return (y[i] ?? 0) - (x[i] ?? 0);
  return 0;
};

/** Removes Markdown images (their files live in the extension repository, not on this site). */
const stripImages = (line: string) => line.replace(/!\[[^\]]*\]\([^)]*\)/g, '').trimEnd();

/** The releases of a `CHANGELOG.md`, newest first. */
export function parseChangelog(text: string): ExtensionRelease[] {
  const releases: ExtensionRelease[] = [];
  let release: ExtensionRelease | undefined;
  let section: ExtensionRelease['sections'][number] | undefined;
  let block: { kind: 'entry' | 'prose'; lines: string[] } | undefined;
  const prose: string[] = [];

  const closeBlock = () => {
    if (!block) return;
    while (block.lines.length && block.lines[block.lines.length - 1] === '') block.lines.pop();
    const joined = block.lines.join('\n');
    if (joined.trim() && section) {
      if (block.kind === 'entry') section.entries.push(joined);
      else prose.push(joined);
    }
    block = undefined;
  };
  const closeSection = () => {
    closeBlock();
    if (section) {
      if (prose.length) section.prose = prose.join('\n\n');
      if (section.entries.length || section.prose) release?.sections.push(section);
    }
    prose.length = 0;
    section = undefined;
  };

  for (const raw of text.split(/\r?\n/)) {
    const h2 = /^## +(.*)$/.exec(raw);
    if (h2) {
      closeSection();
      const version = /^v?(\d+\.\d+\.\d+\S*)/.exec(h2[1].trim())?.[1];
      release = version ? { version, sections: [] } : undefined;
      if (release) releases.push(release);
      continue;
    }
    if (!release) continue;
    const h3 = /^### +(.*)$/.exec(raw);
    if (h3) {
      closeSection();
      section = { title: h3[1].trim(), entries: [] };
      continue;
    }
    if (!section) continue;

    const line = stripImages(raw);
    if (/^---+$/.test(line)) continue;
    if (line.trim() === '') {
      block?.lines.push('');
    } else if (/^[-*] /.test(line)) {
      closeBlock();
      block = { kind: 'entry', lines: [line.slice(2)] };
    } else if (/^\s{2,}\S|^\t/.test(line) && block?.kind === 'entry') {
      block.lines.push(line.replace(/^ {1,2}/, ''));
    } else {
      if (block?.kind !== 'prose') {
        closeBlock();
        block = { kind: 'prose', lines: [] };
      }
      block.lines.push(line);
    }
  }
  closeSection();
  return releases.sort(byVersionDesc);
}

const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * The keys of a JSON schema's `properties`, depth first in source order: an object's own keys
 * follow it, an array's item keys follow it under `<key>[]`. Every field but the property name is
 * optional; a property that is not an object is skipped.
 */
export function parsePgprojSchema(schema: Json): PgprojKey[] {
  const keys: PgprojKey[] = [];
  const walk = (node: unknown, prefix: string) => {
    if (!isObject(node) || !isObject(node.properties)) return;
    const required = new Set(Array.isArray(node.required) ? node.required.filter((r): r is string => typeof r === 'string') : []);
    for (const [name, p] of Object.entries(node.properties)) {
      if (!isObject(p)) continue;
      const key = prefix ? `${prefix}.${name}` : name;
      const description = [p.markdownDescription, p.description].find((d): d is string => typeof d === 'string');
      const values = Array.isArray(p.enum) ? p.enum.map((v: unknown) => String(v)) : 'const' in p ? [String(p.const)] : undefined;
      keys.push({
        key,
        type: typeText(p.type, isObject(p.items) ? p.items : undefined),
        ...(description ? { description } : {}),
        ...(values ? { values } : {}),
        ...('default' in p ? { default: p.default } : {}),
        required: required.has(name),
      });
      walk(p, key);
      walk(p.items, `${key}[]`);
    }
  };
  walk(schema, '');
  return keys;
}

/** The extension-relative path of the schema `jsonValidation` names for `*.pgproj`, if any. */
function pgprojSchemaFile(contributes: Json, warn: (message: string) => void): string | undefined {
  const entries = Array.isArray(contributes.jsonValidation) ? (contributes.jsonValidation as unknown[]) : [];
  for (const entry of entries) {
    if (!isObject(entry) || typeof entry.url !== 'string') continue;
    const matches = (Array.isArray(entry.fileMatch) ? entry.fileMatch : [entry.fileMatch]).filter((m): m is string => typeof m === 'string');
    if (!matches.some((m) => m.endsWith('.pgproj'))) continue;
    if (/^[a-z][a-z0-9+.-]*:/i.test(entry.url)) {
      warn(`extension: the .pgproj schema is ${entry.url}, not a file of the extension; no key table`);
      return undefined;
    }
    return entry.url.replace(/^\.\//, '');
  }
  return undefined;
}

/**
 * Reads the downloaded files in `dir` into the model. A missing file or invalid JSON fails
 * the build naming it; unknown keys are ignored; a `%key%` the string table lacks stays as written
 * and warns.
 */
export async function loadExtension(dir: string, warn: (message: string) => void): Promise<ExtensionModel> {
  const pkg = await readJson(dir, 'package.json');
  const nls = (await readJson(dir, 'package.nls.json')) as Record<string, unknown>;
  let changelog: string;
  try {
    changelog = await readFile(join(dir, 'CHANGELOG.md'), 'utf8');
  } catch {
    throw new SchemaFetchError(`extension: CHANGELOG.md is missing in ${dir}`);
  }

  const missing = new Set<string>();
  const resolve = (value: unknown): string | undefined => {
    if (typeof value !== 'string') return undefined;
    const key = /^%(.+)%$/.exec(value)?.[1];
    if (!key) return value;
    const text = nls[key];
    if (typeof text === 'string') return text;
    if (!missing.has(key)) {
      missing.add(key);
      warn(`extension: string '${key}' is not in package.nls.json; kept as written`);
    }
    return value;
  };

  const contributes: Json = pkg.contributes ?? {};

  // Commands
  const hidden = new Set<string>();
  const contexts = new Map<string, string[]>();
  for (const [menu, entries] of Object.entries((contributes.menus ?? {}) as Record<string, unknown>)) {
    if (!Array.isArray(entries)) continue;
    for (const entry of entries as Json[]) {
      const id = entry?.command;
      if (typeof id !== 'string') continue;
      if (menu === MENU_PALETTE) {
        if (typeof entry.when === 'string' && entry.when.trim() === 'false') hidden.add(id);
        continue;
      }
      const list = contexts.get(id) ?? [];
      if (!list.includes(menu)) list.push(menu);
      contexts.set(id, list);
    }
  }
  const commands: ExtensionCommand[] = ((contributes.commands ?? []) as Json[])
    .filter((c) => typeof c?.command === 'string')
    .map((c) => {
      const category = resolve(c.category);
      return {
        id: c.command as string,
        title: resolve(c.title) ?? (c.command as string),
        ...(category ? { category } : {}),
        palette: !hidden.has(c.command),
        contexts: contexts.get(c.command) ?? [],
      };
    });

  // Settings
  const configuration = contributes.configuration;
  const sections: Json[] = Array.isArray(configuration) ? configuration : configuration ? [configuration] : [];
  const settings: ExtensionSetting[] = [];
  for (const sectionDef of sections) {
    const properties = (sectionDef?.properties ?? {}) as Record<string, Json>;
    const sectionKey = typeof sectionDef?.id === 'string' ? sectionDef.id.split('.').pop()!.toLowerCase() : undefined;
    const titleKey = resolve(sectionDef?.title)?.toLowerCase();
    for (const [id, p] of Object.entries(properties)) {
      const candidates = Array.isArray(configuration)
        ? [sectionKey, titleKey, id.split('.')[1]?.toLowerCase()]
        : [id.split('.')[1]?.toLowerCase()];
      const key = candidates.find((c) => c !== undefined && Object.hasOwn(GROUPS, c));
      if (!key) warn(`extension: setting ${id} is in no known group; listed under Other`);
      const labels = Array.isArray(p.markdownEnumDescriptions) ? p.markdownEnumDescriptions : p.enumDescriptions;
      const enumValues = Array.isArray(p.enum)
        ? (p.enum as unknown[]).map((value, i) => {
            const description = resolve(Array.isArray(labels) ? labels[i] : undefined);
            return description ? { value: String(value), description } : { value: String(value) };
          })
        : undefined;
      settings.push({
        id,
        type: typeText(p.type, p.items),
        ...('default' in p ? { default: p.default } : {}),
        description: resolve(p.markdownDescription ?? p.description) ?? '',
        ...(enumValues ? { enumValues } : {}),
        ...(typeof p.scope === 'string' ? { scope: p.scope } : {}),
        group: key ? GROUPS[key] : 'other',
      });
    }
  }

  // Debugger
  const dbg = ((contributes.debuggers ?? []) as Json[])[0];
  let debuggerModel: ExtensionModel['debugger'];
  if (dbg && typeof dbg.type === 'string') {
    const attributes = new Map<string, DebuggerAttribute>();
    for (const request of ['launch', 'attach'] as const) {
      const props = (dbg.configurationAttributes?.[request]?.properties ?? {}) as Record<string, Json>;
      for (const [name, p] of Object.entries(props)) {
        const known = attributes.get(name);
        if (known) {
          known.requests.push(request);
          continue;
        }
        attributes.set(name, {
          name,
          requests: [request],
          type: typeText(p.type, p.items),
          ...('default' in p ? { default: p.default } : {}),
          description: resolve(p.markdownDescription ?? p.description) ?? '',
        });
      }
    }
    // The configurations VS Code writes into a new launch.json, with `%key%` strings resolved.
    const initialConfigurations = ((Array.isArray(dbg.initialConfigurations) ? dbg.initialConfigurations : []) as Json[])
      .filter((c) => c && typeof c === 'object' && !Array.isArray(c))
      .map((c) => Object.fromEntries(Object.entries(c as Record<string, unknown>).map(([k, v]) => [k, resolve(v) ?? v])));
    debuggerModel = {
      type: dbg.type,
      label: resolve(dbg.label) ?? dbg.type,
      attributes: [...attributes.values()],
      initialConfigurations,
    };
  }

  // The .pgproj schema. A file the fetch did not download fails here, naming it.
  const schemaFile = pgprojSchemaFile(contributes, warn);
  let pgproj: ExtensionModel['pgproj'];
  if (schemaFile) {
    if (!(EXTENSION_FILES as readonly string[]).includes(schemaFile)) {
      throw new SchemaFetchError(`extension: jsonValidation names ${schemaFile} for *.pgproj, which is not in EXTENSION_FILES`);
    }
    pgproj = { file: schemaFile, keys: parsePgprojSchema(await readJson(dir, schemaFile)) };
  }

  const vscodeEngine = typeof pkg.engines?.vscode === 'string' ? (pkg.engines.vscode as string) : undefined;

  const base = basename(dir);
  const version = /^v?\d+\.\d+\.\d+/.test(base) ? base.replace(/^v/, '') : String(pkg.version ?? '');

  return {
    version,
    ...(vscodeEngine ? { vscodeEngine } : {}),
    ...(pgproj ? { pgproj } : {}),
    commands,
    settings,
    debugger: debuggerModel,
    releases: parseChangelog(changelog),
  };
}
