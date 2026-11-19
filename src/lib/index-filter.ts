/** The index filter's matching rule, shared by the client script (`src/scripts/index-filter.ts`) and its tests. */

/** The query's terms: lower-cased, split on white space, empty terms dropped. */
export const queryTerms = (query: string): string[] => query.toLowerCase().split(/\s+/).filter(Boolean);

/** True when every term of the query occurs in the row's name or text (case-insensitive); an empty query matches. */
export function matchesQuery(row: { name: string; text: string }, query: string): boolean {
  const name = row.name.toLowerCase();
  const text = row.text.toLowerCase();
  return queryTerms(query).every((term) => name.includes(term) || text.includes(term));
}
