/** What `/eaw-edit/diagnostics/[id]` composes: its static paths (rules and groups) and a rule's facts rail. */
import type { FactGroup } from '../components/FactsRail.astro';
import { groupRules, matchElementToType, type DiagnosticRule } from '../loaders/sarif';
import { diagnosticGroupSlug, type SiteModel } from '../model/site-model';
import { t } from './i18n';

export type RuleGroup = ReturnType<typeof groupRules>[number];
export type DiagnosticProps = { rule: DiagnosticRule } | { group: RuleGroup };

/** True for the props of a group page (the page branches on it). */
export const isGroupProps = (props: DiagnosticProps): props is { group: RuleGroup } => 'group' in props;

/** A group's display name: its catalogue name, else `site.diagnostics.unknownGroup` with its number. */
export const groupName = (g: { group?: string; groupNumber: number }, locals?: App.Locals): string =>
  g.group ?? t('site.diagnostics.unknownGroup', { n: g.groupNumber }, locals);

/** One path per rule (`id` = the rule id) and one per group (`id` = the group slug); none for an empty catalogue. */
export function diagnosticPaths(model: SiteModel): { params: { id: string }; props: DiagnosticProps }[] {
  return [
    ...model.diagnostics.map((rule) => ({ params: { id: rule.id }, props: { rule } })),
    ...groupRules(model.diagnostics).map((group) => ({ params: { id: diagnosticGroupSlug(group) }, props: { group } })),
  ];
}

/** `Diagnostic`: Group, Level (when known), Rule (the validation id, when present), then Tag and Owner rows. */
export function ruleRail(rule: DiagnosticRule, model: SiteModel, locals?: App.Locals): FactGroup {
  const typeNames = model.xml.types.map((x) => x.typeName);
  const owners = [...new Set(rule.elements.map((e) => matchElementToType(e, typeNames)).filter((x): x is string => !!x))];
  const level = rule.level && rule.level !== 'none' ? rule.level : undefined;
  return {
    title: t('site.rail.diagnostic', undefined, locals),
    icon: 'approve-check',
    rows: [
      { key: t('site.rail.group', undefined, locals), value: groupName(rule, locals) },
      ...(level ? [{ key: t('site.rail.level', undefined, locals), value: t(`site.severity.${level}`, undefined, locals) }] : []),
      ...(rule.validationId ? [{ key: t('site.rail.rule', undefined, locals), value: rule.validationId }] : []),
      ...rule.tags.map((tag) => ({ key: t('site.rail.tag', undefined, locals), value: { kind: 'xmlTag' as const, name: tag } })),
      ...owners.map((name) => ({ key: t('site.rail.owner', undefined, locals), value: { kind: 'xmlType' as const, name } })),
    ],
  };
}
