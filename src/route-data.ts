/**
 * Starlight route middleware. Pages of the Empire at War Edit manual (`/eaw-edit/...`) carry the
 * product's name in the search title instead of the site's: `Lua debugger | Empire at War Edit`
 * rather than `Lua debugger | Empire at War Modding Documentation`. The visible heading stays
 * short. The manual's own front page keeps the site's name, since its heading is the product's.
 * On every page, a previous or next link to a section's `Overview` carries the section's name.
 */
import { defineRouteMiddleware, type StarlightRouteData } from '@astrojs/starlight/route-data';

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

export const onRequest = defineRouteMiddleware((context) => {
  const route = context.locals.starlightRoute;
  route.pagination = sectionPagination(route.sidebar, route.pagination);
  if (!isProductSubpage(context.url.pathname)) return;
  const product = context.locals.t('site.product.extension');
  // A page may set a longer search title than its heading through a `title` entry in its `head`
  // frontmatter (a diagnostic rule: the id plus its message); the product name follows it.
  const custom = route.entry.data.head?.find((entry) => entry.tag === 'title')?.content;
  route.head = productHead(route.head, custom || route.entry.data.title, product);
});
