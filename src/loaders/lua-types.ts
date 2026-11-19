/** A Lua type as the stubs spell it; `members` is `text` split on `|` (a `fun(...)` type is one member). */
export type LuaType = { text: string; members: string[] };

export type LuaParam = {
  name: string;
  optional: boolean;
  type: LuaType;
  doc: string;
  aetref?: { kind: string; target?: string };
};

export type LuaReturn = { type: LuaType; doc: string };

export type LuaFunction = {
  name: string;
  file: string;
  line: number;
  args: string[];
  doc: string[];
  params: LuaParam[];
  vararg?: string;
  returns: LuaReturn[];
  overloads: string[];
  deprecated: boolean;
  returnCast?: string;
  isEntryPoint: boolean;
  entryKinds: string[];
};

export type LuaGlobal = { name: string; file: string; line: number; type: LuaType; doc: string[] };

export type LuaClass = {
  name: string;
  file: string;
  line: number;
  parent?: string;
  fields: { name: string; type: LuaType; doc: string }[];
  doc: string[];
};

export type LuaAlias = { name: string; values: string[]; doc: string[] };

export type LuaTextBlock = { file: string; line: number; lines: string[] };

export type LuaStub = {
  file: string;
  items: (
    | ({ kind: 'text' } & LuaTextBlock)
    | { kind: 'function'; fn: LuaFunction }
    | { kind: 'global'; g: LuaGlobal }
    | { kind: 'class'; c: LuaClass }
    | { kind: 'alias'; a: LuaAlias }
  )[];
};

export type LuaLibrary = { name: string; file: string; stub: LuaStub };

export type EntryPoint = {
  name: string;
  caller: 'engine' | 'library';
  libraries?: string[];
  kinds: string[];
  description: string;
};

export type LuaApi = {
  /** api, stdlib, globals ... in `_files.json` order (every listed file that is not a library). */
  engine: LuaStub[];
  libraries: LuaLibrary[];
  entryPoints: EntryPoint[];
};
