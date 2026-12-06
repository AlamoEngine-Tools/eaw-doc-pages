import { allFunctions } from '../loaders/lua';
import type { LuaType } from '../loaders/lua-types';
import { groupRules, matchElementToType } from '../loaders/sarif';
import {
  diagnosticGroupUrl,
  diagnosticUrl,
  editorCommandUrl,
  editorSettingUrl,
  enumUrl,
  fileAnchor,
  kindUrl,
  referenceTypeUrl,
  luaClassUrl,
  luaEntryPointUrl,
  luaFunctionUrl,
  luaGlobalUrl,
  luaLibraryUrl,
  storyEventUrl,
  storyRewardUrl,
  tagUrl,
  typeUrl,
  type SiteModel,
} from './site-model';

export type RefKind =
  | 'xmlType'
  | 'xmlTag'
  | 'xmlEnum'
  | 'xmlReference'
  | 'xmlKind'
  | 'xmlFile'
  | 'storyEvent'
  | 'storyReward'
  | 'luaFunction'
  | 'luaClass'
  | 'luaAlias'
  | 'luaGlobal'
  | 'luaEntryPoint'
  | 'luaLibrary'
  | 'diagnostic'
  | 'editorCommand'
  | 'editorSetting';

export type RefSource = { file: string; line?: number; context: string };
export type UnresolvedRef = { kind: RefKind; name: string; source: RefSource };

export type RefIndex = {
  /** URL per kind and name; xmlTag keys are lower-cased. */
  maps: Record<RefKind, Map<string, string>>;
  /** Every reference in the sources that resolves to nothing, computed once by `buildRefIndex`. */
  unresolved: UnresolvedRef[];
  warn: (message: string) => void;
};

export type SchemaRefInput = { referenceKind?: string; referenceType?: string; enumName?: string };
/**
 * A page reference, a catalogue key for a reference kind with no page (`site.refText.*`), or the
 * raw `referenceKind` as written in the schema when the site does not know it.
 */
export type SchemaRefResult = { kind: RefKind; name: string } | { textKey: string } | { raw: string };

const KINDS: RefKind[] = [
  'xmlType', 'xmlTag', 'xmlEnum', 'xmlReference', 'xmlKind', 'xmlFile',
  'storyEvent', 'storyReward',
  'luaFunction', 'luaClass', 'luaAlias', 'luaGlobal', 'luaEntryPoint', 'luaLibrary', 'diagnostic',
  'editorCommand', 'editorSetting',
];

/** Catalogue keys describing reference kinds that have no page of their own, keyed lower-case. */
const KIND_TEXT: Record<string, string> = {
  texturefile: 'site.refText.textureFile',
  modelfile: 'site.refText.modelFile',
  audiofile: 'site.refText.audioFile',
  mapfile: 'site.refText.mapFile',
  bonename: 'site.refText.boneName',
  localisationkey: 'site.refText.localisationKey',
  workspacefile: 'site.refText.workspaceFile',
  unknown: 'site.refText.unknown',
};

/** The catalogue key describing a `referenceKind` with no page (`textureFile` -> `site.refText.textureFile`), else undefined. */
export const refTextKey = (referenceKind: string | undefined): string | undefined => {
  const lower = referenceKind?.toLowerCase();
  return lower && Object.hasOwn(KIND_TEXT, lower) ? KIND_TEXT[lower] : undefined;
};

/** The suppression wildcard of a diagnostic group: `aetswg-004-*` for group 4. */
export const groupWildcard = (groupNumber: number) => `aetswg-${String(groupNumber).padStart(3, '0')}-*`;

const keyOf = (kind: RefKind, name: string) => (kind === 'xmlTag' ? name.toLowerCase() : name);

export function buildRefIndex(model: SiteModel, warn: (message: string) => void = () => {}): RefIndex {
  const maps = Object.fromEntries(KINDS.map((k) => [k, new Map<string, string>()])) as RefIndex['maps'];

  for (const t of model.xml.types) maps.xmlType.set(t.typeName, typeUrl(t.typeName));
  for (const g of model.tagGroups) maps.xmlTag.set(g.key, tagUrl(g));
  for (const e of model.xml.enums) maps.xmlEnum.set(e.name, enumUrl(e.name));
  // The types of a story plot's events and rewards have a page each.
  const valuesOf = (name: string) => model.xml.enums.find((e) => e.name === name)?.values ?? [];
  for (const v of valuesOf('StoryEventType')) maps.storyEvent.set(v.name, storyEventUrl(v.name));
  for (const v of valuesOf('StoryRewardType')) maps.storyReward.set(v.name, storyRewardUrl(v.name));
  for (const r of model.xml.references) maps.xmlReference.set(r.name, referenceTypeUrl(r.name));
  for (const k of model.xml.kinds) maps.xmlKind.set(k.kind, kindUrl(k.kind));
  for (const m of model.xml.metafiles) maps.xmlFile.set(m.path, fileAnchor(m.path));
  for (const d of model.xml.scannedDirectories) maps.xmlFile.set(d.path, fileAnchor(d.path));
  for (const f of allFunctions(model.lua)) maps.luaFunction.set(f.name, luaFunctionUrl(f.name));
  for (const lib of model.lua.libraries) maps.luaLibrary.set(lib.name, luaLibraryUrl(lib.name));
  for (const stub of [...model.lua.engine, ...model.lua.libraries.map((l) => l.stub)]) {
    for (const item of stub.items) {
      if (item.kind === 'class') maps.luaClass.set(item.c.name, luaClassUrl(item.c.name));
      // `/lua/globals/` lists the engine stubs' globals only; a library global has no row there.
      else if (item.kind === 'global' && model.lua.engine.includes(stub)) maps.luaGlobal.set(item.g.name, luaGlobalUrl(item.g.name));
      else if (item.kind === 'alias') {
        // An alias has no page of its own; it links to the XML enum it derives from.
        const url = maps.xmlEnum.get(item.a.name);
        if (url) maps.luaAlias.set(item.a.name, url);
      }
    }
  }
  for (const e of model.lua.entryPoints) maps.luaEntryPoint.set(e.name, luaEntryPointUrl(e.name));
  for (const r of model.diagnostics) maps.diagnostic.set(r.id, diagnosticUrl(r.id));
  // A group wildcard as a directive writes it (`aetswg-004-*`) names the group's page.
  for (const g of groupRules(model.diagnostics)) maps.diagnostic.set(groupWildcard(g.groupNumber), diagnosticGroupUrl(g));
  for (const c of model.extension?.commands ?? []) {
    const url = editorCommandUrl(c.id);
    maps.editorCommand.set(c.id, url);
    // A manual names a command by what the palette shows, with or without its category.
    maps.editorCommand.set(c.title, url);
    if (c.category) maps.editorCommand.set(`${c.category}: ${c.title}`, url);
  }
  for (const s of model.extension?.settings ?? []) maps.editorSetting.set(s.id, editorSettingUrl(s.id));

  const index: RefIndex = { maps, unresolved: [], warn };
  index.unresolved = collectUnresolved(model, index);
  return index;
}

export function resolveRef(index: RefIndex, kind: RefKind, name: string): string | undefined {
  return index.maps[kind].get(keyOf(kind, name));
}

function classify(index: RefIndex, ref: SchemaRefInput, warn?: (m: string) => void): SchemaRefResult {
  const kind = ref.referenceKind;
  const lower = kind?.toLowerCase();
  if (lower === 'xmlobject') {
    const name = ref.referenceType ?? '';
    if (index.maps.xmlType.has(name)) return { kind: 'xmlType', name };
    if (index.maps.xmlKind.has(name)) return { kind: 'xmlKind', name };
    // A story name (StoryFlag), declared in references.yaml.
    if (index.maps.xmlReference.has(name)) return { kind: 'xmlReference', name };
    return { kind: 'xmlType', name };
  }
  if (lower === 'enum') return { kind: 'xmlEnum', name: ref.enumName ?? '' };
  if (lower && Object.hasOwn(KIND_TEXT, lower)) return { textKey: KIND_TEXT[lower] };
  if (kind) {
    warn?.(`unknown referenceKind '${kind}'`);
    return { raw: kind };
  }
  return { textKey: KIND_TEXT.unknown };
}

export function resolveSchemaRef(index: RefIndex, ref: SchemaRefInput): SchemaRefResult {
  return classify(index, ref, index.warn);
}

export function resolveLuaType(index: RefIndex, type: LuaType): { member: string; url?: string }[] {
  return type.members.map((member) => {
    const url = resolveRef(index, 'luaClass', member) ?? resolveRef(index, 'luaAlias', member);
    return url ? { member, url } : { member };
  });
}

function collectUnresolved(model: SiteModel, index: RefIndex): UnresolvedRef[] {
  const found = new Map<string, UnresolvedRef>();
  const check = (kind: RefKind, name: string, source: RefSource) => {
    if (!name || resolveRef(index, kind, name)) return;
    found.set(`${kind}\0${name}\0${source.file}\0${source.line ?? ''}`, { kind, name, source });
  };
  const checkSchema = (ref: SchemaRefInput, source: RefSource) => {
    const r = classify(index, ref);
    if ('kind' in r) check(r.kind, r.name, source);
  };

  // A tag file whose stem is not a type (`StoryPlotManifest`): its tags' Owner link resolves to nothing.
  for (const f of model.xml.tagFiles) check('xmlType', f.typeName, { file: f.file, context: f.typeName });

  for (const g of model.tagGroups) {
    for (const o of g.owners) {
      const where = `${o.typeName}.${o.spelling}`;
      const source = { file: o.file, line: o.line || undefined, context: where };
      checkSchema(o.entry, source);
      for (const slot of o.entry.slots ?? []) checkSchema(slot, { ...source, context: `${where} slot ${slot.label}` });
    }
  }

  for (const fn of allFunctions(model.lua)) {
    for (const p of fn.params) {
      if (!p.aetref?.target) continue;
      const source = { file: fn.file, line: fn.line, context: `${fn.name} parameter ${p.name}` };
      const kind = p.aetref.kind.toLowerCase();
      if (kind === 'xmlobject') {
        checkSchema({ referenceKind: 'xmlObject', referenceType: p.aetref.target }, source);
      } else if (kind === 'enum') {
        check('xmlEnum', p.aetref.target, source);
      }
    }
  }

  const typeNames = model.xml.types.map((t) => t.typeName);
  for (const rule of model.diagnostics) {
    const source = { file: 'diagnostics', context: `rule ${rule.id}` };
    for (const tag of rule.tags) check('xmlTag', tag, source);
    for (const element of rule.elements) check('xmlType', matchElementToType(element, typeNames) ?? element, source);
  }

  return [...found.values()].sort(
    (a, b) => a.source.file.localeCompare(b.source.file, 'en') || (a.source.line ?? 0) - (b.source.line ?? 0),
  );
}
