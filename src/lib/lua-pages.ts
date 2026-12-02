/** Queries the generated Lua pages share: which functions get a page, what a class or library lists. */
import { allFunctions, classIndex } from '../loaders/lua';
import type { EntryPoint, LuaFunction, LuaGlobal, LuaTextBlock } from '../loaders/lua-types';
import type { RefKind } from '../model/refs';
import type { SiteModel } from '../model/site-model';
import { docSummary, type IndexRow } from './index-table';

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

/**
 * One part of a library page, in stub order: prose, a section heading, a run of globals the
 * library assigns, or a function.
 */
export type LibraryItem =
  | { kind: 'text'; lines: string[] }
  | { kind: 'heading'; text: string }
  | { kind: 'globals'; globals: LuaGlobal[] }
  | { kind: 'function'; fn: LuaFunction };

/** A library's text blocks, globals and functions in stub order (classes and aliases are left out). */
export function libraryContent(model: SiteModel, name: string): { file: string; items: LibraryItem[]; requires: string[] } | undefined {
  const lib = model.lua.libraries.find((l) => l.name === name);
  if (!lib) return undefined;
  const items: LibraryItem[] = [];
  for (const item of lib.stub.items) {
    if (item.kind === 'function') items.push(item);
    else if (item.kind === 'text') items.push(...textItems(item.lines));
    else if (item.kind === 'global') {
      const last = items.at(-1);
      if (last?.kind === 'globals') last.globals.push(item.g);
      else items.push({ kind: 'globals', globals: [item.g] });
    }
  }
  const blocks = lib.stub.items.flatMap((i) => (i.kind === 'text' ? [i] : []));
  return { file: lib.file, items, requires: libraryRequires(blocks, model.lua.libraries.map((l) => l.name)) };
}

/** A maintainer's note in a stub's head: how the prose got there, how the stubs are organised. */
const MAINTAINER_NOTES = [
  /Hand-maintained;[\s\S]*?does not settle\.\s*/,
  /Declared together because one meta file[\s\S]*?the server's own classification\.\s*/,
];
/** The `Requires:` line; the page's rail says it. */
const REQUIRES = /^\s*Requires:\s*(.+?)\.?\s*$/;

/** Stub text without the notes that address the stub's maintainers. */
export function readerLines(lines: readonly string[]): string[] {
  let text = lines.join('\n');
  for (const note of MAINTAINER_NOTES) text = text.replace(note, '');
  return text.split('\n').filter((l, i, all) => l.trim() !== '' || (i > 0 && i < all.length - 1));
}

/**
 * The parts of one text block: a `## Heading` line or a block of one unpunctuated line
 * (`Globals the library assigns (...)`) is a heading, the rest prose. The `Functions` divider is
 * left out: each function has its own heading.
 */
function textItems(block: string[]): LibraryItem[] {
  const lines = readerLines(block.filter((l) => !REQUIRES.test(l)));
  if (lines.length === 1 && !/[.:!?]$/.test(lines[0].trim())) {
    const text = lines[0].trim();
    return text === 'Functions' ? [] : [{ kind: 'heading', text: text.replace(/^#+\s*/, '') }];
  }
  const items: LibraryItem[] = [];
  let prose: string[] = [];
  const flush = () => {
    if (prose.some((l) => l.trim())) items.push({ kind: 'text', lines: prose });
    prose = [];
  };
  for (const line of lines) {
    const heading = /^#+\s+(.+?)\s*$/.exec(line.trim());
    if (heading) {
      flush();
      items.push({ kind: 'heading', text: heading[1] });
    } else prose.push(line);
  }
  flush();
  return items;
}

/** Library names from a `Requires: A, B.` line in the stub's text blocks, spelled as `names` spells them; none for `nothing`. */
export function libraryRequires(blocks: LuaTextBlock[], names: string[] = []): string[] {
  for (const block of blocks) {
    for (const line of block.lines) {
      const m = REQUIRES.exec(line);
      if (!m) continue;
      const listed = m[1].split(/\s*,\s*/).filter((n) => n && n.toLowerCase() !== 'nothing');
      return listed.map((n) => names.find((x) => x.toLowerCase() === n.toLowerCase()) ?? n);
    }
  }
  return [];
}

/** A stub's stand-in for missing documentation; it tells a reader nothing. */
const UNDOCUMENTED = /^Not documented on the site\b/;

/**
 * A function's or global's doc as the page shows it: without the stand-in for missing
 * documentation, and an edition marker (`=== "Forces of Corruption"`) as a paragraph that opens
 * with the edition.
 */
export function docLines(doc: readonly string[]): string[] {
  const out: string[] = [];
  let edition: string | undefined;
  for (const line of doc) {
    const text = line.trim();
    if (UNDOCUMENTED.test(text)) continue;
    const marker = /^===\s+"(.+)"$/.exec(text);
    if (marker) {
      // A marker with nothing under it is replaced by the next one, or dropped at the end.
      edition = marker[1];
    } else if (edition !== undefined && text) {
      if (out.length > 0) out.push('');
      out.push(`${edition}: ${text}`);
      edition = undefined;
    } else out.push(line);
  }
  return out;
}

export type LuaIndexList = 'functions' | 'classes' | 'libraries';

/**
 * The rows of a Lua index table: functions with their doc summary; classes with their doc summary
 * and member count; libraries with the stub's lead sentence and function count.
 */
export function luaIndexRows(model: SiteModel, list: LuaIndexList): IndexRow[] {
  switch (list) {
    case 'functions':
      return standaloneFunctions(model).map((fn) => ({ name: fn.name, kind: 'luaFunction', description: docSummary(docLines(fn.doc)) }));
    case 'classes':
      return [...classIndex(model.lua).values()].map((c) => ({
        name: c.name,
        kind: 'luaClass',
        description: docSummary(c.doc),
        count: classMembers(model, c.name).length,
      }));
    case 'libraries':
      return model.lua.libraries.map((lib) => {
        const lead = lib.stub.items.find((i) => i.kind === 'text' && !isGeneratorNotice(i.lines));
        return {
          name: lib.name,
          kind: 'luaLibrary',
          description: lead?.kind === 'text' ? docSummary(lead.lines) : undefined,
          count: lib.stub.items.filter((i) => i.kind === 'function').length,
        };
      });
  }
}

/** A stub's generator notice (`GENERATED by ... - do not edit`): tooling text, not documentation. */
function isGeneratorNotice(lines: string[]): boolean {
  const first = lines.find((l) => l.trim() !== '')?.trim() ?? '';
  return /^generated/i.test(first) || /do not edit/i.test(first);
}

/**
 * The host globals per stub file, in `_files.json` order; a file without a global is left out.
 * `intro` is the file's leading text blocks (before its first declaration), separated by a blank line;
 * a leading generator notice is left out.
 */
export function hostGlobals(model: SiteModel): { file: string; intro: string[]; globals: LuaGlobal[] }[] {
  const files: { file: string; intro: string[]; globals: LuaGlobal[] }[] = [];
  for (const stub of model.lua.engine) {
    const globals = stub.items.flatMap((i) => (i.kind === 'global' ? [i.g] : []));
    if (globals.length === 0) continue;
    const lead: string[][] = [];
    for (const item of stub.items) {
      if (item.kind !== 'text') break;
      if (lead.length === 0 && isGeneratorNotice(item.lines)) continue;
      lead.push(readerLines(item.lines));
    }
    files.push({ file: stub.file, intro: lead.flatMap((lines, n) => (n > 0 ? ['', ...lines] : lines)), globals });
  }
  return files;
}

export type EngineList = 'functions' | 'classes' | 'globals' | 'entryPoints';

/** One section of `/lua/engine/`: the list's total and its first `limit` names, with the page holding the full list. */
export type EngineSection = { list: EngineList; kind: RefKind; total: number; names: string[]; href: string };

export function engineOverview(model: SiteModel, limit: number): EngineSection[] {
  const sorted = (names: string[]) => names.sort((a, b) => a.localeCompare(b, 'en'));
  const lists: [EngineList, RefKind, string[], string][] = [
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
