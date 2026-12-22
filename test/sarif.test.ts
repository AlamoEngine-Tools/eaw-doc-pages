import { readFileSync } from 'node:fs';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { GROUP_NAMES, groupRules, loadDiagnostics, matchElementToType } from '../src/loaders/sarif';

const FIXTURE = join(__dirname, 'fixtures', 'diagnostics-mini.sarif.json');

async function load() {
  const warnings: string[] = [];
  const result = await loadDiagnostics(FIXTURE, (m) => warnings.push(m));
  return { ...result, warnings };
}

test('minimalRuleParses', async () => {
  const { rules } = await load();
  const r = rules.find((x) => x.id === 'aetswg-001-0001')!;
  expect(r).toEqual({
    id: 'aetswg-001-0001',
    name: 'MinimalRule',
    group: 'References',
    groupNumber: 1,
    number: 1,
    tags: [],
    elements: [],
    retired: false,
  });
  expect(r.shortDescription).toBeUndefined();
  expect(r.fullDescription).toBeUndefined();
  expect(r.helpUri).toBeUndefined();
  expect(r.level).toBeUndefined();
  expect(r.validationId).toBeUndefined();
});

test('full rule maps every field', async () => {
  const { rules, toolVersion } = await load();
  expect(toolVersion).toBe('1.4.2');
  expect(rules.find((x) => x.id === 'aetswg-003-0069')).toEqual({
    id: 'aetswg-003-0069',
    name: 'ValueOutOfRange',
    group: 'Values',
    groupNumber: 3,
    number: 69,
    shortDescription: 'Value is out of range.',
    fullDescription: 'The value is outside the range allowed by the schema.',
    helpUri: 'https://example.test/docs/aetswg-003-0069',
    level: 'warning',
    validationId: 'range-check',
    tags: ['values', 'range'],
    elements: ['Unit', 'Faction'],
    retired: false,
  });
  const retired = rules.find((x) => x.id === 'aetswg-012-0007')!;
  expect(retired.retired).toBe(true);
  expect(retired.group).toBe('Syntax');
});

test('malformed id is skipped with a warning', async () => {
  const { rules, warnings } = await load();
  expect(rules).toHaveLength(4);
  expect(rules.some((r) => r.id === 'bogus-id')).toBe(false);
  expect(warnings.some((w) => w.includes('bogus-id'))).toBe(true);
});

test('matchElementToType is case-insensitive and ignores underscores', () => {
  expect(matchElementToType('combat_bonus_ability', ['CombatBonusAbility', 'Faction'])).toBe('CombatBonusAbility');
  expect(matchElementToType('nothing', ['Faction'])).toBeUndefined();
});

test('groupRules orders by group then number', async () => {
  const { rules } = await load();
  const groups = groupRules([...rules].reverse());
  expect(groups.map((g) => [g.groupNumber, g.group])).toEqual([
    [1, 'References'],
    [3, 'Values'],
    [7, 'CrossTag'],
    [12, 'Syntax'],
  ]);
  expect(groups[0].rules.map((r) => r.number)).toEqual([1]);
});

test('unknown group number, bad level and malformed files', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'sarif-'));
  const good = join(dir, 'g.json');
  await writeFile(
    good,
    JSON.stringify({
      runs: [{ tool: { driver: { rules: [{ id: 'aetswg-099-0001', name: 'X', defaultConfiguration: { level: 'loud' } }] } } }],
    }),
  );
  const warnings: string[] = [];
  const { rules } = await loadDiagnostics(good, (m) => warnings.push(m));
  // No catalogue text in the loader: the page names an unknown group from its number.
  expect(rules[0].group).toBeUndefined();
  expect(rules[0].groupNumber).toBe(99);
  expect(rules[0].level).toBeUndefined();
  expect(warnings).toHaveLength(2);

  const notJson = join(dir, 'n.json');
  await writeFile(notJson, 'nope');
  await expect(loadDiagnostics(notJson, () => {})).rejects.toThrow(notJson);
  const noRuns = join(dir, 'r.json');
  await writeFile(noRuns, '{}');
  await expect(loadDiagnostics(noRuns, () => {})).rejects.toThrow(noRuns);
});

test('fallbackGroupNamesMatchTheCatalogue', () => {
  // The fallback only fires when a rule lacks `properties.group`; it must name each group the way
  // the catalogue does, or such a rule lands on the wrong group page.
  const sarif = JSON.parse(readFileSync(join(__dirname, '..', 'data', 'diagnostics.sarif.json'), 'utf8'));
  const seen = new Map<number, string>();
  for (const r of sarif.runs[0].tool.driver.rules) {
    const group = r.properties?.group;
    if (typeof group === 'string') seen.set(Number(r.id.slice(7, 10)), group);
  }
  expect(seen.size).toBeGreaterThan(0);
  for (const [number, name] of seen) expect(GROUP_NAMES[number]).toBe(name);
});
