import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { expect, test } from 'vitest';
import { draftSlugs, publishedSidebar } from '../../src/lib/drafts';

function docs(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), 'drafts-'));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
  return dir;
}

test('draft pages are found by their frontmatter, index pages by their folder', () => {
  const dir = docs({
    'guide/index.mdx': '---\ntitle: "Guide"\ndraft: true\n---\n\nText.\n',
    'guide/step.md': '---\r\ntitle: Step\r\ndraft: true\r\n---\r\n',
    'guide/done.mdx': '---\ntitle: Done\ndraft: false\n---\n',
    'other.md': '---\ntitle: Other\n---\n\ndraft: true\n',
  });
  expect([...draftSlugs(dir)].sort()).toEqual(['guide', 'guide/step']);
});

test('the sidebar loses draft pages and the groups they leave empty', () => {
  const drafts = new Set(['guide', 'guide/step']);
  const sidebar = [
    { slug: 'intro' },
    'guide/step',
    { label: 'Guide', items: [{ slug: 'guide', label: 'Overview' }, { slug: 'guide/step' }] },
    { label: 'Mixed', items: [{ slug: 'guide/step' }, { label: 'Link', link: '/x/' }] },
    { label: 'Auto', autogenerate: { directory: 'auto' } },
  ];
  expect(publishedSidebar(sidebar, drafts)).toEqual([
    { slug: 'intro' },
    { label: 'Mixed', items: [{ label: 'Link', link: '/x/' }] },
    { label: 'Auto', autogenerate: { directory: 'auto' } },
  ]);
});
