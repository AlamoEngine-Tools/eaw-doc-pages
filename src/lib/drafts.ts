import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

/**
 * Slugs of the pages under `docsDir` whose frontmatter says `draft: true`. Starlight leaves them
 * out of production builds, and `index` pages take their folder's slug as Starlight's do.
 */
export function draftSlugs(docsDir: string): Set<string> {
  const drafts = new Set<string>();
  for (const entry of readdirSync(docsDir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !/\.mdx?$/.test(entry.name)) continue;
    const path = join(entry.parentPath, entry.name);
    const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---/.exec(readFileSync(path, 'utf8'))?.[1] ?? '';
    if (!/^draft:\s*true\s*$/m.test(frontmatter)) continue;
    const slug = relative(docsDir, path).replaceAll('\\', '/').replace(/\.mdx?$/, '');
    drafts.add(slug === 'index' ? '' : slug.replace(/\/index$/, ''));
  }
  return drafts;
}

export type SidebarItem = string | { slug?: string; items?: SidebarItem[]; [key: string]: unknown };

/**
 * The sidebar without the entries of draft pages, which Starlight refuses in a production build,
 * and without the groups that leaves empty.
 */
export function publishedSidebar(items: SidebarItem[], drafts: Set<string>): SidebarItem[] {
  const kept: SidebarItem[] = [];
  for (const item of items) {
    if (typeof item === 'string') {
      if (!drafts.has(item)) kept.push(item);
    } else if (item.slug !== undefined) {
      if (!drafts.has(item.slug)) kept.push(item);
    } else if (item.items) {
      const children = publishedSidebar(item.items, drafts);
      if (children.length > 0) kept.push({ ...item, items: children });
    } else {
      kept.push(item);
    }
  }
  return kept;
}
