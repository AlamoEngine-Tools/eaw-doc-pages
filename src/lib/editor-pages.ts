/** EaWEdit's generated pages (Commands, Settings, What's new): rows, groups, anchors and the Markdown step. */
import { SETTING_GROUPS, type ExtensionCommand, type ExtensionRelease, type ExtensionSetting } from '../loaders/extension';
import type { FactGroup } from '../components/FactsRail.astro';
import { t } from './i18n';
import { escapeHtml, inlineHtml } from './inline';
import type { IndexRow } from './index-table';
import { sanitizeHtml } from './sanitize-html';

/** Catalogue key of the short word a menu id shows as in the Where column. */
const WHERE_KEYS: Record<string, string> = {
  commandPalette: 'site.where.palette',
  'editor/context': 'site.where.editorContext',
  'editor/title': 'site.where.editorTitle',
  'editor/title/context': 'site.where.editorTitleContext',
  'view/title': 'site.where.viewTitle',
  'view/item/context': 'site.where.viewItemContext',
  'explorer/context': 'site.where.explorerContext',
};

/** The Where words of a command: `Palette` first when it is in the palette, then its menus. A menu the table lacks shows as its id. */
export function whereWords(command: Pick<ExtensionCommand, 'palette' | 'contexts'>, locals?: App.Locals): string[] {
  const words = command.palette ? [t(WHERE_KEYS.commandPalette, undefined, locals)] : [];
  for (const menu of command.contexts) words.push(Object.hasOwn(WHERE_KEYS, menu) ? t(WHERE_KEYS[menu], undefined, locals) : menu);
  return words;
}

/** The name a command shows under: its category prefix as written (`Category: Title`), unless the title already starts with it. */
export const commandName = (c: Pick<ExtensionCommand, 'title' | 'category'>): string =>
  c.category && !c.title.startsWith(`${c.category}:`) ? `${c.category}: ${c.title}` : c.title;

/** Rows of the Commands table: Name (the command title), Id (code), Where; the row anchors on the id. */
export function commandRows(commands: readonly ExtensionCommand[], locals?: App.Locals): IndexRow[] {
  return commands.map((c) => {
    const words = whereWords(c, locals);
    // Each word stays whole; the cell wraps between words only.
    const html = words.map((w) => `<span class="where-word">${escapeHtml(w)}</span>`).join(escapeHtml(t('site.sep.list', undefined, locals)));
    return {
      name: commandName(c),
      id: c.id,
      text: `${c.id} ${words.join(' ')}`.toLowerCase(),
      cells: { id: { text: c.id, mono: true }, where: { html } },
    };
  });
}

/** The settings of each non-empty group in the page's fixed order; unknown group keys go with `other`. */
export function groupSettings<T extends { group: string }>(settings: readonly T[]): { group: string; settings: T[] }[] {
  const known = new Set<string>(SETTING_GROUPS);
  return SETTING_GROUPS.map((group) => ({
    group,
    settings: settings.filter((s) => (known.has(s.group) ? s.group === group : group === 'other')),
  })).filter((g) => g.settings.length > 0);
}

/** A default as JSON; empty when the setting has none. */
export const defaultText = (value: unknown): string => (value === undefined ? '' : JSON.stringify(value));

/**
 * The lowest version an `engines.vscode` range admits, without a zero patch: `^1.107.0` and
 * `>=1.107.0` are `1.107`, `~1.107.3` is `1.107.3`. Undefined for a range it cannot read (`*`,
 * `1.x`, an or-range).
 */
export function minimumVersion(range: string | undefined): string | undefined {
  const m = /^\s*(?:\^|~|>=|=)?\s*v?(\d+)\.(\d+)\.(\d+)\s*$/.exec(range ?? '');
  if (!m) return undefined;
  return m[3] === '0' ? `${m[1]}.${m[2]}` : `${m[1]}.${m[2]}.${m[3]}`;
}

/** The anchor of a release: `0.5.2` is `v0-5-2`. */
export const releaseAnchor = (version: string): string => `v${version.replace(/[^0-9A-Za-z]+/g, '-')}`;

export type RenderedSetting = ExtensionSetting & {
  /** The description as rendered inline HTML; the page escapes the Markdown source when absent. */
  html?: string;
  /** Each enum value's description as rendered inline HTML, in value order. */
  enumHtml?: (string | undefined)[];
};

export type RenderedRelease = {
  version: string;
  sections: { title: string; html?: string; entries: string[]; prose?: string }[];
};

/** Markdown in, HTML out: the build's Markdown pipeline (`renderMarkdown` of the content loader). */
export type MarkdownRenderer = (markdown: string) => Promise<string>;

/**
 * Inline Markdown as HTML: a single paragraph loses its `<p>` wrapper, so the text sits in a table
 * cell or a list item as it is; several paragraphs stay as paragraphs. Heading ids are dropped
 * (the same heading text repeats across releases).
 */
export async function renderInline(markdown: string, render: MarkdownRenderer): Promise<string> {
  const html = sanitizeHtml(await render(markdown)).trim();
  const single = /^<p>([\s\S]*)<\/p>$/.exec(html);
  return single && !single[1].includes('<p>') ? single[1] : html;
}

export async function renderSettings(settings: readonly ExtensionSetting[], render: MarkdownRenderer): Promise<RenderedSetting[]> {
  const out: RenderedSetting[] = [];
  for (const s of settings) {
    const rendered: RenderedSetting = { ...s };
    if (s.description) rendered.html = await renderInline(s.description, render);
    if (s.enumValues?.some((v) => v.description)) {
      rendered.enumHtml = await Promise.all(s.enumValues.map((v) => (v.description ? renderInline(v.description, render) : undefined)));
    }
    out.push(rendered);
  }
  return out;
}

/** One section's Markdown: its prose, then its entries as a bullet list (continuation lines indented under the bullet). */
export function sectionMarkdown(section: { entries: string[]; prose?: string }): string {
  const list = section.entries.map((e) => `- ${e.split('\n').join('\n  ')}`).join('\n');
  return [section.prose, list].filter(Boolean).join('\n\n');
}

export async function renderReleases(releases: readonly ExtensionRelease[], render: MarkdownRenderer): Promise<RenderedRelease[]> {
  const out: RenderedRelease[] = [];
  for (const r of releases) {
    const sections: RenderedRelease['sections'] = [];
    for (const s of r.sections) sections.push({ ...s, html: sanitizeHtml(await render(sectionMarkdown(s))) });
    out.push({ version: r.version, sections });
  }
  return out;
}

/** The compact list under a setting's description: each enum value in code with its description. */
export function enumListHtml(setting: RenderedSetting): string {
  if (!setting.enumValues?.length) return '';
  const items = setting.enumValues.map((v, i) => {
    const text = setting.enumHtml?.[i] ?? (v.description ? inlineHtml(v.description) : '');
    return `<li><code>${escapeHtml(v.value)}</code>${text ? ` <span>${text}</span>` : ''}</li>`;
  });
  return `<ul class="setting-enums">${items.join('')}</ul>`;
}

/** The rail of an extension page: its own count row, then the pinned extension version. */
export function extensionRail(version: string, count: { key: string; value: string }, locals?: App.Locals): FactGroup[] {
  return [
    { title: t('site.rail.counts', undefined, locals), icon: 'extensions', rows: [count] },
    { title: t('site.rail.source', undefined, locals), icon: 'github', rows: [{ key: t('site.rail.extension', undefined, locals), value: `v${version}` }] },
  ];
}

/** The Description cell: the rendered (or escaped) description, then the enum list. */
export function settingDescriptionHtml(setting: RenderedSetting): string {
  const text = setting.html ?? (setting.description ? inlineHtml(setting.description) : '');
  return text + enumListHtml(setting);
}
