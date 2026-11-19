/** Queries the generated XML pages share: who references what, and where a source line lives. */
import { allFunctions } from '../loaders/lua';
import type { DiagnosticRule } from '../loaders/sarif';
import { matchElementToType } from '../loaders/sarif';
import type { TagRef } from '../loaders/xml';
import type { KindEntry, MetafileEntry, TagEntry } from '../loaders/xml-types';
import { resolveRef, resolveSchemaRef, type RefIndex, type RefKind, type RefSource, type SchemaRefInput } from '../model/refs';
import { SCHEMA_REPOSITORY, type SiteModel } from '../model/site-model';
import type { IndexRow } from './index-table';
import { resolveText } from './text';

const byEn = (a: string, b: string) => a.localeCompare(b, 'en');

/** Tag references grouped by owning type, both levels sorted. */
export function groupByOwner(refs: TagRef[]): { typeName: string; tags: string[] }[] {
  const groups = new Map<string, Set<string>>();
  for (const r of refs) {
    const tags = groups.get(r.typeName) ?? new Set<string>();
    tags.add(r.tag);
    groups.set(r.typeName, tags);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => byEn(a, b))
    .map(([typeName, tags]) => ({ typeName, tags: [...tags].sort(byEn) }));
}

/** Names of Lua functions with a parameter annotated `@aetref <kind>:<target>` (kind compared case-insensitively). */
export function luaFunctionsTargeting(model: SiteModel, kind: 'XmlObject' | 'Enum', target: string): string[] {
  const k = kind.toLowerCase();
  const names = allFunctions(model.lua)
    .filter((fn) => fn.params.some((p) => p.aetref?.kind.toLowerCase() === k && p.aetref.target === target))
    .map((fn) => fn.name);
  return [...new Set(names)].sort(byEn);
}

/**
 * Names of Lua functions with a parameter or return typed with the alias, as one member of a
 * union or optional type (`LuaType.members`: `AbilityType|nil`, `AbilityType?`).
 */
export function luaFunctionsTypedWith(model: SiteModel, aliasName: string): string[] {
  const names = allFunctions(model.lua)
    .filter((fn) => [...fn.params, ...fn.returns].some((p) => p.type.members.includes(aliasName)))
    .map((fn) => fn.name);
  return [...new Set(names)].sort(byEn);
}

/** Sorted union of name lists, without duplicates. */
export const mergeNames = (...lists: string[][]): string[] => [...new Set(lists.flat())].sort(byEn);

/** Rules whose `elements` name the type (engine spelling mapped by `matchElementToType`). */
export function diagnosticsForType(model: SiteModel, typeName: string): DiagnosticRule[] {
  const typeNames = model.xml.types.map((t) => t.typeName);
  return model.diagnostics.filter((d) => d.elements.some((e) => matchElementToType(e, typeNames) === typeName));
}

export function tagsOfType(model: SiteModel, typeName: string): TagEntry[] {
  return model.xml.tagFiles.find((f) => f.typeName === typeName)?.tags ?? [];
}

/**
 * Kinds whose predicate reads tags of the type: a `flags` or `memberOf` tag the type declares,
 * or `behaviors` when the type declares a `Behavior` tag.
 */
export function kindsForType(model: SiteModel, typeName: string): KindEntry[] {
  const own = new Set(tagsOfType(model, typeName).map((t) => t.tag.toLowerCase()));
  return model.xml.kinds.filter(
    (k) =>
      [...(k.flags ?? []), ...(k.memberOf ?? [])].some((tag) => own.has(tag.toLowerCase())) ||
      ((k.behaviors?.length ?? 0) > 0 && own.has('behavior')),
  );
}

export function metafilesForType(model: SiteModel, typeName: string): MetafileEntry[] {
  return model.xml.metafiles.filter((m) => m.types?.includes(typeName));
}

/** The last path segment (`data/xml/gameobjectfiles.xml` -> `gameobjectfiles.xml`). */
export function baseName(path: string): string {
  const trimmed = path.replace(/\/+$/, '');
  return trimmed.slice(trimmed.lastIndexOf('/') + 1) || path;
}

/**
 * A reference source's path in the schema repository: Lua stubs live under `lua/`, everything
 * else the loaders read under `eaw/`. The catalogue pseudo-file `diagnostics` has none.
 */
export function schemaRepoPath(file: string): string | undefined {
  if (file === 'diagnostics') return undefined;
  return file.endsWith('.lua') ? `lua/${file}` : `eaw/${file}`;
}

/** GitHub link to a reference source at the pinned tag, with a line anchor when known. */
export function sourceHref(tag: string, source: RefSource): string | undefined {
  const path = schemaRepoPath(source.file);
  if (!path) return undefined;
  return `https://github.com/${SCHEMA_REPOSITORY}/blob/${tag}/${path}${source.line ? `#L${source.line}` : ''}`;
}

/** GitHub link to the schema tree at the pinned tag. */
export const schemaTreeUrl = (tag: string) => `https://github.com/${SCHEMA_REPOSITORY}/tree/${tag}`;

/** Throws when two route params differ only by case (they would share a directory on Windows and macOS). */
export function assertCaseUnique(params: string[], what: string): void {
  const seen = new Map<string, string>();
  for (const p of params) {
    const key = p.toLowerCase();
    const prior = seen.get(key);
    if (prior !== undefined) throw new Error(`${what}: paths '${prior}' and '${p}' differ only by case`);
    seen.set(key, p);
  }
}

/**
 * The section anchor of each owner on a tag page: the type name, and `<Type>-<n>` from the second
 * owner of the same type on (two spellings of one name in one tag file).
 */
export function ownerAnchors(owners: { typeName: string }[]): string[] {
  const seen = new Map<string, number>();
  return owners.map((o) => {
    const n = (seen.get(o.typeName) ?? 0) + 1;
    seen.set(o.typeName, n);
    return n === 1 ? o.typeName : `${o.typeName}-${n}`;
  });
}

const COMPLETES: RefKind[] = ['xmlEnum', 'xmlSet', 'xmlType', 'xmlKind'];

/** A tag entry's value target: the input `SchemaTarget` renders, its resolution, and whether the editor completes it. */
export function tagTarget(index: RefIndex, entry: TagEntry) {
  const input: SchemaRefInput | undefined = entry.referenceKind
    ? entry
    : entry.enumName
      ? { referenceKind: 'enum', enumName: entry.enumName }
      : undefined;
  const target = input ? resolveSchemaRef(index, input) : undefined;
  const completes =
    !!target && 'kind' in target && COMPLETES.includes(target.kind) && !!resolveRef(index, target.kind, target.name);
  return { input, target, completes };
}

/**
 * The rules that check a tag entry: those with its `validationOverride.validationId` first,
 * then the cross-tag rules whose `tags` name it (`key` is the lower-case tag name).
 */
export function tagDiagnostics(
  model: SiteModel,
  entry: TagEntry,
  key: string,
): { validating: DiagnosticRule[]; crossTag: DiagnosticRule[] } {
  const id = entry.validationOverride?.validationId;
  const validating = id ? model.diagnostics.filter((d) => d.validationId === id) : [];
  const crossTag = model.diagnostics.filter((d) => !validating.includes(d) && d.tags.some((tag) => tag.toLowerCase() === key));
  return { validating, crossTag };
}

export type XmlIndexList = 'types' | 'enums' | 'sets' | 'kinds';

/** The rows of an XML index table: name, schema description and the list's count (tags or values; none for kinds). */
export function xmlIndexRows(model: SiteModel, list: XmlIndexList, lang: string): IndexRow[] {
  switch (list) {
    case 'types':
      return model.xml.types.map((x) => ({
        name: x.typeName,
        kind: 'xmlType',
        description: resolveText(x.description, lang),
        count: tagsOfType(model, x.typeName).length,
      }));
    case 'enums':
      return model.xml.enums.map((x) => ({ name: x.name, kind: 'xmlEnum', description: resolveText(x.description, lang), count: x.values?.length ?? 0 }));
    case 'sets':
      return model.xml.sets.map((x) => ({ name: x.name, kind: 'xmlSet', description: resolveText(x.description, lang), count: x.values.length }));
    case 'kinds':
      return model.xml.kinds.map((x) => ({ name: x.kind, kind: 'xmlKind', description: resolveText(x.description, lang) }));
  }
}

/** The rows of the tag index: canonical name, the first owner's description, and the number of owning types. */
export function tagIndexRows(model: SiteModel, lang: string): IndexRow[] {
  return model.tagGroups.map((g) => ({
    name: g.canonical,
    kind: 'xmlTag',
    description: g.owners.map((o) => resolveText(o.entry.description, lang)).find(Boolean),
    count: g.owners.length,
  }));
}
