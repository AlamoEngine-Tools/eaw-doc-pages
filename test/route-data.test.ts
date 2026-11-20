import { describe, expect, test } from 'vitest';
import { breadcrumbJsonLd, breadcrumbs, isProductSubpage, productHead, sectionPagination } from '../src/route-data';

describe('breadcrumbs', () => {
  const link = (label: string, href: string) => ({ type: 'link', label, href, isCurrent: false, badge: undefined, attrs: {} });
  const group = (label: string, entries: unknown[]) => ({ type: 'group', label, entries, collapsed: false, badge: undefined });
  const sidebar = [
    link('Home', '/'),
    group('XML', [link('Overview', '/xml/'), link('Tags', '/xml/tags/')]),
    group('Lua', [link('Overview', '/lua/'), group('Concepts', [link('Script Lifecycle', '/lua/script-lifecycle/')])]),
  ] as unknown as Parameters<typeof breadcrumbs>[0];

  test('a generated page gets home, each named parent, then itself', () => {
    expect(breadcrumbs(sidebar, '/xml/tags/Max_Game_Speed/', 'Max_Game_Speed')).toEqual([
      { name: 'Home', path: '/' },
      { name: 'XML', path: '/xml/' },
      { name: 'Tags', path: '/xml/tags/' },
      { name: 'Max_Game_Speed', path: '/xml/tags/Max_Game_Speed/' },
    ]);
  });

  test('parents the sidebar does not name are left out; the home page has no trail', () => {
    expect(breadcrumbs(sidebar, '/lua/functions/FindPlanet', 'FindPlanet').map((c) => c.name)).toEqual(['Home', 'Lua', 'FindPlanet']);
    expect(breadcrumbs(sidebar, '/', 'Home')).toEqual([]);
  });

  test('JSON-LD lists absolute URLs and escapes <', () => {
    const json = breadcrumbJsonLd([{ name: 'Home', path: '/' }, { name: '<b>', path: '/x/' }], new URL('https://example.org'));
    expect(json).not.toContain('<');
    const data = JSON.parse(json);
    expect(data['@type']).toBe('BreadcrumbList');
    expect(data.itemListElement[1]).toEqual({ '@type': 'ListItem', position: 2, name: '<b>', item: 'https://example.org/x/' });
  });
});

describe('sectionPagination', () => {
  const link = (label: string, href: string) => ({ type: 'link', label, href, isCurrent: false, badge: undefined, attrs: {} });
  const group = (label: string, entries: unknown[]) => ({ type: 'group', label, entries, collapsed: false, badge: undefined });
  const sidebar = [
    link('Home', '/'),
    group('Tools', [
      link('Overview', '/tools/'),
      group('Empire at War Tools', [
        link('Overview', '/tools/eaw/'),
        group('Map Editor', [link('Overview', '/tools/eaw/map-editor/'), link('Interface', '/tools/eaw/map-editor/interface/')]),
      ]),
    ]),
  ] as unknown as Parameters<typeof sectionPagination>[0];

  test('an Overview link carries its section name, nested or not', () => {
    const out = sectionPagination(sidebar, {
      prev: { label: 'Overview', href: '/tools/eaw/', isCurrent: false, attrs: {} } as never,
      next: { label: 'Overview', href: '/tools/eaw/map-editor/', isCurrent: false, attrs: {} } as never,
    });
    expect(out.prev?.label).toBe('Empire at War Tools');
    expect(out.next?.label).toBe('Map Editor');
  });

  test('other links and missing links stay as they are', () => {
    const next = { label: 'Interface', href: '/tools/eaw/map-editor/interface/', isCurrent: false, attrs: {} } as never;
    expect(sectionPagination(sidebar, { prev: undefined, next })).toEqual({ prev: undefined, next });
  });
});

describe('isProductSubpage', () => {
  test('pages under /eaw-edit/ count, the front page does not', () => {
    expect(isProductSubpage('/eaw-edit/lua-debugger/')).toBe(true);
    expect(isProductSubpage('/eaw-edit/diagnostics/aetswg-003-0069/')).toBe(true);
    expect(isProductSubpage('/eaw-edit/settings')).toBe(true);
    expect(isProductSubpage('/eaw-edit/')).toBe(false);
    expect(isProductSubpage('/eaw-edit')).toBe(false);
    expect(isProductSubpage('/tools/eaw/map-editor/')).toBe(false);
    expect(isProductSubpage('/')).toBe(false);
  });
});

describe('productHead', () => {
  const head = [
    { tag: 'meta', attrs: { charset: 'utf-8' } },
    { tag: 'title', content: 'Lua debugger | Empire at War Modding Documentation' },
    { tag: 'meta', attrs: { property: 'og:title', content: 'Lua debugger' } },
    { tag: 'meta', attrs: { name: 'description', content: 'x' } },
  ] as Parameters<typeof productHead>[0];

  test('names the product in the title and og:title, leaves the rest', () => {
    const out = productHead(head, 'Lua debugger', 'Empire at War Edit');
    expect(out[1]).toEqual({ tag: 'title', content: 'Lua debugger | Empire at War Edit' });
    expect(out[2].attrs).toEqual({ property: 'og:title', content: 'Lua debugger | Empire at War Edit' });
    expect(out[0]).toBe(head[0]);
    expect(out[3]).toBe(head[3]);
  });

  test('a longer search title replaces the heading text', () => {
    const out = productHead(head, 'aetswg-003-0069: A duration below one second', 'Empire at War Edit');
    expect(out[1].content).toBe('aetswg-003-0069: A duration below one second | Empire at War Edit');
  });

  test('a head without a title stays as it is', () => {
    const bare = [{ tag: 'meta', attrs: { charset: 'utf-8' } }] as Parameters<typeof productHead>[0];
    expect(productHead(bare, 'x', 'y')).toEqual(bare);
  });
});
