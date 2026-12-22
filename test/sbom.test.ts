import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { licenceHtml, licenceSummary, registryUrl, sbomRows } from '../src/lib/sbom-pages';
import { ensureSbom, parseSpdx, releaseAssetUrl, sbomAssets, sbomRelease, type SbomPackage } from '../src/loaders/sbom';
import { SchemaFetchError } from '../src/loaders/schema-fetch';

const repository = 'AlamoEngine-Tools/pg-starwarsgame-lsp';
const fixtureRoot = join(import.meta.dirname, 'fixtures', 'sbom-mini');
const extensionFile = 'aet-eaw-edit-0.5.2.sbom.spdx.json';
const serverFile = 'PG.StarWarsGame.LSP.Server-0.5.2-win-x64.sbom.spdx.json';

let work: string;
beforeEach(async () => {
  work = await mkdtemp(join(tmpdir(), 'sbom-'));
});
afterEach(() => rm(work, { recursive: true, force: true }));

const readFixture = async (file: string) => JSON.parse(await readFile(join(fixtureRoot, file), 'utf8'));

/** Serves the fixtures at their release URLs; any other URL is a 404. Records each request. */
function fakeFetch(requests: string[] = [], tag = 'v0.5.2') {
  const prefix = `https://github.com/${repository}/releases/download/${tag}/`;
  return (async (input: string | URL | Request) => {
    const url = String(input);
    requests.push(url);
    if (!url.startsWith(prefix)) return new Response('Not Found', { status: 404 });
    try {
      return new Response(new Uint8Array(await readFile(join(fixtureRoot, url.slice(prefix.length)))), { status: 200 });
    } catch {
      return new Response('Not Found', { status: 404 });
    }
  }) as typeof fetch;
}

describe('release and assets', () => {
  test('a version tag is the release; a commit pin uses the version of its package.json', () => {
    expect(sbomRelease('v0.6.0', '0.6.0')).toBe('v0.6.0');
    expect(sbomRelease('0.6.0', '0.6.0')).toBe('v0.6.0');
    expect(sbomRelease('88d7d1a62da6cbfcb21fa823c81922ae74434dab', '0.5.2')).toBe('v0.5.2');
  });

  test('asset names follow the release workflow', () => {
    expect(sbomAssets('0.5.2')).toEqual({ extension: extensionFile, server: serverFile });
  });

  test('the asset URL is the release download URL', () => {
    expect(releaseAssetUrl(repository, 'v0.5.2', extensionFile)).toBe(
      `https://github.com/${repository}/releases/download/v0.5.2/${extensionFile}`,
    );
  });
});

describe('parseSpdx', () => {
  test('reads format, creation date, generator and the packages with a purl', async () => {
    const doc = parseSpdx(await readFixture(extensionFile), extensionFile);
    expect(doc).toMatchObject({ file: extensionFile, spdxVersion: 'SPDX-2.3', created: '2026-11-10T01:08:13Z', tool: 'syft-1.42.3' });
    expect(doc.packages.map((p) => p.name)).toEqual(['@babel/runtime', 'vscode-languageclient', 'dual', 'unlicensed', 'actions/checkout']);
    expect(doc.packages[0]).toEqual({ name: '@babel/runtime', version: '7.29.7', licence: 'MIT', purl: 'pkg:npm/%40babel/runtime@7.29.7' });
  });

  test('a licence expression and a licence reference stay as written', async () => {
    const doc = parseSpdx(await readFixture(serverFile), serverFile);
    const byName = Object.fromEntries(doc.packages.map((p) => [p.name, p.licence]));
    expect(byName['Microsoft.Bcl']).toBe('MS-PL OR Apache-2.0');
    expect(byName['OmniSharp.Extensions.JsonRpc']).toBe('LicenseRef-NuGet-OmniSharp.Extensions.JsonRpc-0.19.11');
    expect(byName.Pfim).toBe('NOASSERTION');
  });

  test('a document that is not SPDX JSON fails naming the file', () => {
    expect(() => parseSpdx({ packages: 'no' }, 'x.spdx.json')).toThrow(SchemaFetchError);
    expect(() => parseSpdx({ packages: 'no' }, 'x.spdx.json')).toThrow(/x\.spdx\.json/);
  });
});

describe('ensureSbom', () => {
  test('downloads both documents of the release and reuses the cache without network', async () => {
    const requests: string[] = [];
    const sbom = await ensureSbom({ repository, tag: '88d7d1a62da6cbfcb21fa823c81922ae74434dab', version: '0.5.2', cacheDir: work, fetch: fakeFetch(requests), warn: () => {} });
    expect(sbom.release).toBe('v0.5.2');
    expect(sbom.version).toBe('0.5.2');
    expect(sbom.extension?.packages).toHaveLength(5);
    expect(sbom.server?.packages).toHaveLength(4);
    expect(sbom.extension?.url).toBe(releaseAssetUrl(repository, 'v0.5.2', extensionFile));
    expect(requests).toHaveLength(2);

    const again: string[] = [];
    await ensureSbom({ repository, tag: 'v0.5.2', version: '0.5.2', cacheDir: work, fetch: fakeFetch(again), warn: () => {} });
    expect(again).toHaveLength(0);
  });

  test('a release without the documents warns and leaves them out', async () => {
    const warnings: string[] = [];
    const sbom = await ensureSbom({ repository, tag: 'v0.6.0', version: '0.6.0', cacheDir: work, fetch: fakeFetch([], 'v0.5.2'), warn: (m) => warnings.push(m), retryDelays: [] });
    expect(sbom).toEqual({ release: 'v0.6.0', version: '0.6.0' });
    expect(warnings).toHaveLength(2);
    expect(warnings[0]).toMatch(/v0\.6\.0/);
  });
});

const pkg = (licence: string, purl = 'pkg:npm/a@1.0.0'): SbomPackage => ({ name: 'a', version: '1.0.0', licence, purl });

describe('licenceHtml', () => {
  test('an SPDX licence id links to its spdx.org page', () => {
    expect(licenceHtml(pkg('MIT'))).toBe('<a href="https://spdx.org/licenses/MIT.html">MIT</a>');
  });

  test('an expression keeps its operators and parentheses and links each id', () => {
    expect(licenceHtml(pkg('(MIT OR Apache-2.0)'))).toBe(
      '(<a href="https://spdx.org/licenses/MIT.html">MIT</a> OR <a href="https://spdx.org/licenses/Apache-2.0.html">Apache-2.0</a>)',
    );
  });

  test('a NuGet licence file links to the licence page of the package on nuget.org', () => {
    const p: SbomPackage = { name: 'OmniSharp.Extensions.JsonRpc', version: '0.19.11', licence: 'LicenseRef-NuGet-OmniSharp.Extensions.JsonRpc-0.19.11', purl: 'pkg:nuget/OmniSharp.Extensions.JsonRpc@0.19.11' };
    expect(licenceHtml(p)).toBe('<a href="https://www.nuget.org/packages/OmniSharp.Extensions.JsonRpc/0.19.11/license">Licence file</a>');
  });

  test('NOASSERTION and an empty licence show as not stated', () => {
    expect(licenceHtml(pkg('NOASSERTION'))).toBe('<span class="sbom-none">Not stated</span>');
    expect(licenceHtml(pkg(''))).toBe('<span class="sbom-none">Not stated</span>');
  });

  test('text outside the SPDX id characters is escaped', () => {
    expect(licenceHtml(pkg('<b>'))).toBe('&lt;b&gt;');
  });
});

describe('registryUrl', () => {
  test('npm, NuGet and GitHub purls link to their package pages', () => {
    expect(registryUrl('pkg:npm/%40babel/runtime@7.29.7')).toBe('https://www.npmjs.com/package/@babel/runtime/v/7.29.7');
    expect(registryUrl('pkg:nuget/Pfim@0.11.4')).toBe('https://www.nuget.org/packages/Pfim/0.11.4');
    expect(registryUrl('pkg:github/actions/checkout@v4')).toBe('https://github.com/actions/checkout');
  });

  test('another package type has no link', () => {
    expect(registryUrl('pkg:pypi/requests@2.0.0')).toBeUndefined();
  });
});

describe('licenceSummary', () => {
  test('counts each licence, most packages first, and counts the packages without one apart', () => {
    const summary = licenceSummary([pkg('MIT'), pkg('ISC'), pkg('MIT'), pkg('NOASSERTION'), pkg('Apache-2.0'), pkg('Apache-2.0'), pkg('Apache-2.0')]);
    expect(summary).toEqual({ licences: [{ licence: 'Apache-2.0', count: 3 }, { licence: 'MIT', count: 2 }, { licence: 'ISC', count: 1 }], notStated: 1 });
  });

  test('every NuGet licence file counts as one licence-file entry', () => {
    const files = ['A', 'B'].map((n) => ({ name: n, version: '1.0.0', licence: `LicenseRef-NuGet-${n}-1.0.0`, purl: `pkg:nuget/${n}@1.0.0` }));
    expect(licenceSummary(files).licences).toEqual([{ licence: 'LicenseRef', count: 2 }]);
  });
});

describe('sbomRows', () => {
  test('a row links the package to its registry page and holds version and licence cells', () => {
    const [row] = sbomRows([{ name: 'Pfim', version: '0.11.4', licence: 'MIT', purl: 'pkg:nuget/Pfim@0.11.4' }]);
    expect(row).toMatchObject({
      name: 'Pfim',
      href: 'https://www.nuget.org/packages/Pfim/0.11.4',
      text: '0.11.4 mit',
      cells: { version: { text: '0.11.4', mono: true }, licence: { html: '<a href="https://spdx.org/licenses/MIT.html">MIT</a>' } },
    });
  });
});
