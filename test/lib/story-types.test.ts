import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parse } from 'yaml';
import { describe, expect, test } from 'vitest';
import sources from '../../sources.json';
import { booleanParamLabel, paramLabel, positionedParams, shortParamLabel, storyAnchor, storyCategory, STORY_CATEGORIES, STORY_ENUMS, storyFamily, storyLabel } from '../../src/lib/story-types';
import type { EnumValue } from '../../src/loaders/xml-types';

describe('names and families', () => {
  test('a type has the name the schema gives it', () => {
    expect(storyLabel({ label: { en: 'Evaluate Flag' } }, 'en')).toBe('Evaluate Flag');
    expect(storyLabel({}, 'en')).toBeUndefined();
  });

  test('a type has its reviewed family', () => {
    expect(storyFamily('reward', 'SET_FLAG')?.label).toBe('Flags and event flow');
    expect(storyFamily('reward', 'MULTIMEDIA')?.id).toBe(storyFamily('reward', 'SPEECH')?.id);
  });

  test('a type the snapshot does not know has no family', () => {
    expect(storyFamily('reward', 'STORY_NEW')).toBeUndefined();
  });

  test('storyCategory knows the two story enums only', () => {
    expect(storyCategory('StoryEventType')).toBe('event');
    expect(storyCategory('StoryRewardType')).toBe('reward');
    expect(storyCategory('StoryDialogCommand')).toBeUndefined();
  });

  test('every type of the snapshot names a family it lists', async () => {
    const data = JSON.parse(await readFile(join(import.meta.dirname, '..', '..', 'data', 'story-types.json'), 'utf8'));
    const ids = new Set(data.families.map((f: { id: string }) => f.id));
    for (const category of ['event', 'reward']) {
      expect(Object.entries(data[category]).filter(([, family]) => !ids.has(family as string))).toEqual([]);
    }
  });
});

describe('positionedParams', () => {
  test('a parameter without a position numbers after the highest given one', () => {
    const params = [{ type: 'Int' }, { position: 1, type: 'Float' }, { position: 0, type: 'Boolean' }];
    expect(positionedParams({ params }).map((r) => [r.position, r.param.type])).toEqual([[0, 'Boolean'], [1, 'Float'], [2, 'Int']]);
    expect(positionedParams({})).toEqual([]);
  });
});

describe('parameter labels', () => {
  test('the schema label wins', () => {
    expect(paramLabel({ label: ' Credits ', description: 'Credit threshold.' }, 'Param 1')).toBe('Credits');
  });

  test('else the first phrase of the description', () => {
    expect(paramLabel({ description: 'Attacker faction. Empty matches any.' }, 'Param 2')).toBe('Attacker faction');
    expect(paramLabel({ description: 'Planet (optional), the target' }, 'Param 2')).toBe('Planet');
    expect(shortParamLabel('. leading break')).toBeUndefined();
    expect(shortParamLabel('   ')).toBeUndefined();
  });

  test('else the generic name', () => {
    expect(paramLabel({}, 'Param 3')).toBe('Param 3');
    expect(paramLabel({ label: '  ', description: '' }, 'Param 4')).toBe('Param 4');
  });

  test('a boolean takes the 1 = phrase', () => {
    expect(booleanParamLabel('1 = loop the movie; 0 = play once')).toBe('Loop the movie');
    expect(booleanParamLabel('Loop flag')).toBeUndefined();
    expect(paramLabel({ type: 'Boolean', description: '1 = loop the movie; 0 = play once' }, 'Param 2')).toBe('Loop the movie');
    expect(paramLabel({ type: 'Boolean', description: 'Loop flag. 1 loops.' }, 'Param 2')).toBe('Loop flag');
    expect(paramLabel({ type: 'Int', description: '1 = loop' }, 'Param 2')).toBe('1 = loop');
  });
});

describe('storyAnchor', () => {
  test('is the hand-written page heading slug', () => {
    const taken = new Set<string>();
    expect(storyAnchor('STORY_FLAG', taken)).toBe('story_flag');
    expect(storyAnchor('FLASH_PLANET_GUI', taken)).toBe('flash_planet_gui');
  });

  test('a second row with a taken slug gets the category prefix', () => {
    const taken = new Set<string>();
    expect(storyAnchor('STORY_OBJECTIVE_TIMEOUT', taken, 'event')).toBe('story_objective_timeout');
    expect(storyAnchor('STORY_OBJECTIVE_TIMEOUT', taken, 'reward')).toBe('reward-story_objective_timeout');
    expect(storyAnchor('STORY_OBJECTIVE_TIMEOUT', taken, 'reward')).toBe('reward-story_objective_timeout-1');
  });
});

describe('the schema story enums', () => {
  const dir = join(import.meta.dirname, '..', '..', '.cache', 'schema', sources.schema.tag, 'eaw', 'enums');
  const values = async (name: string) => (parse(await readFile(join(dir, `${name}.yaml`), 'utf8')) as { values: EnumValue[] }).values;
  const load = async (name: string) => (await values(name)).map((v) => v.name);

  // Needs the schema cache a build leaves behind; skipped (and shown as skipped) without it.
  test.skipIf(!existsSync(join(dir, 'StoryEventType.yaml')))('only STORY_OBJECTIVE_TIMEOUT is in both enums', async () => {
    const rewards = new Set(await load('StoryRewardType'));
    expect((await load('StoryEventType')).filter((n) => rewards.has(n))).toEqual(['STORY_OBJECTIVE_TIMEOUT']);
  });

  test.skipIf(!existsSync(join(dir, 'StoryEventType.yaml')))('every type has a display name and a family', async () => {
    for (const category of STORY_CATEGORIES) {
      const bare = (await values(STORY_ENUMS[category])).filter((v) => !storyLabel(v, 'en') || !storyFamily(category, v.name));
      expect(bare.map((v) => v.name)).toEqual([]);
    }
  });
});
