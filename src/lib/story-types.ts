/**
 * Story event and reward types: their display names (the schema's `label`), their families
 * (`data/story-types.json`, a snapshot of the maintainers' review until the schema carries them;
 * `tools/story-types/`), the label of each parameter row (ported from the extension's `storyGraph/paramLabels.ts`), and who
 * uses an enum or type in a parameter.
 */
import data from '../../data/story-types.json';
import type { EnumValue } from '../loaders/xml-types';
import { storyEventUrl, storyRewardUrl, type SiteModel } from '../model/site-model';
import { resolveText } from './text';

export type StoryCategory = 'event' | 'reward';
export type StoryFamily = { id: string; label: string; description: string };

/** The family id of each type, by category. */
const TYPES = data as { families: StoryFamily[] } & Record<StoryCategory, Record<string, string | undefined>>;

/** The enum that lists each category's types. */
export const STORY_ENUMS: Record<StoryCategory, string> = { event: 'StoryEventType', reward: 'StoryRewardType' };
export const STORY_REF_KIND = { event: 'storyEvent', reward: 'storyReward' } as const;
export const STORY_CATEGORIES: readonly StoryCategory[] = ['event', 'reward'];

/** The category of an enum's values, for the two story enums; undefined for any other enum. */
export function storyCategory(enumName: string): StoryCategory | undefined {
  return STORY_CATEGORIES.find((c) => STORY_ENUMS[c] === enumName);
}

/** The display name of a type (`Evaluate Flag`); undefined for one the schema gives none. */
export const storyLabel = (value: Pick<EnumValue, 'label'>, lang: string): string | undefined => resolveText(value.label, lang);

/** The family of a type; undefined for one the snapshot does not know yet. */
export function storyFamily(category: StoryCategory, name: string): StoryFamily | undefined {
  const id = TYPES[category][name];
  return TYPES.families.find((f) => f.id === id);
}

/** The types of a category, in schema order. */
export const storyValues = (model: SiteModel, category: StoryCategory): EnumValue[] =>
  model.xml.enums.find((e) => e.name === STORY_ENUMS[category])?.values ?? [];

export const storyTypeUrl = (category: StoryCategory, name: string): string => (category === 'event' ? storyEventUrl(name) : storyRewardUrl(name));

/** The names of the types with a parameter that names the enum, set, type or kind. */
export function storyTypesUsing(model: SiteModel, target: string): Record<StoryCategory, string[]> {
  const using = (category: StoryCategory) =>
    storyValues(model, category)
      .filter((v) => (v.params ?? []).some((p) => p.enumName === target || p.referenceType === target))
      .map((v) => v.name)
      .sort((a, b) => a.localeCompare(b, 'en'));
  return { event: using('event'), reward: using('reward') };
}

/** The other types of a type's family, by category, sorted by name. */
export function storySiblings(model: SiteModel, category: StoryCategory, name: string): Record<StoryCategory, string[]> {
  const family = storyFamily(category, name);
  const of = (c: StoryCategory) =>
    storyValues(model, c)
      .map((v) => v.name)
      .filter((n) => family && storyFamily(c, n) === family && !(c === category && n === name))
      .sort((a, b) => a.localeCompare(b, 'en'));
  return { event: of('event'), reward: of('reward') };
}

/**
 * A short row label from a parameter description ("Attacker faction." -> "Attacker faction"):
 * the text before the first clause break, or undefined when nothing usable is left.
 */
export function shortParamLabel(description: string | undefined): string | undefined {
  const text = description?.trim();
  if (!text) return undefined;
  const label = text.split(/[(,;.]/)[0].trim();
  return label.length ? label : undefined;
}

/** A boolean parameter's label from a `1 = loop the movie; 0 = ...` description ("Loop the movie"), else undefined. */
export function booleanParamLabel(description: string | undefined): string | undefined {
  if (!description) return undefined;
  const text = /^\s*[01]\s*=\s*([^;.(]+)/.exec(description)?.[1].trim();
  return text ? text[0].toUpperCase() + text.slice(1) : undefined;
}

/**
 * The row label of a parameter: the schema label, else (for a boolean) the `1 = ...` phrase, else
 * the first phrase of the description, else `generic` (the catalogue's `Param N`).
 */
export function paramLabel(param: { label?: string; description?: string; type?: string }, generic: string): string {
  const label = param.label?.trim();
  if (label) return label;
  return (param.type === 'Boolean' ? booleanParamLabel(param.description) : undefined) ?? shortParamLabel(param.description) ?? generic;
}

/**
 * The parameters of a value by position, each with a 0-based position: one the schema gives no
 * position takes the next after the highest given one, so two rows never share a number.
 */
export function positionedParams(value: Pick<EnumValue, 'params'>) {
  const params = value.params ?? [];
  let next = Math.max(-1, ...params.map((p) => p.position ?? -1)) + 1;
  return params.map((param) => ({ param, position: param.position ?? next++ })).sort((a, b) => a.position - b.position);
}

/**
 * The anchor of a story value on the list page: the heading slug the hand-written page gave it
 * (`STORY_FLAG` -> `story_flag`, GitHub's slug rule for these names). A slug already taken on the
 * page is prefixed with the category (`reward-story_objective_timeout`), so the first row keeps it.
 */
export function storyAnchor(name: string, taken: Set<string>, category?: StoryCategory): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9_\- ]/g, '')
    .replace(/ /g, '-');
  let id = slug;
  if (taken.has(id)) id = `${category ?? 'value'}-${slug}`;
  for (let n = 1; taken.has(id); n++) id = `${category ?? 'value'}-${slug}-${n}`;
  taken.add(id);
  return id;
}
