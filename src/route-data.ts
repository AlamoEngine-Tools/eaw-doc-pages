/**
 * Starlight route middleware. Pages of the Empire at War Edit manual (`/eaw-edit/...`) carry the
 * product's name in the search title instead of the site's: `Lua debugger | Empire at War Edit`
 * rather than `Lua debugger | Empire at War modding documentation`. The visible heading stays
 * short. The manual's own front page keeps the site's name, since its heading is the product's.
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

export const onRequest = defineRouteMiddleware((context) => {
  if (!isProductSubpage(context.url.pathname)) return;
  const route = context.locals.starlightRoute;
  const product = context.locals.t('site.product.extension');
  // A page may set a longer search title than its heading through a `title` entry in its `head`
  // frontmatter (a diagnostic rule: the id plus its message); the product name follows it.
  const custom = route.entry.data.head?.find((entry) => entry.tag === 'title')?.content;
  route.head = productHead(route.head, custom || route.entry.data.title, product);
});
