import type { TagGroup } from '../loaders/xml';
import type { LocalisedText } from '../loaders/xml-types';
import { t } from './i18n';
import { resolveText } from './text';

/** What each page kind needs for its `description` front matter. */
export type Described = {
  type: { name: string; count: number; description?: LocalisedText };
  tag: TagGroup;
  enum: { name: string; count: number; description?: LocalisedText };
  set: { name: string; count: number; description?: LocalisedText };
  kind: { name: string; description?: LocalisedText };
  storyType: { name: string; kind: string; label?: string; description?: LocalisedText };
  diagnostic: { id: string; group: string; description?: string; retired?: boolean; name?: string };
  /** `library` is a vanilla library's name, or `engine` for an engine function. */
  luaFunction: { name: string; library?: string; description?: string };
  luaClass: { name: string; count: number };
  luaLibrary: { name: string; count: number };
  diagnosticGroup: { group: string; count: number };
};

export const MAX_DESCRIPTION = 160;

const FOLD: [RegExp, string][] = [
  [/[‘’‚′]/g, "'"],
  [/[“”„″]/g, '"'],
  [/[‐-―−]/g, '-'],
  [/…/g, '...'],
  [/[  -​]/g, ' '],
];

/** Printable ASCII on one line: typographic punctuation folded, accents dropped, the rest removed. */
export function toAscii(text: string): string {
  let s = text;
  for (const [re, to] of FOLD) s = s.replace(re, to);
  s = s.normalize('NFKD').replace(/[̀-ͯ]/g, '');
  return s
    .replace(/\s+/g, ' ')
    .replace(/[^\x20-\x7e]/g, '')
    .replace(/ {2,}/g, ' ')
    .trim();
}

/** At most `max` characters; a longer text is cut at the last word boundary and ends in `...`. */
export function truncate(text: string, max = MAX_DESCRIPTION): string {
  if (text.length <= max) return text;
  const room = text.slice(0, max - 3);
  const space = room.lastIndexOf(' ');
  const cut = (space > 0 ? room.slice(0, space) : room).replace(/[\s,;:.-]+$/, '');
  return `${cut}...`;
}

const count = (n: number, lang: string) => new Intl.NumberFormat(lang).format(n);

/** A stub doc line that only says the function has no documentation; it describes nothing. */
export const UNDOCUMENTED = /^Not documented on the site\b/;

/** The first doc line that says something about the function. */
export function luaDocLine(doc: string[]): string | undefined {
  return doc.map((line) => line.trim()).find((line) => line && !UNDOCUMENTED.test(line));
}

/** What each page kind needs for its search title. */
export type Titled = {
  tag: { name: string; owners: string[] };
  type: { name: string };
  enum: { name: string };
  set: { name: string };
  kind: { name: string };
  storyEvent: { name: string };
  storyReward: { name: string };
  luaFunction: { name: string };
  luaClass: { name: string };
  luaLibrary: { name: string };
  diagnosticRetired: { id: string };
};

/**
 * The page's search title (`<title>` and `og:title`) before the site name: the heading plus what
 * the page is, `Max_Game_Speed (GameConstants XML Tag)`, from `site.seo.*`. The heading on the
 * page stays the bare name. ASCII only.
 */
export function searchTitle<K extends keyof Titled>(kind: K, entity: Titled[K], locals?: App.Locals): string {
  if (kind === 'tag') {
    const { name, owners } = entity as Titled['tag'];
    const one = [...new Set(owners)];
    return toAscii(one.length === 1 ? t('site.seo.tag', { name, owner: one[0] }, locals) : t('site.seo.tagShared', { name }, locals));
  }
  return toAscii(t(`site.seo.${kind}`, entity as Record<string, string>, locals));
}

/**
 * The page's `description` front matter, which search results show as the snippet. It names the
 * entity and the game, followed by the schema or stub description when there is one; it never
 * appears on the page. ASCII only, at most 160 characters.
 */
export function pageDescription<K extends keyof Described>(
  kind: K,
  entity: Described[K],
  locals?: App.Locals,
  lang = 'en',
): string {
  return truncate(toAscii(compose(kind, entity, locals, lang)));
}

function compose<K extends keyof Described>(kind: K, entity: Described[K], locals: App.Locals | undefined, lang: string): string {
  const game = t('site.seo.game', undefined, locals);
  /** `{name}: {description}` when the source describes the entity, else the kind's template. */
  const named = (name: string, description: string | undefined, template: string) =>
    description ? t('site.describe.named', { name, description }, locals) : template;
  switch (kind) {
    case 'tag': {
      const g = entity as Described['tag'];
      const owners = [...new Set(g.owners.map((o) => o.typeName))].join(t('site.sep.list', undefined, locals));
      const described = g.owners.map((o) => resolveText(o.entry.description, lang)).find(Boolean);
      if (described) return t('site.describe.tagNamed', { name: g.canonical, owners, description: described }, locals);
      return t('site.describe.tag', { name: g.canonical, owners, type: g.owners[0]?.entry.type ?? '', game }, locals);
    }
    case 'diagnostic': {
      const d = entity as Described['diagnostic'];
      if (d.retired) return t('site.describe.diagnosticRetired', { id: d.id, name: d.name ?? d.id, group: d.group }, locals);
      return d.description || t('site.describe.diagnostic', { id: d.id, group: d.group }, locals);
    }
    case 'luaFunction': {
      const f = entity as Described['luaFunction'];
      const owner = !f.library || f.library === 'engine'
        ? t('site.describe.luaEngineOwner', undefined, locals)
        : t('site.describe.luaLibraryOwner', { library: f.library }, locals);
      const lead = t('site.describe.luaFunction', { name: f.name, owner, game }, locals);
      return f.description ? `${lead} ${f.description}` : lead;
    }
    case 'diagnosticGroup': {
      const g = entity as Described['diagnosticGroup'];
      return t('site.describe.diagnosticGroup', { group: g.group, count: count(g.count, lang) }, locals);
    }
    case 'luaClass':
    case 'luaLibrary': {
      const e = entity as Described['luaClass'];
      return t(`site.describe.${kind}`, { name: e.name, game }, locals);
    }
    case 'storyType': {
      const s = entity as Described['storyType'];
      const head = t('site.story.named', { kind: s.kind, label: s.label ?? s.name }, locals);
      return named(s.label ? `${s.name} (${head})` : s.name, resolveText(s.description, lang), t('site.describe.storyType', { name: s.name, head, game }, locals));
    }
    case 'kind': {
      const k = entity as Described['kind'];
      return named(k.name, resolveText(k.description, lang), t('site.describe.kind', { name: k.name, game }, locals));
    }
    default: {
      const e = entity as Described['type'];
      return named(e.name, resolveText(e.description, lang), t(`site.describe.${kind}`, { name: e.name, game }, locals));
    }
  }
}
