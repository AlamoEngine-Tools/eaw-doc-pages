import { join } from 'node:path';
import { expect, test } from 'vitest';
import { aliasIndex, allFunctions, classIndex, loadLuaApi, parseStub } from '../src/loaders/lua';
import type { LuaStub } from '../src/loaders/lua-types';

const luaDir = join(import.meta.dirname, 'fixtures', 'schema-mini', 'lua');

type Kind = LuaStub['items'][number]['kind'];
/** The first item of a kind, narrowed. */
function only<K extends Kind>(stub: LuaStub, kind: K): Extract<LuaStub['items'][number], { kind: K }> {
  const found = stub.items.filter((i) => i.kind === kind);
  expect(found.length).toBeGreaterThan(0);
  return found[0] as Extract<LuaStub['items'][number], { kind: K }>;
}

const param = (annotation: string) =>
  only(parseStub(`---@param ${annotation}\nfunction F(x) end\n`, 'f.d.lua'), 'function').fn.params[0];

const TIMER = `---@meta

--- Calls \`function\` after the delay.
--- - Galactic and tactical.
---@param time_delay number Seconds to wait.
---@param callback? function Called when the time is up.
---@param payload any
---@return number handle The timer id.
function Register_Timer(callback, time_delay, payload) end
`;

const API_SNIPPET = `---@param player Player
---@param object_type GameObjectType|string
---@aetref XmlObject:GameObjectType
---@return GameObject
function Find_Player_Planet(player, object_type) end
`;

test('function with params, optional, return and doc', () => {
  const stub = parseStub(TIMER, 'pgcommands.d.lua');
  const fn = only(stub, 'function').fn;
  expect(fn.name).toBe('Register_Timer');
  expect(fn.file).toBe('pgcommands.d.lua');
  expect(fn.line).toBe(9);
  expect(fn.args).toEqual(['callback', 'time_delay', 'payload']);
  expect(fn.doc).toEqual(['Calls `function` after the delay.', '- Galactic and tactical.']);
  expect(fn.params.map((p) => [p.name, p.optional, p.type.text, p.doc])).toEqual([
    ['time_delay', false, 'number', 'Seconds to wait.'],
    ['callback', true, 'function', 'Called when the time is up.'],
    ['payload', false, 'any', ''],
  ]);
  expect(fn.returns).toEqual([{ type: { text: 'number', members: ['number'] }, doc: 'handle The timer id.' }]);
  expect(fn.deprecated).toBe(false);
  expect(fn.isEntryPoint).toBe(false);
  expect(stub.items.filter((i) => i.kind === 'text')).toHaveLength(0);
});

test('aetref attaches to the preceding param', () => {
  const fn = only(parseStub(API_SNIPPET, 'api.d.lua'), 'function').fn;
  expect(fn.params[0].aetref).toBeUndefined();
  expect(fn.params[1].aetref).toEqual({ kind: 'XmlObject', target: 'GameObjectType' });
  expect(fn.doc).toEqual([]);
});

test('an aetref without a target has only a kind', () => {
  const fn = only(parseStub('---@param a string\n---@aetref XmlObject\nfunction F(a) end\n', 'f'), 'function').fn;
  expect(fn.params[0].aetref).toEqual({ kind: 'XmlObject' });
});

test('unionTypesSplit', () => {
  expect(param('target GameObject|AITargetLocation').type.members).toEqual(['GameObject', 'AITargetLocation']);
  expect(param('target GameObject|AITargetLocation').type.text).toBe('GameObject|AITargetLocation');
});

test('optional marker and nilable type', () => {
  const p = param('wrapper? any');
  expect(p.optional).toBe(true);
  expect(p.name).toBe('wrapper');
  expect(param('o GameObject|nil').type.members).toEqual(['GameObject', 'nil']);
  expect(param('o GameObject?').type.members).toEqual(['GameObject']);
  expect(param('o (string|number)?').type.members).toEqual(['string', 'number']);
});

test('a fun(...) type is a single member and keeps its spaces', () => {
  const p = param('cb fun(a: number|string, b): boolean The callback.');
  expect(p.type.text).toBe('fun(a: number|string, b): boolean');
  expect(p.type.members).toEqual(['fun(a: number|string, b): boolean']);
  expect(p.doc).toBe('The callback.');
});

test('class with fields and a global of that class', () => {
  const stub = parseStub(
    `--- The \`security\` library

---@class securitylib
---@field crcstate fun(...): any
---@field crc fun(...): any
---@field md5? fun(...): any
securitylib = {}

---@class GameObject: LuaUserVar
GameObject = {}
`,
    'api.d.lua',
  );
  expect(stub.items.map((i) => i.kind)).toEqual(['text', 'class', 'class']);
  const c = only(stub, 'class').c;
  expect(c.name).toBe('securitylib');
  expect(c.line).toBe(3);
  expect(c.fields.map((f) => f.name)).toEqual(['crcstate', 'crc', 'md5']);
  expect(c.fields[0].type.members).toEqual(['fun(...): any']);
  expect(stub.items.some((i) => i.kind === 'global')).toBe(false);
  const g = stub.items[2];
  expect(g.kind === 'class' && g.c.parent).toBe('LuaUserVar');
});

test('a class whose table has another name keeps the class and adds a typed global', () => {
  const stub = parseStub('---@class coroutinelib\ncoroutine = {}\n', 'stdlib.d.lua');
  expect(stub.items.map((i) => i.kind)).toEqual(['class', 'global']);
  expect(only(stub, 'global').g.type.text).toBe('coroutinelib');
});

test('overload and class-shaped callable (FindPlanet = {})', () => {
  const stub = parseStub(
    `--- Finds a planet.
---@param planet_name string
---@aetref XmlObject:GameObjectType
---@return GameObject
---@class FindPlanet
---@overload fun(planet_name: string): GameObject
FindPlanet = {}

---@param task_force TaskForce
---@return GameObject
---@overload fun(task_force: TaskForce): GameObject
---@overload fun(target: AITargetLocation, value: number): GameObject
function FindDeadlyEnemy(task_force) end
`,
    'api.d.lua',
  );
  expect(stub.items.map((i) => i.kind)).toEqual(['function', 'function']);
  const [callable, plain] = stub.items.map((i) => (i.kind === 'function' ? i.fn : undefined));
  expect(callable?.name).toBe('FindPlanet');
  expect(callable?.overloads[0]).toBe('fun(planet_name: string): GameObject');
  expect(callable?.doc).toEqual(['Finds a planet.']);
  expect(callable?.params[0].aetref).toEqual({ kind: 'XmlObject', target: 'GameObjectType' });
  expect(callable?.returns[0].type.text).toBe('GameObject');
  expect(plain?.overloads).toHaveLength(2);
});

test('alias values are unquoted', () => {
  const stub = parseStub(
    '--- Engine ability type identifiers.\n---@alias AbilityType "ABILITY_LURE"|"AREA_EFFECT_HEAL"|"Special A"\n',
    'api.d.lua',
  );
  const a = only(stub, 'alias').a;
  expect(a.name).toBe('AbilityType');
  expect(a.values).toEqual(['ABILITY_LURE', 'AREA_EFFECT_HEAL', 'Special A']);
  expect(a.doc).toEqual(['Engine ability type identifiers.']);
});

test('deprecated, vararg and return_cast are captured', () => {
  const stub = parseStub(
    `--- Not defined by the library.
---@deprecated
---@param wrapper? any
---@vararg any
---@return boolean
---@return_cast wrapper -?
function TestValid(wrapper) end
`,
    'pgbase.d.lua',
  );
  const fn = only(stub, 'function').fn;
  expect(fn.deprecated).toBe(true);
  expect(fn.vararg).toBe('any');
  expect(fn.returnCast).toBe('wrapper -?');
  expect(fn.doc).toEqual(['Not defined by the library.']);
  expect(stub.items.filter((i) => i.kind === 'text')).toHaveLength(0);
});

test('typed global', () => {
  const stub = parseStub('--- The object this script belongs to.\n---@type GameObject\nObject = nil\n', 'globals.d.lua');
  const g = only(stub, 'global').g;
  expect(g).toMatchObject({ name: 'Object', file: 'globals.d.lua', line: 3, doc: ['The object this script belongs to.'] });
  expect(g.type).toEqual({ text: 'GameObject', members: ['GameObject'] });
});

test('free text blocks between items are kept with their line', () => {
  const stub = parseStub(
    `---@meta

-- a plain comment, skipped
--- Section: timers

--- Used by every script.
--- Second line.
---@param a number
function A(a) end

--- trailing note
`,
    'x.d.lua',
  );
  expect(stub.items.map((i) => i.kind)).toEqual(['text', 'function', 'text']);
  const first = only(stub, 'text');
  expect(first).toMatchObject({ file: 'x.d.lua', line: 4, lines: ['Section: timers'] });
  const last = stub.items[2];
  expect(last.kind === 'text' && last.line).toBe(11);
});

test('loadLuaApi maps libraries and entry points on the fixture', async () => {
  const api = await loadLuaApi(luaDir);
  expect(api.engine.map((s) => s.file)).toEqual(['api.d.lua']);
  expect(api.libraries.map((l) => [l.name, l.file, l.stub.file])).toEqual([['PGBase', 'pgbase.d.lua', 'pgbase.d.lua']]);
  expect(api.entryPoints.map((e) => e.name)).toEqual(['Base_Definitions']);
  const fns = allFunctions(api);
  const entry = fns.find((f) => f.name === 'Base_Definitions');
  expect(entry?.isEntryPoint).toBe(true);
  expect(entry?.entryKinds).toEqual(['object', 'story']);
  expect(fns.find((f) => f.name === 'ScriptMessage')?.isEntryPoint).toBe(false);
  expect(fns.find((f) => f.name === 'Dirty_Floor')?.returns[0].type.text).toBe('number');
  expect(classIndex(api).get('Player')?.fields.map((f) => f.name)).toEqual(['name']);
  expect(aliasIndex(api).get('Faction')?.values).toEqual(['EMPIRE', 'REBEL']);
});
