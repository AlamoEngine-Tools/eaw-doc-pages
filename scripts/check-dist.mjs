// Inspects a built site (dist/) for dead internal links, missing required
// routes, case-colliding directories and leaked template strings.
// Usage: node scripts/check-dist.mjs [distDir]   (default: dist)
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const REQUIRED = [
  '/',
  '/xml/',
  '/xml/types/GameObjectType/',
  '/xml/tags/Max_Speed/',
  '/xml/tags/Texture_Name/',
  '/xml/tags/Armor_Type/preview.json',
  '/xml/enums/AbilityFlagType/',
  '/xml/sets/AbilityType/',
  '/xml/kinds/Planet/',
  '/xml/files/',
  '/xml/unresolved-references/',
  '/lua/',
  '/lua/functions/FindPlanet/',
  '/lua/classes/GameObject/',
  '/lua/libraries/PGCommands/',
  '/lua/engine/',
  '/lua/globals/',
  '/lua/entry-points/',
  '/editor/',
  '/editor/setup/',
  '/editor/xml/',
  '/editor/lua/',
  '/editor/lua-debugger/',
  '/editor/suppressions/',
  '/editor/story/',
  '/editor/model-preview/',
  '/editor/encyclopedia/',
  '/editor/mod-browser/',
  '/editor/localisation/',
  '/editor/downloads/',
  '/editor/troubleshooting/',
  '/editor/diagnostics/',
  '/editor/diagnostics/aetswg-003-0069/',
  '/editor/commands/',
  '/editor/settings/',
  '/editor/whats-new/',
  '/contributing/',
  '/xml/story-events-and-rewards/',
  '/xml/story-mode-2006/',
  '/tools/eaw/mod-tools/',
  '/lua/script-lifecycle/',
  '/techdoc/reference/lua/libraries/pgbase/',
  '/sitemap-index.xml',
  '/404.html',
];

/** Catalogue texts a page must show (looked up in `src/content/i18n/en.json`). */
export const REQUIRED_TEXT = [
  { path: '/xml/kinds/Planet/', key: 'site.kind.predicateNote' },
  // The error page is the site's own datasheet, not Starlight's default page.
  { path: '/404.html', key: 'site.error.subtitle' },
  // Story events and rewards is generated from the schema (cards), not the old hand-written page.
  { path: '/xml/story-events-and-rewards/', key: 'site.story.subtitle' },
];

/**
 * Anchors that must exist whether or not a page links to them: the hand-written story page's
 * heading slugs, kept by the generated page for links from outside the site. The value anchors
 * are spot checks (the old page had one per value); the auxiliary table anchors are all of them.
 */
export const REQUIRED_FRAGMENTS = [
  ...[
    'events',
    'rewards',
    'story_flag',
    'story_objective_timeout',
    'story_conquer',
    'story_ai_notification',
    'link_tactical',
    'objective_complete',
    'enable_galactic_corruption_hologram',
    'buildable_unit',
    'corruption-types',
    'galactic-ability-slots',
    'battle-result-types',
    'destruction-types',
    'commandbar-regions',
    'unit-categories',
    'contains-filters',
    'comparison-types',
    'tutorial-event-types',
    'flash-types',
    'statistics-types',
    'filter-types',
    'generic-event-types',
    'planet-visibility-types',
    // The same tables' heading slugs, where they differ from the explicit anchor.
    'special-ability-slots',
    'tactical-battle-result-types',
    'planet-statistics-types',
    'filters',
    'planet-visibility-modifiers',
  ].map((id) => `/xml/story-events-and-rewards/#${id}`),
  '/xml/enums/StoryEventType/#story_flag',
  '/xml/enums/StoryRewardType/#link_tactical',
];
const CATALOGUE = JSON.parse(readFileSync(fileURLToPath(new URL('../src/content/i18n/en.json', import.meta.url)), 'utf8'));

const CASE_DIRS = ['xml/tags', 'lua/classes', 'lua/functions'];
// `undefined` only counts when it is a whole text node (`<td>undefined</td>`):
// documentation prose legitimately says "an undefined flag".
const LEAK = /\bsite\.[a-z][A-Za-z0-9.]*|\bNaN\b|\[object Object\]/;
const BARE_UNDEFINED = /(?:^|>)\s*undefined\s*(?:<|$)/;

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

function exists(dist, path) {
  let p = path;
  try {
    p = decodeURIComponent(path);
  } catch {
    // keep raw path
  }
  const target = join(dist, p);
  if (p.endsWith('/')) return existsSync(join(target, 'index.html'));
  if (extname(p)) return existsSync(target) && statSync(target).isFile();
  return existsSync(join(target, 'index.html')) || (existsSync(target) && statSync(target).isFile());
}

/** The HTML file a link path is served from, or undefined when it is not a page. */
function pageFile(dist, path) {
  let p = path;
  try {
    p = decodeURIComponent(path);
  } catch {
    // keep raw path
  }
  const target = join(dist, p);
  if (p.endsWith('/')) return join(target, 'index.html');
  if (extname(p)) return extname(p) === '.html' ? target : undefined;
  return existsSync(join(target, 'index.html')) ? join(target, 'index.html') : undefined;
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decodeEntities = (s) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, e) =>
    e[0] === '#' ? String.fromCodePoint(Number(e[1] === 'x' || e[1] === 'X' ? `0${e.slice(1)}` : e.slice(1))) : (ENTITIES[e] ?? whole),
  );

/** Every `id` attribute value of an HTML file. */
function idsOf(file) {
  const ids = new Set();
  for (const m of readFileSync(file, 'utf8').matchAll(/\sid\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) ids.add(decodeEntities(m[1] ?? m[2]));
  return ids;
}

/** Fragments every page has: none (top of page) and the HTML `top` keyword. */
const IMPLICIT_FRAGMENTS = new Set(['', 'top']);

function visibleText(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<[^>]*>/g, () => '<>');
}

/** Pairs of names that differ only by case. */
export function findCollisions(names) {
  const seen = new Map();
  const pairs = [];
  for (const name of names) {
    const key = name.toLowerCase();
    if (seen.has(key)) pairs.push([seen.get(key), name]);
    else seen.set(key, name);
  }
  return pairs;
}

export function checkDist(dir = 'dist') {
  const dist = resolve(dir);
  const files = existsSync(dist) ? walk(dist) : [];
  const htmlFiles = files.filter((f) => f.endsWith('.html'));
  const deadLinks = [];
  const deadFragments = [];
  const leaks = [];
  const idCache = new Map();
  let linksChecked = 0;
  let fragmentsChecked = 0;

  for (const file of htmlFiles) {
    const html = readFileSync(file, 'utf8');
    const page = '/' + file.slice(dist.length + 1).replaceAll('\\', '/');
    for (const m of html.matchAll(/\b(?:href|src)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
      const raw = (m[1] ?? m[2]).trim();
      if (!raw.startsWith('/') || raw.startsWith('//')) continue;
      const path = raw.split('#')[0].split('?')[0];
      if (path === '') continue;
      linksChecked++;
      if (!exists(dist, path)) {
        deadLinks.push({ page, href: raw });
        continue;
      }
      const hash = raw.indexOf('#');
      if (hash < 0) continue;
      let fragment = raw.slice(hash + 1);
      try {
        fragment = decodeURIComponent(fragment);
      } catch {
        // keep raw fragment
      }
      if (IMPLICIT_FRAGMENTS.has(fragment)) continue;
      const target = pageFile(dist, path);
      if (!target) continue;
      fragmentsChecked++;
      if (!idCache.has(target)) idCache.set(target, idsOf(target));
      if (!idCache.get(target).has(fragment)) deadFragments.push({ page, href: raw });
    }
    const text = visibleText(html);
    const hit = text.match(LEAK) ?? (BARE_UNDEFINED.test(text) ? ['undefined'] : null);
    if (hit) leaks.push({ page, text: hit[0] });
  }

  const missing = REQUIRED.filter((p) => !exists(dist, p));
  const missingText = [];
  for (const { path, key } of REQUIRED_TEXT) {
    const file = path.endsWith('.html') ? join(dist, path) : join(dist, path, 'index.html');
    const text = CATALOGUE[key];
    if (existsSync(file) && !readFileSync(file, 'utf8').includes(text)) missingText.push({ path, text });
  }

  const missingFragments = [];
  for (const ref of REQUIRED_FRAGMENTS) {
    const [path, fragment] = ref.split('#');
    const target = pageFile(dist, path);
    if (!target || !existsSync(target)) continue; // a missing page is reported as a missing path
    if (!idCache.has(target)) idCache.set(target, idsOf(target));
    if (!idCache.get(target).has(fragment)) missingFragments.push(ref);
  }

  const collisions = [];
  for (const rel of CASE_DIRS) {
    const base = join(dist, rel);
    if (!existsSync(base)) continue;
    const names = readdirSync(base).filter((n) => statSync(join(base, n)).isDirectory());
    for (const names2 of findCollisions(names)) collisions.push({ dir: '/' + rel, names: names2 });
  }

  const largest = htmlFiles
    .map((f) => ({ page: '/' + f.slice(dist.length + 1).replaceAll('\\', '/'), size: statSync(f).size }))
    .sort((a, b) => b.size - a.size)
    .slice(0, 10);

  const ok =
    !deadLinks.length && !deadFragments.length && !missing.length && !missingText.length && !missingFragments.length && !collisions.length && !leaks.length;
  return { ok, deadLinks, deadFragments, missing, missingText, missingFragments, collisions, leaks, pages: htmlFiles.length, linksChecked, fragmentsChecked, largest };
}

function main() {
  const r = checkDist(process.argv[2] ?? 'dist');
  console.log(`Pages scanned: ${r.pages}`);
  console.log(`Links checked: ${r.linksChecked}`);
  console.log(`${r.deadLinks.length} dead links`);
  for (const d of r.deadLinks) console.log(`  ${d.page} -> ${d.href}`);
  console.log(`Fragments checked: ${r.fragmentsChecked}`);
  console.log(`${r.deadFragments.length} dead fragments`);
  for (const d of r.deadFragments) console.log(`  ${d.page} -> ${d.href}`);
  console.log(`${r.missing.length} missing required paths`);
  for (const p of r.missing) console.log(`  ${p}`);
  console.log(`${r.missingText.length} missing required texts`);
  for (const m of r.missingText) console.log(`  ${m.path}: ${m.text}`);
  console.log(`${r.missingFragments.length} missing required anchors`);
  for (const f of r.missingFragments) console.log(`  ${f}`);
  console.log(`${r.collisions.length} case collisions`);
  for (const c of r.collisions) console.log(`  ${c.dir}: ${c.names.join(' vs ')}`);
  console.log(`${r.leaks.length} leaked strings`);
  for (const l of r.leaks) console.log(`  ${l.page}: ${l.text}`);
  console.log('Largest HTML files:');
  for (const f of r.largest) console.log(`  ${(f.size / 1024).toFixed(1)} KiB  ${f.page}`);
  if (!r.ok) process.exit(1);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
