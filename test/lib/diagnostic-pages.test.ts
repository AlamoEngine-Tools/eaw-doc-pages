import { afterAll, beforeAll, expect, test } from 'vitest';
import { diagnosticPaths, isGroupProps, ruleRail } from '../../src/lib/diagnostic-pages';
import { loadFixture, type Fixture } from '../components/helpers';

let fx: Fixture;
beforeAll(async () => (fx = await loadFixture()));
afterAll(() => fx.dispose());

const rule = (id: string) => fx.model.diagnostics.find((r) => r.id === id)!;
const rows = (id: string) => ruleRail(rule(id), fx.model).rows;

test('a full rule yields Group, Level, Rule, Tag and Owner rows', () => {
  const r = rows('aetswg-003-0069');
  expect(r).toContainEqual({ key: 'Group', value: 'Values' });
  expect(r).toContainEqual({ key: 'Level', value: 'Warning' });
  expect(r).toContainEqual({ key: 'Rule', value: 'range-check' });
  expect(r.filter((x) => x.key === 'Tag').map((x) => x.value)).toEqual([
    { kind: 'xmlTag', name: 'values' },
    { kind: 'xmlTag', name: 'range' },
  ]);
  expect(r.filter((x) => x.key === 'Owner').map((x) => x.value)).toEqual([{ kind: 'xmlType', name: 'Faction' }]);
});

test('a rule without level or validation id yields neither row', () => {
  const r = rows('aetswg-001-0001');
  expect(r.map((x) => x.key)).toEqual(['Group']);
});

test('one path per rule and per group, the group slugged, props telling them apart', () => {
  const paths = diagnosticPaths(fx.model);
  const rules = paths.filter((p) => !isGroupProps(p.props));
  const groups = paths.filter((p) => isGroupProps(p.props));
  expect(rules.map((p) => p.params.id).sort()).toEqual(fx.model.diagnostics.map((r) => r.id).sort());
  expect(groups.map((p) => p.params.id)).toContain('values');
  expect(groups.map((p) => p.params.id)).toContain('syntax');
  expect(new Set(paths.map((p) => p.params.id)).size).toBe(paths.length);
});

test('an empty catalogue has no paths', () => {
  expect(diagnosticPaths({ ...fx.model, diagnostics: [] })).toEqual([]);
});
