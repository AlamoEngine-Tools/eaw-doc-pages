/** The rows of the generated index tables (`IndexTable.astro`): order, short descriptions, letter anchors. */
import type { DiagnosticLevel } from '../loaders/sarif';
import type { RefKind } from '../model/refs';

/** A cell of a table with its own columns: plain `text` (in code when `mono`), or `html` ready for the page. */
export type IndexCell = { text?: string; mono?: boolean; html?: string };

/** One row of an index table. The Name cell is a reference link (`kind`) or a plain link (`href`). */
export type IndexRow = {
  name: string;
  kind?: RefKind;
  href?: string;
  /** A diagnostic's level; the severity icon before its name. */
  level?: DiagnosticLevel;
  /** The table shows its first sentence (`firstSentence`); an absent description leaves the cell empty. */
  description?: string;
  /** The count column's value; read only when the table has a count column. */
  count?: number;
  /** A short muted marker after the name (a retired rule). */
  flag?: string;
  /** The row's anchor id (a command or setting id); replaces the letter anchor. */
  id?: string;
  /** The Name cell is set in code (an identifier that is not a reference). */
  mono?: boolean;
  /** What the filter matches besides the name (default: the description). */
  text?: string;
  /** Cells of a table with its own `columns`, by column key. */
  cells?: Record<string, IndexCell>;
};

/** Tables longer than this get letter jump links. */
export const LETTER_THRESHOLD = 200;

/** Code-point order (`a < b`): `Width` before `width`, `Texture_Name` before `Zoom`; the same on every host. */
export const byCodePoint = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** A sorted copy of the rows, by name in code-point order. */
export function sortRows<T extends { name: string }>(rows: readonly T[]): T[] {
  return [...rows].sort((a, b) => byCodePoint(a.name, b.name));
}

/**
 * The first sentence of a text, on one line: up to the first `.`, `!` or `?` followed by white
 * space and a capital, digit, quote or bracket (so `e.g. a` and `PGBase.lua,` do not end it).
 * The whole text when no sentence end is found; undefined for absent or blank text.
 */
export function firstSentence(text: string | undefined): string | undefined {
  const flat = text?.replace(/\s+/g, ' ').trim();
  if (!flat) return undefined;
  const m = /^(.*?[.!?])\s+(?=[A-Z0-9`"'(\[])/.exec(flat);
  return m ? m[1] : flat;
}

/** The first sentence of the first paragraph of stub doc lines (up to the first blank line). */
export function docSummary(lines: readonly string[]): string | undefined {
  const start = lines.findIndex((l) => l.trim() !== '');
  if (start < 0) return undefined;
  const end = lines.findIndex((l, i) => i > start && l.trim() === '');
  return firstSentence(lines.slice(start, end < 0 ? undefined : end).join(' '));
}

/** The jump-link initial of a name: its first letter upper-cased, or `#` for anything else. */
export function letterOf(name: string): string {
  const first = name.charAt(0).toUpperCase();
  return /[A-Z]/.test(first) ? first : '#';
}

/** The anchor id of a letter's first row. */
export const letterId = (letter: string): string => `letter-${letter === '#' ? 'other' : letter.toLowerCase()}`;

/** Row position to letter, for the first row of each initial in the (sorted) rows, in row order. */
export function letterStarts(rows: readonly { name: string }[]): Map<number, string> {
  const seen = new Set<string>();
  const starts = new Map<number, string>();
  rows.forEach((row, i) => {
    const letter = letterOf(row.name);
    if (seen.has(letter)) return;
    seen.add(letter);
    starts.set(i, letter);
  });
  return starts;
}
