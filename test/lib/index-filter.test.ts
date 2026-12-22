import { expect, test } from 'vitest';
import { applyQuery } from '../../src/lib/index-filter';

const page = () => {
  const flag = { name: 'STORY_FLAG', text: 'Checks a story flag' };
  const elapsed = { name: 'STORY_ELAPSED', text: 'Fires after a time' };
  const setFlag = { name: 'SET_FLAG', text: 'Sets a story flag' };
  const speech = { name: 'SPEECH', text: 'Plays a speech' };
  const rows = [flag, elapsed, setFlag, speech];
  // Two sections, each with family grids, the way the story page nests them.
  const events = { rows: [flag, elapsed] };
  const rewards = { rows: [setFlag, speech] };
  const groups = [events, { rows: [flag] }, { rows: [elapsed] }, rewards, { rows: [setFlag] }, { rows: [speech] }];
  return { rows, groups, events, rewards };
};

test('applyQuery hides unmatched rows and the groups left without a visible row', () => {
  const { rows, groups, events, rewards } = page();
  expect(applyQuery(rows, groups, 'speech')).toBe(1);
  expect(rows.map((r) => r.hidden)).toEqual([true, true, true, false]);
  expect(events.hidden).toBe(true);
  expect(rewards.hidden).toBe(false);
  expect(groups.map((g) => g.hidden)).toEqual([true, true, true, false, true, false]);
});

test('applyQuery matches the description text and shows everything again for an empty query', () => {
  const { rows, groups } = page();
  expect(applyQuery(rows, groups, 'story flag')).toBe(2);
  expect(groups.map((g) => g.hidden)).toEqual([false, false, true, false, false, true]);
  expect(applyQuery(rows, groups, '')).toBe(4);
  expect(groups.every((g) => !g.hidden)).toBe(true);
  expect(rows.every((r) => !r.hidden)).toBe(true);
});

test('applyQuery hides an empty group and works without groups (table pages)', () => {
  const rows = [{ name: 'Max_Speed', text: '' }];
  const empty = { rows: [] };
  expect(applyQuery(rows, [empty], '')).toBe(1);
  expect(empty.hidden).toBe(true);
  expect(applyQuery(rows, [], 'nothing')).toBe(0);
  expect(rows[0].hidden).toBe(true);
});
