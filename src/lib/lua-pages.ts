/** Queries the generated Lua pages share: which functions get a page, what a class or library lists. */
import type { IndexGroup } from '../components/IndexSheet.astro';
import { allFunctions, classIndex } from '../loaders/lua';
import type { EntryPoint, LuaFunction, LuaGlobal, LuaStub, LuaTextBlock } from '../loaders/lua-types';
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

/**
 * The host globals per stub file, in `_files.json` order; a file without a global is left out.
 * `intro` is the file's leading text blocks (before its first declaration), separated by a blank line.
 */
export function hostGlobals(model: SiteModel): { file: string; intro: string[]; globals: LuaGlobal[] }[] {
  const files: { file: string; intro: string[]; globals: LuaGlobal[] }[] = [];
  for (const stub of model.lua.engine) {
    const globals = stub.items.flatMap((i) => (i.kind === 'global' ? [i.g] : []));
    if (globals.length === 0) continue;
    const lead: string[][] = [];
    for (const item of stub.items) {
      if (item.kind !== 'text') break;
      lead.push(item.lines);
    }
    files.push({ file: stub.file, intro: lead.flatMap((lines, n) => (n > 0 ? ['', ...lines] : lines)), globals });
  }
  return files;
}

export type EngineList = 'functions' | 'classes' | 'globals' | 'entryPoints';

/** One section of `/lua/engine/`: the list's total and its first `limit` names, with the page holding the full list. */
export type EngineSection = { list: EngineList; kind: IndexGroup['kind']; total: number; names: string[]; href: string };

export function engineOverview(model: SiteModel, limit: number): EngineSection[] {
  const sorted = (names: string[]) => names.sort((a, b) => a.localeCompare(b, 'en'));
  const lists: [EngineList, IndexGroup['kind'], string[], string][] = [
    ['functions', 'luaFunction', sorted(standaloneFunctions(model).map((f) => f.name)), '/lua/functions/'],
    ['classes', 'luaClass', sorted([...classIndex(model.lua).keys()]), '/lua/classes/'],
    ['globals', 'luaGlobal', hostGlobals(model).flatMap((f) => f.globals.map((g) => g.name)), '/lua/globals/'],
    ['entryPoints', 'luaEntryPoint', model.lua.entryPoints.map((e) => e.name), '/lua/entry-points/'],
  ];
  return lists.map(([list, kind, names, href]) => ({ list, kind, total: names.length, names: names.slice(0, limit), href }));
}

/** Entry points grouped by caller: the engine first, then libraries; each group in file order. */
export function groupEntryPoints(entries: EntryPoint[]): { caller: EntryPoint['caller']; entries: EntryPoint[] }[] {
  return (['engine', 'library'] as const)
    .map((caller) => ({ caller, entries: entries.filter((e) => e.caller === caller) }))
    .filter((g) => g.entries.length > 0);
}
