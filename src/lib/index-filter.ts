/** The index filter's matching rule, shared by the client script (`src/scripts/index-filter.ts`) and its tests. */

/** The query's terms: lower-cased, split on white space, empty terms dropped. */
export const queryTerms = (query: string): string[] => query.toLowerCase().split(/\s+/).filter(Boolean);

/** True when every term of the query occurs in the row's name or text (case-insensitive); an empty query matches. */
export function matchesQuery(row: { name: string; text: string }, query: string): boolean {
  const name = row.name.toLowerCase();
  const text = row.text.toLowerCase();
  return queryTerms(query).every((term) => name.includes(term) || text.includes(term));
}

export type FilterRow = { name: string; text: string; hidden?: boolean };
export type FilterGroup<R extends FilterRow> = { rows: R[]; hidden?: boolean };

/**
 * Applies a query to the page's rows and groups: a row is hidden unless it matches; a group (a
 * section, a card grid) is hidden when none of its rows is visible, an empty group included.
 * Returns the number of visible rows.
 */
export function applyQuery<R extends FilterRow>(rows: R[], groups: FilterGroup<R>[], query: string): number {
  let shown = 0;
  for (const row of rows) {
    row.hidden = !matchesQuery(row, query);
    if (!row.hidden) shown++;
  }
  for (const group of groups) group.hidden = !group.rows.some((row) => !row.hidden);
  return shown;
}
