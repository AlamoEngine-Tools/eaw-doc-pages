import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type {
  EntryPoint,
  LuaAlias,
  LuaApi,
  LuaClass,
  LuaFunction,
  LuaLibrary,
  LuaParam,
  LuaReturn,
  LuaStub,
  LuaType,
} from './lua-types';

type Item = LuaStub['items'][number];

/** Splits on `sep` outside parentheses. */
function splitTop(text: string, sep: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of text) {
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    if (ch === sep && depth === 0) {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

/** True when the opening parenthesis at the start closes at the very end. */
function wrapped(s: string): boolean {
  if (!s.startsWith('(')) return false;
  let depth = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '(') depth++;
    else if (s[i] === ')' && --depth === 0) return i === s.length - 1;
  }
  return false;
}

/** Removes a trailing `?` and surrounding parentheses, repeatedly. */
function stripMember(member: string): string {
  let m = member.trim();
  for (;;) {
    let next = m;
    if (next.endsWith('?')) next = next.slice(0, -1).trim();
    else if (wrapped(next)) next = next.slice(1, -1).trim();
    if (next === m) return m;
    m = next;
  }
}

export function luaType(text: string): LuaType {
  const t = text.trim();
  const whole = stripMember(t);
  const members = whole.startsWith('fun(') ? [whole] : splitTop(whole, '|').map(stripMember);
  return { text: t, members: members.filter((m) => m !== '') };
}

/**
 * Reads a type off the front of `s` and returns it with the rest. A type ends at the first space outside
 * parentheses, except that `fun(...)` continues through a `: return type`.
 */
function takeType(s: string): [string, string] {
  const str = s.trim();
  let depth = 0;
  let i = 0;
  for (; i < str.length; i++) {
    const ch = str[i];
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    else if (/\s/.test(ch) && depth === 0) break;
  }
  const head = str.slice(0, i);
  const rest = str.slice(i).trim();
  if (head.startsWith('fun(') && head.endsWith('):')) {
    const [ret, tail] = takeType(rest);
    return [`${head} ${ret}`, tail];
  }
  if (head.startsWith('fun(') && head.endsWith(')') && rest.startsWith(':')) {
    const [ret, tail] = takeType(rest.slice(1));
    return [`${head}: ${ret}`, tail];
  }
  return [head, rest];
}

type Pending = {
  doc: string[];
  docLine: number;
  params: LuaParam[];
  returns: LuaReturn[];
  overloads: string[];
  fields: LuaClass['fields'];
  vararg?: string;
  returnCast?: string;
  deprecated: boolean;
  type?: string;
  cls?: { name: string; parent?: string; line: number };
};

const fresh = (): Pending => ({ doc: [], docLine: 0, params: [], returns: [], overloads: [], fields: [], deprecated: false });

export function parseStub(text: string, file: string): LuaStub {
  const items: Item[] = [];
  let p = fresh();

  const emitClass = () => {
    const c: LuaClass = { name: p.cls!.name, file, line: p.cls!.line, fields: p.fields, doc: p.doc };
    if (p.cls!.parent) c.parent = p.cls!.parent;
    items.push({ kind: 'class', c });
    p = fresh();
  };

  const buildFunction = (name: string, args: string[], line: number): LuaFunction => {
    const fn: LuaFunction = {
      name,
      file,
      line,
      args,
      doc: p.doc,
      params: p.params,
      returns: p.returns,
      overloads: p.overloads,
      deprecated: p.deprecated,
      isEntryPoint: false,
      entryKinds: [],
    };
    if (p.vararg !== undefined) fn.vararg = p.vararg;
    if (p.returnCast !== undefined) fn.returnCast = p.returnCast;
    return fn;
  };

  /** A blank line or the end of the file closes what is pending: a class without a table, else free text. */
  const flush = () => {
    if (p.cls) emitClass();
    else if (p.doc.length) items.push({ kind: 'text', file, line: p.docLine, lines: p.doc });
    p = fresh();
  };

  text.split(/\r?\n/).forEach((raw, idx) => {
    const lineNo = idx + 1;
    const line = raw.trimEnd();

    if (line.startsWith('---@')) {
      const m = /^---@(\w+)\s*(.*)$/.exec(line);
      const tag = m?.[1] ?? '';
      const rest = (m?.[2] ?? '').trim();
      switch (tag) {
        case 'class': {
          const cm = /^([^\s:]+)\s*(?::\s*(\S+))?/.exec(rest);
          if (p.cls) emitClass();
          p.cls = { name: cm?.[1] ?? rest, line: lineNo };
          if (cm?.[2]) p.cls.parent = cm[2];
          break;
        }
        case 'field': {
          const name = rest.split(/\s+/)[0] ?? '';
          const [type, doc] = takeType(rest.slice(name.length));
          p.fields.push({ name: name.replace(/\?$/, ''), type: luaType(type || 'any'), doc });
          break;
        }
        case 'alias': {
          const name = rest.split(/\s+/)[0] ?? '';
          const alias: LuaAlias = {
            name,
            values: splitTop(rest.slice(name.length), '|').map((v) => v.trim().replace(/^"(.*)"$/, '$1')).filter(Boolean),
            doc: p.doc,
          };
          items.push({ kind: 'alias', a: alias });
          p = fresh();
          break;
        }
        case 'param': {
          const rawName = rest.split(/\s+/)[0] ?? '';
          const [type, doc] = takeType(rest.slice(rawName.length));
          p.params.push({ name: rawName.replace(/\?$/, ''), optional: rawName.endsWith('?'), type: luaType(type || 'any'), doc });
          break;
        }
        case 'vararg':
          p.vararg = rest;
          break;
        case 'return': {
          const [type, doc] = takeType(rest);
          p.returns.push({ type: luaType(type), doc });
          break;
        }
        case 'return_cast':
          p.returnCast = rest;
          break;
        case 'overload':
          p.overloads.push(rest);
          break;
        case 'aetref': {
          const last = p.params[p.params.length - 1];
          if (last) {
            const [kind, ...target] = rest.split(':');
            last.aetref = target.length ? { kind: kind.trim(), target: target.join(':').trim() } : { kind: kind.trim() };
          }
          break;
        }
        case 'deprecated':
          p.deprecated = true;
          break;
        case 'type':
          p.type = rest;
          break;
        default:
          break; // `---@meta` and any annotation the stubs do not use: swallowed, never doc text
      }
      return;
    }
    if (line.startsWith('---')) {
      if (!p.doc.length) p.docLine = lineNo;
      p.doc.push(line.slice(3).trim());
      return;
    }
    if (line.startsWith('--')) return; // a plain comment, not documentation

    const fm = /^function\s+([A-Za-z_][\w.:]*)\s*\(([^)]*)\)\s*end\s*$/.exec(line);
    if (fm) {
      if (p.cls) emitClass();
      items.push({ kind: 'function', fn: buildFunction(fm[1], fm[2].split(',').map((x) => x.trim()).filter(Boolean), lineNo) });
      p = fresh();
      return;
    }
    const gm = /^([A-Za-z_]\w*)\s*=\s*(nil|\{\})\s*$/.exec(line);
    if (gm) {
      const [, name, value] = gm;
      if (p.cls?.name === name && value === '{}') {
        if (p.overloads.length || p.params.length || p.returns.length) {
          // a callable class table: the global is a function that also has a class of that name
          items.push({ kind: 'function', fn: buildFunction(name, p.params.map((x) => x.name), lineNo) });
          p = fresh();
        } else emitClass();
        return;
      }
      const type = p.type ?? p.cls?.name ?? 'any';
      if (p.cls) emitClass();
      items.push({ kind: 'global', g: { name, file, line: lineNo, type: luaType(type), doc: p.doc } });
      p = fresh();
      return;
    }
    if (!line.trim()) flush();
  });
  flush();
  return { file, items };
}

export async function loadLuaApi(luaDir: string): Promise<LuaApi> {
  const manifest = JSON.parse(await readFile(join(luaDir, '_files.json'), 'utf8')) as {
    files: string[];
    libraries: Record<string, string>;
    entryPoints: string;
  };
  const entryPoints = (JSON.parse(await readFile(join(luaDir, manifest.entryPoints), 'utf8')) as { entryPoints: EntryPoint[] })
    .entryPoints;
  const byName = new Map(entryPoints.map((e) => [e.name, e]));
  const stubs = new Map<string, LuaStub>();
  for (const file of manifest.files) {
    const stub = parseStub(await readFile(join(luaDir, file), 'utf8'), file);
    for (const item of stub.items) {
      if (item.kind !== 'function') continue;
      const entry = byName.get(item.fn.name);
      if (entry) {
        item.fn.isEntryPoint = true;
        item.fn.entryKinds = [...entry.kinds];
      }
    }
    stubs.set(file, stub);
  }
  const libraryFiles = new Set(Object.values(manifest.libraries));
  const libraries: LuaLibrary[] = Object.entries(manifest.libraries).map(([name, file]) => {
    const stub = stubs.get(file);
    if (!stub) throw new Error(`lua/_files.json: library ${name} names ${file}, which is not listed in "files"`);
    return { name, file, stub };
  });
  const engine = manifest.files.filter((f) => !libraryFiles.has(f)).map((f) => stubs.get(f)!);
  return { engine, libraries, entryPoints };
}

function itemsOf(api: LuaApi): Item[] {
  return [...api.engine, ...api.libraries.map((l) => l.stub)].flatMap((s) => s.items);
}

export function allFunctions(api: LuaApi): LuaFunction[] {
  return itemsOf(api).flatMap((i) => (i.kind === 'function' ? [i.fn] : []));
}

export function classIndex(api: LuaApi): Map<string, LuaClass> {
  return new Map(itemsOf(api).flatMap((i) => (i.kind === 'class' ? [[i.c.name, i.c] as const] : [])));
}

export function aliasIndex(api: LuaApi): Map<string, LuaAlias> {
  return new Map(itemsOf(api).flatMap((i) => (i.kind === 'alias' ? [[i.a.name, i.a] as const] : [])));
}
