import { getCollection } from 'astro:content';

let ids: Promise<Set<string>> | undefined;

/**
 * Whether the route entry `id` is a page of the docs collection, as opposed to a generated
 * StarlightPage route. Starlight gives the collection's root `index` the route id `''`.
 */
export async function isHandWritten(id: string): Promise<boolean> {
  ids ??= getCollection('docs').then((entries) => new Set(entries.map((entry) => (entry.id === 'index' ? '' : entry.id))));
  return (await ids).has(id);
}
