/** Facts-rail groups that several generated pages share. */
import type { FactGroup } from '../components/FactsRail.astro';
import type { DiagnosticRule } from '../loaders/sarif';
import { shortRef } from '../loaders/schema-fetch';
import { t } from './i18n';

type Row = FactGroup['rows'][number];

/** `Source`: the schema version, then the file (and line) when given. */
export function sourceGroup(schemaTag: string, locals?: App.Locals, files: { file: string; line?: number }[] = []): FactGroup {
  const rows: Row[] = [{ key: t('site.rail.schema', undefined, locals), value: shortRef(schemaTag) }];
  if (files.length === 1) {
    rows.push({ key: t('site.rail.file', undefined, locals), value: files[0].file });
    if (files[0].line) rows.push({ key: t('site.rail.line', undefined, locals), value: String(files[0].line) });
  } else {
    for (const f of files) rows.push({ key: t('site.rail.file', undefined, locals), value: f.line ? `${f.file}:${f.line}` : f.file });
  }
  return { title: t('site.rail.source', undefined, locals), icon: 'github', rows };
}

/** `Editor`: one `Checks` row per rule, then `Completion: yes` when the editor completes the value. */
export function editorGroup(rules: DiagnosticRule[], completes: boolean, locals?: App.Locals): FactGroup {
  const rows: Row[] = rules.map((d) => ({
    key: t('site.rail.checks', undefined, locals),
    value: { kind: 'diagnostic', name: d.id, level: d.level },
  }));
  if (completes) rows.push({ key: t('site.rail.completion', undefined, locals), value: t('site.value.yes', undefined, locals) });
  return { title: t('site.rail.editor', undefined, locals), icon: 'extensions', rows };
}

/** A count formatted for the page language. */
export const formatCount = (n: number, lang = 'en') => new Intl.NumberFormat(lang).format(n);
