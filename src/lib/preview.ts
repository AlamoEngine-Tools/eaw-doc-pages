/**
 * The chip hover preview: the target's hover card as plain data, written next to each page as
 * `preview.json` and rendered by `src/scripts/hover-preview.ts`. Every string is localised here,
 * at build time; the client script only sets text.
 */
import type { DiagnosticRule } from '../loaders/sarif';
import type { LuaClass, LuaFunction } from '../loaders/lua-types';
import type { TagGroup } from '../loaders/xml';
import type { EnumFile, EnumValue, KindEntry, SetFile, TypeEntry } from '../loaders/xml-types';
import { refTextKey } from '../model/refs';
import {
  diagnosticUrl,
  enumUrl,
  kindUrl,
  luaClassUrl,
  luaFunctionUrl,
  luaLibraryUrl,
  setUrl,
  tagUrl,
  typeUrl,
  type SiteModel,
} from '../model/site-model';
import { groupName } from './diagnostic-pages';
import { t } from './i18n';
import { classMembers, libraryContent, libraryRequires } from './lua-pages';
import { formatCount } from './rail';
import { paramLabel, positionedParams, storyLabel, storyTypeUrl } from './story-types';
import { resolveText } from './text';
import { tagsOfType } from './xml-pages';

export type PreviewFact = { key: string; value: string };
export type PreviewData = { header: string; status?: string; description?: string; facts: PreviewFact[]; url: string };

export type PreviewEntities = {
  xmlTag: TagGroup;
  xmlType: TypeEntry;
  xmlEnum: EnumFile;
  xmlSet: SetFile;
  xmlKind: KindEntry;
  storyEvent: EnumValue;
  storyReward: EnumValue;
  luaFunction: LuaFunction;
  luaClass: LuaClass;
  /** A library by name. */
  luaLibrary: string;
  diagnostic: DiagnosticRule;
};
export type PreviewKind = keyof PreviewEntities;

/** The reference kinds whose chips carry a preview (a Lua alias links to its set or enum page). */
export const PREVIEW_KINDS: ReadonlySet<string> = new Set<string>([
  'xmlTag', 'xmlType', 'xmlEnum', 'xmlSet', 'xmlKind', 'storyEvent', 'storyReward', 'luaFunction', 'luaClass', 'luaAlias', 'luaLibrary', 'diagnostic',
]);

/** The preview's URL next to a page URL, or undefined for an anchor (no page of its own). */
export const previewUrl = (pageUrl: string): string | undefined =>
  pageUrl.includes('#') ? undefined : `${pageUrl}preview.json`;

/** The first paragraph of stub doc lines (up to the first blank line), joined by spaces. */
function firstParagraph(lines: string[]): string | undefined {
  const start = lines.findIndex((l) => l.trim() !== '');
  if (start < 0) return undefined;
  const end = lines.findIndex((l, i) => i > start && l.trim() === '');
  return lines.slice(start, end < 0 ? undefined : end).map((l) => l.trim()).join(' ');
}

/** The result without an absent `status` or `description` key. */
function data(header: string, url: string, facts: PreviewFact[], status?: string, description?: string): PreviewData {
  return {
    header,
    ...(status ? { status } : {}),
    ...(description ? { description } : {}),
    facts,
    url,
  };
}

export function previewFor<K extends PreviewKind>(
  kind: K,
  entity: PreviewEntities[K],
  model: SiteModel,
  locals: App.Locals | undefined,
  lang: string,
): PreviewData {
  const l = (key: string, params?: Record<string, string | number>) => t(key, params, locals);
  const fact = (key: string, value: string): PreviewFact => ({ key: l(key), value });
  const count = (n: number) => formatCount(n, lang);
  const list = l('site.sep.list');
  const yes = l('site.value.yes');

  switch (kind) {
    case 'xmlTag': {
      const group = entity as TagGroup;
      const { owners } = group;
      // The editor's hover header for the first owner; every owner is listed in the facts.
      const header = `${owners[0].typeName}::${owners[0].spelling}`;
      const shapes = [...new Set(owners.map((o) => o.entry.type))].join(list);
      const since = owners.map((o) => o.entry.notes?.find((n) => n.kind === 'Since')?.value).find(Boolean);
      const status = [shapes, since && l('site.note.since', { value: since })].filter(Boolean).join(l('site.sep.facts'));
      const description = owners.map((o) => resolveText(o.entry.description, lang)).find(Boolean);
      const targets = [
        ...new Set(
          owners.flatMap((o) => {
            const e = o.entry;
            const textKey = refTextKey(e.referenceKind);
            if (e.enumName) return [e.enumName];
            if (e.referenceType) return [e.referenceType];
            return textKey && e.referenceKind ? [l(textKey)] : [];
          }),
        ),
      ];
      return data(header, tagUrl(group), [
        fact('site.rail.owner', owners.map((o) => o.typeName).join(list)),
        ...targets.map((v) => fact('site.tag.target', v)),
        ...(owners.some((o) => o.entry.multipleAllowed) ? [fact('site.rail.repeats', yes)] : []),
      ], status, description);
    }
    case 'xmlType': {
      const type = entity as TypeEntry;
      const tags = tagsOfType(model, type.typeName).length;
      return data(type.typeName, typeUrl(type.typeName), [
        ...(type.nameTag ? [fact('site.type.nameTag', type.nameTag)] : []),
        ...(tags > 0 ? [fact('site.rail.tags', count(tags))] : []),
      ], l('site.subtitle.type'), resolveText(type.description, lang));
    }
    case 'xmlEnum': {
      const e = entity as EnumFile;
      return data(e.name, enumUrl(e.name), [
        ...(e.kind ? [fact('site.rail.enumKind', e.kind)] : []),
        fact('site.rail.values', count(e.values?.length ?? 0)),
        ...(e.isBitfield ? [fact('site.rail.bitfield', yes)] : []),
      ], l(e.isBitfield ? 'site.subtitle.bitfield' : 'site.subtitle.enum'), resolveText(e.description, lang));
    }
    case 'xmlSet': {
      const s = entity as SetFile;
      return data(s.name, setUrl(s.name), [fact('site.rail.values', count(s.values.length))], l('site.subtitle.set'), resolveText(s.description, lang));
    }
    case 'xmlKind': {
      const k = entity as KindEntry;
      const rows = (
        [
          ['site.predicate.behaviors', k.behaviors],
          ['site.predicate.flags', k.flags],
          ['site.predicate.memberOf', k.memberOf],
        ] as const
      ).flatMap(([key, items]) => (items && items.length > 0 ? [fact(key, items.join(list))] : []));
      return data(k.kind, kindUrl(k.kind), rows, l('site.subtitle.kind'), resolveText(k.description, lang));
    }
    case 'storyEvent':
    case 'storyReward': {
      const category = kind === 'storyEvent' ? 'event' : 'reward';
      const v = entity as EnumValue;
      // The story graph's node: the parameters in order, each with what its value names.
      const params = positionedParams(v).map(({ param: p, position }) => {
        const label = paramLabel(
          { label: resolveText(p.label, lang), description: resolveText(p.description, lang), type: p.type },
          l('site.story.param', { n: position + 1 }),
        );
        const textKey = refTextKey(p.referenceKind);
        const value = p.enumName ?? p.referenceType ?? (textKey ? l(textKey) : p.type) ?? '';
        return { key: label, value: p.optional ? l('site.story.optional', { value }) : value };
      });
      return data(v.name, storyTypeUrl(category, v.name), params, storyLabel(category, v.name) ?? l(`site.story.kind.${category}`), resolveText(v.description, lang));
    }
    case 'luaFunction': {
      const fn = entity as LuaFunction;
      const params = [...fn.params.map((p) => `${p.name}${p.optional ? '?' : ''}`), ...(fn.vararg ? ['...'] : [])];
      const library = model.lua.libraries.find((lib) => lib.stub.items.some((i) => i.kind === 'function' && i.fn.name === fn.name));
      const entry = fn.isEntryPoint ? fn.entryKinds.join(list) || yes : undefined;
      return data(`function ${fn.name}(${params.join(', ')})`, luaFunctionUrl(fn.name), [
        fact('site.rail.library', library ? library.name : l('site.caller.engine')),
        ...(fn.returns.length > 0 ? [fact('site.heading.returns', fn.returns.map((r) => r.type.text).join(list))] : []),
        ...(entry ? [fact('site.rail.entryPoint', entry)] : []),
      ], fn.deprecated ? l('site.lua.deprecated') : undefined, firstParagraph(fn.doc));
    }
    case 'luaClass': {
      const c = entity as LuaClass;
      const members = classMembers(model, c.name).length;
      return data(c.name, luaClassUrl(c.name), [
        ...(c.parent ? [fact('site.rail.parent', c.parent)] : []),
        ...(c.fields.length > 0 ? [fact('site.rail.fields', count(c.fields.length))] : []),
        ...(members > 0 ? [fact('site.rail.members', count(members))] : []),
      ], l('site.subtitle.luaClass'), firstParagraph(c.doc));
    }
    case 'luaLibrary': {
      const name = entity as string;
      const content = libraryContent(model, name);
      const items = content?.items ?? [];
      const functions = items.filter((i) => i.kind === 'function').length;
      const texts = items.flatMap((i) => (i.kind === 'text' ? [i] : []));
      const requires = libraryRequires(texts);
      return data(name, luaLibraryUrl(name), [
        fact('site.rail.functions', count(functions)),
        ...(requires.length > 0 ? [fact('site.rail.requires', requires.join(list))] : []),
      ], l('site.subtitle.luaLibrary'));
    }
    case 'diagnostic': {
      const rule = entity as DiagnosticRule;
      const level = rule.level && rule.level !== 'none' ? l(`site.severity.${rule.level}`) : undefined;
      const status = [level, rule.retired && l('site.diagnostic.retired')].filter(Boolean).join(l('site.sep.facts'));
      return data(rule.id, diagnosticUrl(rule.id), [
        fact('site.diagnostic.name', rule.name),
        fact('site.diagnostic.group', groupName(rule, locals)),
        ...(rule.validationId ? [fact('site.diagnostic.validation', rule.validationId)] : []),
      ], status || undefined, rule.shortDescription ?? rule.fullDescription);
    }
  }
}

/** The body of a `preview.json` route. */
export const previewResponse = (preview: PreviewData): Response =>
  new Response(JSON.stringify(preview), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
