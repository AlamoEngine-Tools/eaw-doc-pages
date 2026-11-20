import { afterAll, beforeAll, expect, test } from 'vitest';
import { diagnosticPaths, groupName, isGroupProps, ruleRail } from '../../src/lib/diagnostic-pages';
import { diagnosticGroupUrl } from '../../src/model/site-model';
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

test('a group without a name is named and slugged from its number', () => {
  const unnamed = { groupNumber: 99 };
  expect(groupName(unnamed)).toBe('Group 99');
  expect(diagnosticGroupUrl(unnamed)).toBe('/eaw-edit/diagnostics/group-99/');
  expect(groupName({ group: 'Values', groupNumber: 3 })).toBe('Values');
  expect(diagnosticGroupUrl({ group: 'Values', groupNumber: 3 })).toBe('/eaw-edit/diagnostics/values/');
  const model = { ...fx.model, diagnostics: [{ ...rule('aetswg-001-0001'), id: 'aetswg-099-0001', group: undefined, groupNumber: 99 }] };
  expect(diagnosticPaths(model).map((p) => p.params.id)).toEqual(['aetswg-099-0001', 'group-99']);
  expect(ruleRail(model.diagnostics[0], model).rows).toContainEqual({ key: 'Group', value: 'Group 99' });
});
