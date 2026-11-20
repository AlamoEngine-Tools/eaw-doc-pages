import { describe, expect, test } from 'vitest';
import { isProductSubpage, productHead } from '../src/route-data';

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
    { tag: 'title', content: 'Lua debugger | Empire at War modding documentation' },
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
