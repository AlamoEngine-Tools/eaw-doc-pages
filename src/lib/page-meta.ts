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
  diagnostic: { id: string; group: string; description?: string };
  luaFunction: { name: string; description?: string };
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

/**
 * The page's `description` front matter: the schema description when there is one, else the
 * catalogue template for the kind (`site.describe.*`). ASCII only, at most 160 characters.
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
  switch (kind) {
    case 'tag': {
      const g = entity as Described['tag'];
      const described = g.owners.map((o) => resolveText(o.entry.description, lang)).find(Boolean);
      if (described) return described;
      const owners = g.owners.map((o) => o.typeName).join(t('site.sep.list', undefined, locals));
      return t('site.describe.tag', { name: g.canonical, owners, type: g.owners[0]?.entry.type ?? '' }, locals);
    }
    case 'diagnostic': {
      const d = entity as Described['diagnostic'];
      return d.description || t('site.describe.diagnostic', { id: d.id, group: d.group }, locals);
    }
    case 'luaFunction': {
      const f = entity as Described['luaFunction'];
      return f.description || t('site.describe.luaFunction', { name: f.name }, locals);
    }
    case 'diagnosticGroup': {
      const g = entity as Described['diagnosticGroup'];
      return t('site.describe.diagnosticGroup', { group: g.group, count: count(g.count, lang) }, locals);
    }
    case 'luaClass':
    case 'luaLibrary': {
      const e = entity as Described['luaClass'];
      return t(`site.describe.${kind}`, { name: e.name, count: count(e.count, lang) }, locals);
    }
    case 'kind': {
      const k = entity as Described['kind'];
      return resolveText(k.description, lang) ?? t('site.describe.kind', { name: k.name }, locals);
    }
    default: {
      const e = entity as Described['type'];
      return resolveText(e.description, lang) ?? t(`site.describe.${kind}`, { name: e.name, count: count(e.count, lang) }, locals);
    }
  }
}
