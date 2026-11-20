/**
 * Inline code that is a key or a key combination (`F12`, `Ctrl+Click`, `Ctrl+.`, `Page Up`)
 * renders as a keybinding label, as VS Code draws them: `<kbd class="keybinding">` holding one
 * `<kbd>` per key, joined by `+`. Pages keep writing keys as inline code; anything else in inline
 * code stays code. Applied to the rendered page (the MarkdownContent override), because Astro's
 * Markdown processor doesn't run remark plugins.
 */
const KEYS = new Set([
  'Ctrl', 'Shift', 'Alt', 'Cmd', 'Win', 'Enter', 'Space', 'Tab', 'Esc', 'Home', 'End', 'Page Up', 'Page Down',
  'Up', 'Down', 'Left', 'Right', 'Delete', 'Backspace', 'Insert', 'Click',
  ...Array.from({ length: 12 }, (_, i) => `F${i + 1}`),
]);
const MODIFIERS = new Set(['Ctrl', 'Shift', 'Alt', 'Cmd', 'Win']);

/** The keys of a combination, or nothing when `text` isn't one. */
export function parseKeys(text: string): string[] | undefined {
  const parts = text.split('+');
  if (parts.some((p) => p === '' || p !== p.trim())) return undefined;
  const last = parts[parts.length - 1];
  const leading = parts.slice(0, -1);
  if (!leading.every((p) => MODIFIERS.has(p))) return undefined;
  if (KEYS.has(last)) return parts;
  // A printable character takes a modifier: `Ctrl+.`, `Ctrl+Shift+M`.
  return leading.length > 0 && /^[!-~]$/.test(last) && !/[<>&"]/.test(last) ? parts : undefined;
}

/** `html` with every inline `<code>` that holds a key combination as a keybinding label. */
export function keybindingsInHtml(html: string): string {
  return html.replace(/<code(?: dir="auto")?>([^<]{1,40})<\/code>/g, (match, text: string, offset: number) => {
    // Code that opens a block (`<pre><code>`) stays code.
    if (/<pre[^>]*>\s*$/.test(html.slice(Math.max(0, offset - 300), offset))) return match;
    const keys = parseKeys(text);
    return keys ? `<kbd class="keybinding">${keys.map((k) => `<kbd>${k}</kbd>`).join('+')}</kbd>` : match;
  });
}
