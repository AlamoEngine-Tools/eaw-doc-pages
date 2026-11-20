/**
 * Starlight route middleware. Pages of the Empire at War Edit manual (`/eaw-edit/...`) carry the
 * product's name in the search title instead of the site's: `Lua debugger | Empire at War Edit`
 * rather than `Lua debugger | Empire at War Modding Documentation`. The visible heading stays
 * short. The manual's own front page keeps the site's name, since its heading is the product's.
 * Elsewhere, a page's own search title is followed by the site's name. Every page but the home
 * page carries its breadcrumb trail as JSON-LD, so search results show the section path.
 * On every page, a previous or next link to a section's `Overview` carries the section's name.
 */
import { defineRouteMiddleware, type StarlightRouteData } from '@astrojs/starlight/route-data';
import { t } from './lib/i18n';

/** The section's path prefix, without the base. */
export const PRODUCT_SECTION = '/eaw-edit/';

type Head = StarlightRouteData['head'];

/** The head with the title and `og:title` naming `product`; unchanged when the page has no title. */
export function productHead(head: Head, pageTitle: string, product: string, delimiter = '|'): Head {
  return head.map((entry) => {
    if (entry.tag === 'title') return { ...entry, content: `${pageTitle} ${delimiter} ${product}` };
    if (entry.tag === 'meta' && entry.attrs?.property === 'og:title') {
      return { ...entry, attrs: { ...entry.attrs, content: `${pageTitle} ${delimiter} ${product}` } };
    }
    return entry;
  });
}

/** Whether a path is a page of the manual other than its front page. */
export function isProductSubpage(pathname: string): boolean {
  const path = pathname.endsWith('/') ? pathname : `${pathname}/`;
  return path.startsWith(PRODUCT_SECTION) && path !== PRODUCT_SECTION;
}

type Sidebar = StarlightRouteData['sidebar'];
type Pagination = StarlightRouteData['pagination'];

/** The sidebar label of every section's first page; the footer links name the section instead. */
export const OVERVIEW_LABEL = 'Overview';

/** The label of the group whose `Overview` link points at `href`, if any. */
function sectionOf(sidebar: Sidebar, href: string): string | undefined {
  for (const entry of sidebar) {
    if (entry.type !== 'group') continue;
    const own = entry.entries.find((child) => child.type === 'link' && child.href === href && child.label === OVERVIEW_LABEL);
    if (own) return entry.label;
    const nested = sectionOf(entry.entries, href);
    if (nested) return nested;
  }
  return undefined;
}

/**
 * Previous and next links with an `Overview` page named after its section ("Map Editor" rather
 * than "Overview"), so the footer of a section's first page doesn't read "Overview" both ways.
 */
export function sectionPagination(sidebar: Sidebar, pagination: Pagination): Pagination {
  const rename = (link: Pagination['prev']) => {
    if (!link || link.label !== OVERVIEW_LABEL) return link;
    const section = sectionOf(sidebar, link.href);
    return section ? { ...link, label: section } : link;
  };
  return { prev: rename(pagination.prev), next: rename(pagination.next) };
}

export type Crumb = { name: string; path: string };

/** Every sidebar link by its path, an `Overview` link under its section's name. */
function sidebarLabels(sidebar: Sidebar, into = new Map<string, string>(), section?: string): Map<string, string> {
  for (const entry of sidebar) {
    if (entry.type === 'group') sidebarLabels(entry.entries, into, entry.label);
    else if (!into.has(entry.href)) into.set(entry.href, entry.label === OVERVIEW_LABEL && section ? section : entry.label);
  }
  return into;
}

/**
 * The page's breadcrumb trail for search results: the home page, each parent path the sidebar
 * names (`/xml/`, `/xml/tags/`), then the page. Parent paths the sidebar doesn't name are left
 * out; the home page itself has no trail.
 */
export function breadcrumbs(sidebar: Sidebar, pathname: string, title: string): Crumb[] {
  const path = pathname.endsWith('/') ? pathname : `${pathname}/`;
  if (path === '/') return [];
  const labels = sidebarLabels(sidebar);
  const parts = path.split('/').filter(Boolean);
  const parents = ['/', ...parts.slice(0, -1).map((_, i) => `/${parts.slice(0, i + 1).join('/')}/`)];
  const trail = parents.flatMap((p) => (labels.has(p) ? [{ name: labels.get(p)!, path: p }] : []));
  return [...trail, { name: title, path }];
}

/** The trail as schema.org `BreadcrumbList` JSON-LD, safe inside a script element. */
export function breadcrumbJsonLd(trail: Crumb[], site: URL): string {
  const json = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((crumb, i) => ({ '@type': 'ListItem', position: i + 1, name: crumb.name, item: new URL(crumb.path, site).href })),
  });
  return json.replace(/</g, '\\u003c');
}

export const onRequest = defineRouteMiddleware((context) => {
  const route = context.locals.starlightRoute;
  route.pagination = sectionPagination(route.sidebar, route.pagination);
  const trail = /^\/404(\.html|\/)?$/.test(context.url.pathname) ? [] : breadcrumbs(route.sidebar, context.url.pathname, route.entry.data.title);
  if (trail.length > 1) {
    route.head.push({ tag: 'script', attrs: { type: 'application/ld+json' }, content: breadcrumbJsonLd(trail, context.site ?? context.url) });
  }
  // A page may set a longer search title than its heading through a `title` entry in its `head`
  // frontmatter (`Max_Game_Speed (GameConstants XML Tag)`, a diagnostic's id plus its message).
  // Starlight would use it bare; the product's or the site's name follows it here.
  const custom = route.entry.data.head?.find((entry) => entry.tag === 'title')?.content;
  if (isProductSubpage(context.url.pathname)) {
    route.head = productHead(route.head, custom || route.entry.data.title, t('site.product.extension', undefined, context.locals));
  } else if (custom) {
    route.head = productHead(route.head, custom, route.siteTitle);
  } else if (route.entry.data.title === route.siteTitle) {
    // The home page's heading is the site's name; Starlight would print it twice.
    route.head = route.head.map((entry) => (entry.tag === 'title' ? { ...entry, content: route.siteTitle } : entry));
  }
});
