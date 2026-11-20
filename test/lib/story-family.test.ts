import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parse } from 'yaml';
import { describe, expect, test } from 'vitest';
import {
  FAMILY_ORDER,
  booleanParamLabel,
  groupByFamily,
  paramLabel,
  shortParamLabel,
  storyAnchor,
  storyCategory,
  storyFamily,
} from '../../src/lib/story-family';

describe('storyFamily', () => {
  test('names map to the editor families', () => {
    expect(storyFamily('event', 'STORY_FLAG')).toBe('flag');
    expect(storyFamily('reward', 'SET_FLAG')).toBe('flag');
    expect(storyFamily('event', 'STORY_LAND_TACTICAL')).toBe('battle');
    expect(storyFamily('reward', 'BOMBARD_DELAY')).toBe('battle');
    expect(storyFamily('reward', 'SPEECH')).toBe('media');
    expect(storyFamily('reward', 'SCREEN_TEXT')).toBe('media');
    expect(storyFamily('event', 'STORY_ELAPSED')).toBe('timing');
    expect(storyFamily('reward', 'TRIGGER_EVENT')).toBe('control');
  });

  test('precedence follows the editor: flag before battle, battle before media, media before control', () => {
    // FLAG and VICTORY: flag wins.
    expect(storyFamily('reward', 'VICTORY_FLAG')).toBe('flag');
    // MOVIE and VICTORY: battle wins.
    expect(storyFamily('reward', 'ENABLE_CAMPAIGN_VICTORY_MOVIE')).toBe('battle');
    // DIALOG and ACTIVATE: media wins.
    expect(storyFamily('reward', 'ACTIVATE_RETRY_DIALOG')).toBe('media');
    // TIME and EVENT: timing wins.
    expect(storyFamily('event', 'STORY_OBJECTIVE_TIMEOUT')).toBe('timing');
  });

  test('an unknown name falls back to the category family', () => {
    expect(storyFamily('reward', 'CREDITS')).toBe('reward');
    expect(storyFamily('event', 'STORY_ACCUMULATE')).toBe('event');
    expect(storyFamily('event', '')).toBe('event');
    expect(storyFamily('reward', 'set_flag')).toBe('flag');
  });

  test('storyCategory knows the two story enums only', () => {
    expect(storyCategory('StoryEventType')).toBe('event');
    expect(storyCategory('StoryRewardType')).toBe('reward');
    expect(storyCategory('StoryDialogCommand')).toBeUndefined();
  });

  test('groupByFamily keeps the family order and sorts by name', () => {
    const groups = groupByFamily('reward', [{ name: 'SPEECH' }, { name: 'CREDITS' }, { name: 'SET_FLAG' }, { name: 'INCREMENT_FLAG' }, { name: 'ADD' }]);
    expect(groups.map((g) => g.family)).toEqual(['flag', 'media', 'reward']);
    expect(groups[0].values.map((v) => v.name)).toEqual(['INCREMENT_FLAG', 'SET_FLAG']);
    expect(groups[2].values.map((v) => v.name)).toEqual(['ADD', 'CREDITS']);
    expect(FAMILY_ORDER).toHaveLength(7);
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

  test('a second card with a taken slug gets the category prefix', () => {
    const taken = new Set<string>();
    expect(storyAnchor('STORY_OBJECTIVE_TIMEOUT', taken, 'event')).toBe('story_objective_timeout');
    expect(storyAnchor('STORY_OBJECTIVE_TIMEOUT', taken, 'reward')).toBe('reward-story_objective_timeout');
    expect(storyAnchor('STORY_OBJECTIVE_TIMEOUT', taken, 'reward')).toBe('reward-story_objective_timeout-1');
  });
});

describe('the schema story enums', () => {
  const dir = join(import.meta.dirname, '..', '..', '.cache', 'schema', 'v2.3.1', 'eaw', 'enums');
  const load = async (name: string) => (parse(await readFile(join(dir, `${name}.yaml`), 'utf8')) as { values: { name: string }[] }).values.map((v) => v.name);

  // Needs the schema cache a build leaves behind; skipped (and shown as skipped) without it.
  test.skipIf(!existsSync(join(dir, 'StoryEventType.yaml')))('only STORY_OBJECTIVE_TIMEOUT is in both enums', async () => {
    const rewards = new Set(await load('StoryRewardType'));
    expect((await load('StoryEventType')).filter((n) => rewards.has(n))).toEqual(['STORY_OBJECTIVE_TIMEOUT']);
  });
});
