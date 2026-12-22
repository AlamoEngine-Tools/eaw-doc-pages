/**
 * A filter for the HTML the Markdown pipeline renders from upstream text (the extension's manifest
 * and changelog), which may carry raw HTML. It walks the output tag by tag: only the allowlisted
 * elements stay, with their text; every other element is dropped (its text stays, except for
 * script-like elements, whose content goes too); the only attributes kept are `href` and `title`
 * on `a`, and an `href` must be http, https, mailto, a fragment or a site-relative path.
 */

const ALLOWED = new Set([
  'p', 'br', 'strong', 'em', 'code', 'pre', 'a', 'ul', 'ol', 'li', 'blockquote',
  'table', 'thead', 'tbody', 'tr', 'th', 'td', 'h3', 'h4', 'h5',
]);
const VOID = new Set(['br']);
/** Elements whose content is not text for the reader: dropped with the element. */
const DROP_CONTENT = new Set(['script', 'style', 'iframe', 'object', 'embed', 'noscript', 'template', 'textarea', 'title']);

const TAG = /<(\/?)([A-Za-z][A-Za-z0-9-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>|<!--[\s\S]*?-->|<[!?][^>]*>/g;
const ATTRIBUTE = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", colon: ':', tab: '\t', newline: '\n' };

function decode(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);?/gi, (whole, e: string) => {
    if (e[0] === '#') {
      const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) && n >= 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
    }
    return NAMED[e.toLowerCase()] ?? whole;
  });
}

/** True for http, https, mailto, a fragment, or a path on this site (`/x`, `x/y`); not `//host` and no other scheme. */
export function isSafeHref(value: string): boolean {
  // Browsers ignore control characters and spaces inside a scheme, so the check does too.
  const flat = decode(value).replace(/[\u0000- \u007f-\u009f]+/g, '');
  if (flat === '') return false;
  if (flat.startsWith('//')) return false;
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(flat)?.[1];
  if (scheme) return ['http', 'https', 'mailto'].includes(scheme.toLowerCase());
  return true;
}

const escapeAttribute = (value: string) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function anchorAttributes(source: string): string {
  let out = '';
  for (const m of source.matchAll(ATTRIBUTE)) {
    const name = m[1].toLowerCase();
    const value = m[2] ?? m[3] ?? m[4] ?? '';
    // The value is decoded once and escaped once, so `&amp;` stays `&amp;` and `&quot;` stays `&quot;`.
    if (name === 'href' && isSafeHref(value)) out += ` href="${escapeAttribute(decode(value))}"`;
    else if (name === 'title') out += ` title="${escapeAttribute(decode(value))}"`;
  }
  return out;
}

export function sanitizeHtml(html: string): string {
  let out = '';
  let last = 0;
  let skipping: string | undefined;
  for (const m of html.matchAll(TAG)) {
    const text = html.slice(last, m.index);
    last = m.index! + m[0].length;
    if (!skipping) out += text.replace(/</g, '&lt;');
    const name = m[2]?.toLowerCase();
    if (!name) continue; // a comment or declaration
    const closing = m[1] === '/';
    if (skipping) {
      if (closing && name === skipping) skipping = undefined;
      continue;
    }
    if (DROP_CONTENT.has(name)) {
      if (!closing && !m[0].endsWith('/>')) skipping = name;
      continue;
    }
    if (!ALLOWED.has(name)) continue;
    if (closing) out += VOID.has(name) ? '' : `</${name}>`;
    else out += `<${name}${name === 'a' ? anchorAttributes(m[3]) : ''}>`;
  }
  if (!skipping) out += html.slice(last).replace(/</g, '&lt;');
  return out;
}
