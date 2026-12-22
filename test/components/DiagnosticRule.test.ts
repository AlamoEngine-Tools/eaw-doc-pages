import { afterAll, beforeAll, expect, test } from 'vitest';
import DiagnosticRule from '../../src/components/DiagnosticRule.astro';
import { loadFixture, render, type Fixture } from './helpers';

let fx: Fixture;
beforeAll(async () => (fx = await loadFixture()));
afterAll(() => fx.dispose());

const rule = (id: string) => fx.model.diagnostics.find((r) => r.id === id)!;

test('diagnosticRuleWithoutDescriptionHasNoEmptySection', async () => {
  const html = await render(DiagnosticRule, { rule: rule('aetswg-001-0001'), index: fx.index, typeNames: [], card: true });
  expect(html).not.toMatch(/<dt[^>]*>[^<]*<\/dt>\s*<dd[^>]*>\s*<\/dd>/);
  expect(html).toContain('aetswg-001-0001');
  expect(html).not.toMatch(/<dt[^>]*>Level</);
  expect(html).not.toMatch(/<dt[^>]*>Tags</);
  expect(html).not.toMatch(/<dt[^>]*>Elements</);
  expect(html).not.toContain('Retired');
});

test('DiagnosticRule renders the full rule with links and the suppression snippet', async () => {
  const typeNames = fx.model.xml.types.map((t) => t.typeName);
  const html = await render(DiagnosticRule, {
    rule: rule('aetswg-003-0069'),
    index: fx.index,
    typeNames,
    validationTags: [{ typeName: 'GameObjectType', tag: 'Owner_Faction' }],
    card: true,
  });
  expect(html).toContain('href="/eaw-edit/diagnostics/values/"');
  expect(html).toContain('outside the range');
  expect(html).toContain('href="/xml/types/Faction/"');
  expect(html).toContain('>Unit<');
  expect(html).toContain('href="/xml/tags/Owner_Faction/"');
  expect(html).toContain('Suppression');
  expect(html).toContain('&lt;!-- aetswg:suppress aetswg-003-0069 --&gt;');
  expect(html).toContain('-- aetswg:suppress aetswg-003-0069');
  expect(html).toContain('# aetswg:suppress aetswg-003-0069');
  expect(html).toContain('aetswg:suppress-object');
  expect(html).toContain('aetswg:suppress-file');
  expect(html).toContain('reason::');
  expect(html).toContain('.aetswg/suppressions.json');
  expect(html).not.toContain('&lt;id&gt;');
});

test('DiagnosticRule marks a retired rule', async () => {
  const html = await render(DiagnosticRule, { rule: rule('aetswg-012-0007'), index: fx.index, typeNames: [] });
  expect(html).toContain('starlight-aside');
  expect(html).toContain('Retired');
});

test("the rule's own page has no card and no facts its title and rail say", async () => {
  const html = await render(DiagnosticRule, { rule: rule('aetswg-003-0069'), index: fx.index, typeNames: fx.model.xml.types.map((t) => t.typeName) });
  expect(html).not.toContain('hover-card');
  expect(html).not.toMatch(/<dt[^>]*>(Id|Name|Group|Level|Validation)</);
  expect(html).toContain('outside the range');
  expect(html).toMatch(/<dt[^>]*>Tags</);
  expect(html).toContain('Suppression');
});
