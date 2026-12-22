const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

/**
 * Escaped HTML for one run of source text: backtick spans become `<code>`, nothing else is
 * interpreted. An unmatched backtick stays a literal backtick.
 */
export function inlineHtml(text: string): string {
  const parts = text.split('`');
  // An even number of parts means the last backtick has no partner.
  const tail = parts.length % 2 === 0 ? `\`${parts.pop()}` : '';
  return (
    parts.map((part, i) => (i % 2 ? `<code>${escapeHtml(part)}</code>` : escapeHtml(part))).join('') + escapeHtml(tail)
  );
}

/** Text split into lines on LF or CRLF. */
export function textLines(text: string | undefined): string[] {
  return text ? text.split(/\r?\n/) : [];
}

/** Paragraphs from text lines: consecutive non-blank lines form one, blank lines separate them. */
export function paragraphs(lines: string[]): string[] {
  const out: string[] = [];
  let current: string[] = [];
  for (const line of lines) {
    if (line.trim() === '') {
      if (current.length) out.push(current.join('\n'));
      current = [];
    } else current.push(line.trim());
  }
  if (current.length) out.push(current.join('\n'));
  return out;
}
