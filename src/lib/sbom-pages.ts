/** The SBOM page: package links, licence cells, the licence summary and the table rows. */
import type { SbomPackage } from '../loaders/sbom';
import { t } from './i18n';
import { escapeHtml } from './inline';
import type { IndexRow } from './index-table';

const NOT_STATED = new Set(['', 'NOASSERTION', 'NONE']);
const OPERATORS = new Set(['AND', 'OR', 'WITH']);
/** An SPDX licence id or licence reference: letters, digits, `.`, `-` and a trailing `+`. */
const LICENCE_ID = /^[A-Za-z0-9.-]+\+?$/;

/** The package page of a purl's registry: npm, NuGet or GitHub; undefined for any other type. */
export function registryUrl(purl: string): string | undefined {
  const m = /^pkg:([a-z]+)\/(.+?)(?:@([^?#]+))?(?:[?#].*)?$/.exec(purl);
  if (!m) return undefined;
  const [, type, path, version] = m;
  const name = decodeURIComponent(path);
  if (type === 'npm') return `https://www.npmjs.com/package/${name}${version ? `/v/${decodeURIComponent(version)}` : ''}`;
  if (type === 'nuget') return `https://www.nuget.org/packages/${name}${version ? `/${decodeURIComponent(version)}` : ''}`;
  if (type === 'github') return `https://github.com/${name}`;
  return undefined;
}

const isNuget = (p: SbomPackage) => p.purl.startsWith('pkg:nuget/');

/**
 * A package's declared licence as inline HTML. Each SPDX id links to its spdx.org page, operators
 * and parentheses stay as written. A NuGet licence file (`LicenseRef-...`) links to the package's
 * licence page on nuget.org; another licence reference stays plain. NOASSERTION shows as not stated.
 */
export function licenceHtml(p: SbomPackage, locals?: App.Locals): string {
  const expr = p.licence.trim();
  if (NOT_STATED.has(expr)) return `<span class="sbom-none">${escapeHtml(t('site.sbom.notStated', undefined, locals))}</span>`;
  return expr
    .split(/(\s+|[()])/)
    .filter((part) => part !== '')
    .map((part) => {
      if (/^\s+$/.test(part) || part === '(' || part === ')' || OPERATORS.has(part) || !LICENCE_ID.test(part)) return escapeHtml(part);
      if (part.startsWith('LicenseRef-')) {
        if (!isNuget(p)) return escapeHtml(part);
        const href = `https://www.nuget.org/packages/${p.name}/${p.version}/license`;
        return `<a href="${escapeHtml(href)}">${escapeHtml(t('site.sbom.licenceFile', undefined, locals))}</a>`;
      }
      return `<a href="https://spdx.org/licenses/${escapeHtml(part.replace(/\+$/, ''))}.html">${escapeHtml(part)}</a>`;
    })
    .join('');
}

/** `LicenseRef` for any licence reference, else the expression as written. */
const summaryKey = (licence: string) => (licence.trim().startsWith('LicenseRef-') ? 'LicenseRef' : licence.trim());

/** Packages per licence, most first (ties by name), and the count of packages that state none. */
export function licenceSummary(packages: readonly SbomPackage[]): { licences: { licence: string; count: number }[]; notStated: number } {
  const counts = new Map<string, number>();
  let notStated = 0;
  for (const p of packages) {
    if (NOT_STATED.has(p.licence.trim())) {
      notStated++;
      continue;
    }
    const key = summaryKey(p.licence);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const licences = [...counts].map(([licence, count]) => ({ licence, count })).sort((a, b) => b.count - a.count || (a.licence < b.licence ? -1 : 1));
  return { licences, notStated };
}

/** Rows of an SBOM table: Name (linked to its registry page), Version (code), Licence. */
export function sbomRows(packages: readonly SbomPackage[], locals?: App.Locals): IndexRow[] {
  return packages.map((p) => {
    const href = registryUrl(p.purl);
    return {
      name: p.name,
      ...(href ? { href } : {}),
      text: `${p.version} ${p.licence}`.toLowerCase(),
      cells: { version: { text: p.version, mono: true }, licence: { html: licenceHtml(p, locals) } },
    };
  });
}
