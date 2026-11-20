import { afterAll, beforeAll, expect, test } from 'vitest';
import DiagnosticsBody from '../../src/components/DiagnosticsBody.astro';
import { groupRules } from '../../src/loaders/sarif';
import { loadFixture, render, type Fixture } from './helpers';

let fx: Fixture;
beforeAll(async () => (fx = await loadFixture()));
afterAll(() => fx.dispose());

test('the index lists each group with its count and links to the group page', async () => {
  const groups = groupRules(fx.model.diagnostics);
  const html = await render(DiagnosticsBody, { groups, index: fx.index });
  expect(html).toContain('href="/eaw-edit/diagnostics/values/"');
  expect(html).toContain('href="/eaw-edit/diagnostics/syntax/"');
  expect(html).toMatch(/<th[^>]*scope="col"[^>]*>Rules<\/th>/);
  expect(html).toContain('<td>1</td></tr>');
  expect(html).toContain('type="search"');
  expect(html).not.toContain('Catalogue: none');
});

test('an empty catalogue renders the Catalogue: none line and nothing else', async () => {
  const html = await render(DiagnosticsBody, { groups: [] });
  expect(html).toContain('Catalogue: none');
  expect(html).not.toContain('<table');
});

test('a group page is a rule table: id chip, short description else name', async () => {
  const values = groupRules(fx.model.diagnostics).find((g) => g.group === 'Values')!;
  const html = await render(DiagnosticsBody, { group: values, index: fx.index });
  expect(html).toMatch(/<a class="ref-chip" href="\/eaw-edit\/diagnostics\/aetswg-003-0069\/" data-kind="diagnostic"/);
  expect(html).toContain('data-name="aetswg-003-0069"');
  expect(html).not.toContain('index-table--count');
  expect(html).toContain('>Value is out of range.<');
  const refs = groupRules(fx.model.diagnostics).find((g) => g.group === 'References')!;
  expect(await render(DiagnosticsBody, { group: refs, index: fx.index })).toContain('>MinimalRule<');
  expect(html).not.toContain('aetswg-012-0001 to aetswg-012-2999');
});

test('the Syntax group page carries the parser-error band', async () => {
  const syntax = groupRules(fx.model.diagnostics).find((g) => g.groupNumber === 12)!;
  const html = await render(DiagnosticsBody, { group: syntax, index: fx.index });
  expect(html).toContain('Parser errors aetswg-012-0001 to aetswg-012-2999: mapped from the Loretta parser; no page per id');
  expect(html).toContain('href="/eaw-edit/diagnostics/aetswg-012-0007/"');
});
