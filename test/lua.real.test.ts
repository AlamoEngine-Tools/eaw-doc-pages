import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { allFunctions, loadLuaApi, parseStub } from '../src/loaders/lua';

describe.skipIf(!process.env.SCHEMA_DIR)('the real Lua stubs', () => {
  const luaDir = join(process.env.SCHEMA_DIR ?? '', 'lua');

  test('every stub parses and every ---@param lands on a function', async () => {
    const files = (await readdir(luaDir)).filter((f) => f.endsWith('.d.lua'));
    let paramLines = 0;
    let paramsParsed = 0;
    let functions = 0;
    for (const file of files) {
      const text = await readFile(join(luaDir, file), 'utf8');
      paramLines += text.split(/\r?\n/).filter((l) => l.startsWith('---@param ')).length;
      const stub = parseStub(text, file);
      for (const item of stub.items) {
        if (item.kind === 'function') {
          functions++;
          paramsParsed += item.fn.params.length;
          expect(item.fn.name).not.toBe('');
        } else if (item.kind === 'global') expect(item.g.name).not.toBe('');
        else if (item.kind === 'class') expect(item.c.name).not.toBe('');
        else if (item.kind === 'alias') expect(item.a.name).not.toBe('');
      }
    }
    expect(functions).toBeGreaterThanOrEqual(400);
    expect(paramsParsed).toBe(paramLines);
  });

  test('loadLuaApi reads the manifest and flags entry points', async () => {
    const api = await loadLuaApi(luaDir);
    expect(api.libraries.length).toBeGreaterThan(0);
    expect(allFunctions(api).length).toBeGreaterThanOrEqual(400);
    for (const fn of allFunctions(api)) expect(fn.isEntryPoint).toBe(fn.entryKinds.length > 0);
  });
});
