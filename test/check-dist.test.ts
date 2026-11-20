import { mkdtemp, mkdir, writeFile, rm, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error plain ESM script without types
import { checkDist, findCollisions, REQUIRED, REQUIRED_FRAGMENTS, REQUIRED_TEXT } from '../scripts/check-dist.mjs';
import en from '../src/content/i18n/en.json';

const dirs: string[] = [];
afterEach(async () => {
  while (dirs.length) await rm(dirs.pop()!, { recursive: true, force: true });
});

async function put(root: string, rel: string, body = ''): Promise<void> {
  const file = join(root, rel);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, body);
}

const page = (body: string) => `<!doctype html><html><body>${body}</body></html>`;

async function fakeDist(extra: Record<string, string> = {}): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'check-dist-'));
  dirs.push(root);
  const texts = REQUIRED_TEXT as { path: string; key: keyof typeof en }[];
  for (const path of REQUIRED as string[]) {
    const rel = path.endsWith('/') ? `${path}index.html` : path;
    const lines = texts.filter((x) => x.path === path).map((x) => `<p>${en[x.key]}</p>`);
    await put(root, rel.replace(/^\//, ''), page(`<p>ok</p>${lines.join('')}`));
  }
  // The required anchors, on their pages (creating the pages that are not required paths).
  const anchors = new Map<string, string[]>();
  for (const ref of REQUIRED_FRAGMENTS as string[]) {
    const [path, id] = ref.split('#');
    anchors.set(path, [...(anchors.get(path) ?? []), id]);
  }
  for (const [path, ids] of anchors) {
    const lines = texts.filter((x) => x.path === path).map((x) => `<p>${en[x.key]}</p>`);
    await put(root, `${path.replace(/^\//, '')}index.html`, page(`<p>ok</p>${lines.join('')}${ids.map((id) => `<span id="${id}"></span>`).join('')}`));
  }
  for (const [rel, body] of Object.entries(extra)) await put(root, rel, body);
  return root;
}

describe('checkDist', () => {
  it('passes a clean tree', async () => {
    const root = await fakeDist({ 'a/index.html': page('<a href="/xml/#top">x</a><img src="/xml/">') });
    const r = checkDist(root);
    expect(r.ok).toBe(true);
    expect(r.deadLinks).toEqual([]);
  });

  it('reports a dead link with page and href', async () => {
    const root = await fakeDist({ 'a/index.html': page('<a href="/nope/">x</a>') });
    const r = checkDist(root);
    expect(r.ok).toBe(false);
    expect(r.deadLinks).toEqual([{ page: '/a/index.html', href: '/nope/' }]);
  });

  it('reports a link to a fragment the target page lacks', async () => {
    const root = await fakeDist({
      'a/index.html': page('<a href="/b/#Missing">x</a>'),
      'b/index.html': page('<h2 id="Present">p</h2>'),
    });
    const r = checkDist(root);
    expect(r.ok).toBe(false);
    expect(r.deadFragments).toEqual([{ page: '/a/index.html', href: '/b/#Missing' }]);
  });

  it('passes a link to a fragment the target page has, after decoding', async () => {
    const root = await fakeDist({
      'a/index.html': page('<a href="/b/#Present">x</a><a href="/b/#a%20b">y</a><a href="/b/#top">z</a>'),
      'b/index.html': page('<h2 id="Present">p</h2><h2 id="a b">q</h2>'),
    });
    const r = checkDist(root);
    expect(r.deadFragments).toEqual([]);
    expect(r.ok).toBe(true);
  });

  it('fails when a required path is missing', async () => {
    const root = await fakeDist();
    await rm(join(root, 'lua', 'entry-points'), { recursive: true });
    const r = checkDist(root);
    expect(r.ok).toBe(false);
    expect(r.missing).toContain('/lua/entry-points/');
  });

  it('fails when a required catalogue text is missing from its page', async () => {
    const root = await fakeDist({ 'xml/kinds/Planet/index.html': page('<p>ok</p>') });
    const r = checkDist(root);
    expect(r.ok).toBe(false);
    expect(r.missingText).toEqual([{ path: '/xml/kinds/Planet/', text: en['site.kind.predicateNote'] }]);
  });

  it('fails when a required anchor is missing from its page', async () => {
    const root = await fakeDist({ 'xml/story-events-and-rewards/index.html': page(`<p>${en['site.story.subtitle']}</p><h2 id="events">e</h2>`) });
    const r = checkDist(root);
    expect(r.ok).toBe(false);
    expect(r.missingFragments).toContain('/xml/story-events-and-rewards/#story_flag');
    expect(r.missingFragments).not.toContain('/xml/story-events-and-rewards/#events');
  });

  it('reports a required anchor whose page is missing', async () => {
    const root = await fakeDist();
    await rm(join(root, 'xml', 'enums', 'StoryEventType'), { recursive: true });
    const r = checkDist(root);
    expect(r.ok).toBe(false);
    expect(r.missing).toContain('/xml/enums/StoryEventType/');
    expect(r.missingFragments).toEqual(['/xml/enums/StoryEventType/#story_flag']);
  });

  it('guards every anchor of the hand-written story page', () => {
    const story = (REQUIRED_FRAGMENTS as string[]).filter((f) => f.startsWith('/xml/story-events-and-rewards/#'));
    expect(story).toHaveLength(222);
    for (const id of ['events', 'rewards', 'story_destroy_base', 'story_objective_timeout', 'corruption-types', 'filters']) {
      expect(story).toContain(`/xml/story-events-and-rewards/#${id}`);
    }
  });

  it('detects names that differ only by case', () => {
    expect(findCollisions(['Foo', 'bar', 'foo'])).toEqual([['Foo', 'foo']]);
    expect(findCollisions(['Foo', 'bar'])).toEqual([]);
  });

  it('fails on case-variant tag directories', async () => {
    const root = await fakeDist({
      'xml/tags/Foo/index.html': page(''),
      'xml/tags/foo/index.html': page(''),
    });
    const r = checkDist(root);
    // A case-insensitive filesystem (Windows, macOS) cannot hold both directories.
    const both = (await readdir(join(root, 'xml', 'tags'))).length === 2;
    if (!both) return;
    expect(r.ok).toBe(false);
    expect(r.collisions.length).toBe(1);
  });

  it('fails on leaked site. keys but not inside scripts', async () => {
    const leaky = await fakeDist({ 'a/index.html': page('<p>site.foo.bar</p>') });
    const r = checkDist(leaky);
    expect(r.ok).toBe(false);
    expect(r.leaks.length).toBe(1);
    const fine = await fakeDist({ 'a/index.html': page('<script>var x = site.foo.bar;</script>') });
    expect(checkDist(fine).ok).toBe(true);
  });

  it('fails on undefined, NaN and [object Object] text', async () => {
    for (const bad of ['undefined', 'NaN', '[object Object]']) {
      const root = await fakeDist({ 'a/index.html': page(`<p>${bad}</p>`) });
      expect(checkDist(root).ok).toBe(false);
    }
  });

  it('ignores external and protocol-relative links', async () => {
    const root = await fakeDist({
      'a/index.html': page('<a href="https://example.com/x">x</a><a href="//cdn.example/y">y</a><a href="mailto:a@b.c">m</a>'),
    });
    expect(checkDist(root).ok).toBe(true);
  });
});
