/** Queries the generated Lua pages share: which functions get a page, what a class or library lists. */
import type { IndexGroup } from '../components/IndexSheet.astro';
import { allFunctions, classIndex } from '../loaders/lua';
import type { EntryPoint, LuaFunction, LuaStub, LuaTextBlock } from '../loaders/lua-types';
import type { SiteModel } from '../model/site-model';
import { byInitial } from './xml-pages';

/** Every function of the API once (the last definition wins, as in the `luaFunctions` collection) without a dot in its name. */
export function standaloneFunctions(model: SiteModel): LuaFunction[] {
  const byName = new Map<string, LuaFunction>();
  for (const fn of allFunctions(model.lua)) byName.set(fn.name, fn);
  return [...byName.values()].filter((fn) => !fn.name.includes('.'));
}

/** The functions named `<className>.<Member>`, in stub order. */
export function classMembers(model: SiteModel, className: string): LuaFunction[] {
  const byName = new Map<string, LuaFunction>();
  for (const fn of allFunctions(model.lua)) {
    if (fn.name.startsWith(`${className}.`)) byName.set(fn.name, fn);
  }
  return [...byName.values()];
}

export type LibraryItem = Extract<LuaStub['items'][number], { kind: 'text' | 'function' }>;

/** A library's text blocks and functions in stub order (classes, globals and aliases are left out). */
export function libraryContent(model: SiteModel, name: string): { file: string; items: LibraryItem[] } | undefined {
  const lib = model.lua.libraries.find((l) => l.name === name);
  if (!lib) return undefined;
  return { file: lib.file, items: lib.stub.items.filter((i): i is LibraryItem => i.kind === 'text' || i.kind === 'function') };
}

/** Library names from a `Requires: A, B.` line in the stub's text blocks. */
export function libraryRequires(blocks: LuaTextBlock[]): string[] {
  for (const block of blocks) {
    for (const line of block.lines) {
      const m = /^\s*Requires:\s*(.+?)\.?\s*$/.exec(line);
      if (m) return m[1].split(/\s*,\s*/).filter(Boolean);
    }
  }
  return [];
}

export type LuaIndexList = 'functions' | 'classes' | 'libraries';

/** The chip groups of a Lua index page: by first letter for functions, and for the other lists only when long. */
export function luaIndexGroups(model: SiteModel, list: LuaIndexList): IndexGroup[] {
  const kind = { functions: 'luaFunction', classes: 'luaClass', libraries: 'luaLibrary' }[list] as IndexGroup['kind'];
  const names = {
    functions: () => standaloneFunctions(model).map((f) => f.name),
    classes: () => [...classIndex(model.lua).keys()],
    libraries: () => model.lua.libraries.map((l) => l.name),
  }[list]().sort((a, b) => a.localeCompare(b, 'en'));
  if (list !== 'functions' && names.length <= 40) return [{ kind, names }];
  return byInitial(names, (n) => n).map((l) => ({
    kind,
    names: l.items,
    label: l.initial,
    id: l.initial === '#' ? 'other' : l.initial,
  }));
}

/** Entry points grouped by caller: the engine first, then libraries; each group in file order. */
export function groupEntryPoints(entries: EntryPoint[]): { caller: EntryPoint['caller']; entries: EntryPoint[] }[] {
  return (['engine', 'library'] as const)
    .map((caller) => ({ caller, entries: entries.filter((e) => e.caller === caller) }))
    .filter((g) => g.entries.length > 0);
}
