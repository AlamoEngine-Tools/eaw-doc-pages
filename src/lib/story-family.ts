/**
 * Story event and reward values as the story graph editor shows them: the colour family a value
 * belongs to and the label of each parameter row. Ported from the extension's `stepColor()`
 * (storyGraph.tsx) and `storyGraph/paramLabels.ts`; the regexes and their precedence are the
 * editor's, so a value takes the same colour on the site as on the canvas.
 */

export type StoryCategory = 'event' | 'reward';
export type StoryFamily = 'flag' | 'battle' | 'media' | 'timing' | 'control' | 'reward' | 'event';

/** The families in the editor's precedence order (first match wins); the two fallbacks last. */
export const FAMILY_ORDER: readonly StoryFamily[] = ['flag', 'battle', 'media', 'timing', 'control', 'reward', 'event'];

const RULES: [RegExp, StoryFamily][] = [
  [/FLAG/, 'flag'],
  [/TACTICAL|VICTORY|MISSION|LAND|SPACE|BATTLE|CONQUER|BOMBARD/, 'battle'],
  [/DIALOG|SPEECH|NOTIF|MOVIE|SOUND|MUSIC|CAMERA|SUBTITLE|TEXT/, 'media'],
  [/ELAPSED|TIME|TIMER|CLOCK/, 'timing'],
  [/TRIGGER|RESET|DISABLE|ACTIVATE|ENABLE|EVENT|PLOT|ELEMENT/, 'control'],
];

/** The colour family of a story value: by name first, else the category's own family (rewards green, events blue). */
export function storyFamily(category: StoryCategory, name: string): StoryFamily {
  const n = name.toUpperCase();
  for (const [re, family] of RULES) if (re.test(n)) return family;
  return category === 'reward' ? 'reward' : 'event';
}

/** The category of an enum's values, for the two story enums; undefined for any other enum. */
export function storyCategory(enumName: string): StoryCategory | undefined {
  if (enumName === 'StoryEventType') return 'event';
  if (enumName === 'StoryRewardType') return 'reward';
  return undefined;
}

/** Values grouped by family in `FAMILY_ORDER`, each group sorted by name; empty families left out. */
export function groupByFamily<T extends { name: string }>(category: StoryCategory, values: T[]): { family: StoryFamily; values: T[] }[] {
  const groups = new Map<StoryFamily, T[]>();
  for (const v of values) {
    const family = storyFamily(category, v.name);
    groups.set(family, [...(groups.get(family) ?? []), v]);
  }
  return FAMILY_ORDER.filter((f) => groups.has(f)).map((family) => ({
    family,
    values: [...groups.get(family)!].sort((a, b) => a.name.localeCompare(b.name, 'en')),
  }));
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
 * The anchor of a story value: the heading slug the hand-written page gave it (`STORY_FLAG` ->
 * `story_flag`, GitHub's slug rule for these names). A slug already taken on the page is
 * prefixed with the category (`reward-story_objective_timeout`), so the first card keeps it.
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
