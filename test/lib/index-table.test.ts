import { expect, test } from 'vitest';
import { matchesQuery } from '../../src/lib/index-filter';
import { byCodePoint, docSummary, firstSentence, letterId, letterStarts, sortRows } from '../../src/lib/index-table';

test('sortRows orders names by code point, not by locale', () => {
  const rows = ['width', 'Zoom', 'Width', 'Texture_Name', '_x', 'Texture'].map((name) => ({ name }));
  expect(sortRows(rows).map((r) => r.name)).toEqual(['Texture', 'Texture_Name', 'Width', 'Zoom', '_x', 'width']);
  expect(byCodePoint('a', 'a')).toBe(0);
  expect(byCodePoint('B', 'a')).toBeLessThan(0);
});

test('sortRows leaves its input unchanged', () => {
  const rows = [{ name: 'b' }, { name: 'a' }];
  sortRows(rows);
  expect(rows.map((r) => r.name)).toEqual(['b', 'a']);
});

test('firstSentence cuts at the first sentence end and collapses white space', () => {
  expect(firstSentence('Maximum speed.  Units per second.')).toBe('Maximum speed.');
  expect(firstSentence('The unit\nmoves. Then it stops.')).toBe('The unit moves.');
  expect(firstSentence('Ends with a question? Yes.')).toBe('Ends with a question?');
  expect(firstSentence('PGCommands.lua, the vanilla library (Data/Scripts/Library/PGCommands.lua). Hand-maintained.')).toBe(
    'PGCommands.lua, the vanilla library (Data/Scripts/Library/PGCommands.lua).',
  );
  expect(firstSentence('Use e.g. a name. Next.')).toBe('Use e.g. a name.');
  expect(firstSentence('No full stop at all')).toBe('No full stop at all');
});

test('firstSentence is undefined for absent or blank text', () => {
  expect(firstSentence(undefined)).toBeUndefined();
  expect(firstSentence('   \n ')).toBeUndefined();
});

test('docSummary is the first sentence of the first paragraph of doc lines', () => {
  expect(docSummary(['', 'Finds a planet', 'by name. Returns nil otherwise.', '', 'Second paragraph.'])).toBe('Finds a planet by name.');
  expect(docSummary([])).toBeUndefined();
});

test('letterStarts marks the first row of each initial; other initials share one anchor', () => {
  const starts = letterStarts(['Alpha', 'Armor', 'Beta', 'Zeta', '_x', 'width'].map((name) => ({ name })));
  expect([...starts.entries()]).toEqual([[0, 'A'], [2, 'B'], [3, 'Z'], [4, '#'], [5, 'W']]);
  expect(letterId('A')).toBe('letter-a');
  expect(letterId('#')).toBe('letter-other');
});

test('matchesQuery: an empty query matches every row', () => {
  expect(matchesQuery({ name: 'max_speed', text: '' }, '')).toBe(true);
  expect(matchesQuery({ name: 'max_speed', text: '' }, '   ')).toBe(true);
});

test('matchesQuery: every whitespace-separated term must match the name or the text', () => {
  const row = { name: 'max_speed', text: 'maximum speed in units per second.' };
  expect(matchesQuery(row, 'speed units')).toBe(true);
  expect(matchesQuery(row, 'max second')).toBe(true);
  expect(matchesQuery(row, 'speed armor')).toBe(false);
});

test('matchesQuery is case-insensitive', () => {
  expect(matchesQuery({ name: 'max_speed', text: 'units per second.' }, 'MAX_Speed UNITS')).toBe(true);
  expect(matchesQuery({ name: 'Max_Speed', text: 'Units' }, 'max units')).toBe(true);
});
