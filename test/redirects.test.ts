import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { luaLibraries, redirects } from '../src/redirects';

const root = join(import.meta.dirname, '..');
const sources = JSON.parse(readFileSync(join(root, 'sources.json'), 'utf8')) as { schema: { tag: string } };
const cachedFiles = join(root, '.cache', 'schema', sources.schema.tag, 'lua', '_files.json');

test('every old Lua library slug maps to its library page', () => {
  for (const name of luaLibraries) {
    expect(redirects[`/techdoc/reference/lua/libraries/${name.toLowerCase()}/`]).toBe(`/lua/libraries/${name}/`);
  }
  const libraryRedirects = Object.keys(redirects).filter((k) => /^\/techdoc\/reference\/lua\/libraries\/.+\/$/.test(k));
  expect(libraryRedirects).toHaveLength(12);
});

test.skipIf(!existsSync(cachedFiles))('the library names are the schema libraries', () => {
  const files = JSON.parse(readFileSync(cachedFiles, 'utf8')) as { libraries: Record<string, string> };
  // The sidebar lists them in this order, which is the `_files.json` order.
  expect([...luaLibraries]).toEqual(Object.keys(files.libraries));
});

test('every redirect is an old /techdoc/ or moved /tools/ or /xml/ URL to a site URL', () => {
  for (const [from, to] of Object.entries(redirects)) {
    expect(from).toMatch(/^\/(techdoc|tools|xml)\/(.*\/)?$/);
    expect(to).toMatch(/^\/(xml|lua|tools)\/.*$/);
    expect(to.endsWith('/')).toBe(true);
  }
});

test('the single-page map editor walkthrough URL leads to the map editor section', () => {
  expect(redirects['/tools/eaw/map_editor/']).toBe('/tools/eaw/map-editor/');
});

test('the single-page 2006 story mode document URL leads to the story mode guide', () => {
  expect(redirects['/xml/story-mode-2006/']).toBe('/xml/story-mode/');
});
