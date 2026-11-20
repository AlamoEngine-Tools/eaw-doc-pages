/** The hover preview of a diagnostic rule page (`/eaw-edit/diagnostics/<id>/preview.json`); rules only, not groups. */
import type { APIRoute } from 'astro';
import { diagnosticPaths, isGroupProps } from '../../../../lib/diagnostic-pages';
import { pageLang } from '../../../../lib/i18n';
import { previewFor, previewResponse } from '../../../../lib/preview';
import type { DiagnosticRule } from '../../../../loaders/sarif';
import { getSiteModel } from '../../../../model/build-context';

export async function getStaticPaths() {
  return diagnosticPaths(await getSiteModel()).filter((p) => !isGroupProps(p.props));
}

export const GET: APIRoute = async ({ props, locals, currentLocale }) =>
  previewResponse(previewFor('diagnostic', (props as { rule: DiagnosticRule }).rule, await getSiteModel(), locals, pageLang(currentLocale)));
