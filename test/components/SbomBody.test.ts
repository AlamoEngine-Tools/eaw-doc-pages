import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { beforeAll, expect, test } from 'vitest';
import SbomBody from '../../src/components/SbomBody.astro';
import SourceNote from '../../src/components/SourceNote.astro';
import { isReleasePin, parseSpdx, type SbomModel } from '../../src/loaders/sbom';
import { render } from './helpers';

const fixtures = join(import.meta.dirname, '..', 'fixtures', 'sbom-mini');
const read = async (file: string) => ({ ...parseSpdx(JSON.parse(await readFile(join(fixtures, file), 'utf8')), file), url: `https://example.test/${file}` });

let sbom: SbomModel;
beforeAll(async () => {
  sbom = {
    release: 'v0.5.2',
    version: '0.5.2',
    extension: await read('aet-eaw-edit-0.5.2.sbom.spdx.json'),
    server: await read('PG.StarWarsGame.LSP.Server-0.5.2-win-x64.sbom.spdx.json'),
  };
});

test('one section per document, each with its download link, licence summary and package rows', async () => {
  const html = await render(SbomBody, { sbom });
  expect(html).toMatch(/<h2[^>]*id="sbom-extension"/);
  expect(html).toMatch(/<h2[^>]*id="sbom-server"/);
  expect(html).toContain('href="https://example.test/aet-eaw-edit-0.5.2.sbom.spdx.json"');
  expect(html).toContain('MIT <span class="sbom-count">2</span>');
  expect(html).toContain('Not stated <span class="sbom-count">2</span>');
  expect(html).toContain('Licence file <span class="sbom-count">1</span>');
  expect(html).toContain('href="https://www.npmjs.com/package/@babel/runtime/v/7.29.7"');
  expect(html).toContain('href="https://www.nuget.org/packages/OmniSharp.Extensions.JsonRpc/0.19.11/license"');
  // One filter over both tables: 5 + 4 packages.
  expect(html.match(/<table/g)).toHaveLength(2);
  expect(html.match(/class="index-filter/g)?.length ?? 0).toBeGreaterThanOrEqual(1);
});

test('a document the release lacks shows a muted line instead of a table', async () => {
  const html = await render(SbomBody, { sbom: { ...sbom, server: undefined } });
  expect(html.match(/<table/g)).toHaveLength(1);
  expect(html).toContain('Release 0.5.2: no SBOM');
});

test('a release pin is a version tag, not a commit', () => {
  expect(isReleasePin('v0.6.0')).toBe(true);
  expect(isReleasePin('88d7d1a62da6cbfcb21fa823c81922ae74434dab')).toBe(false);
});

test('SourceNote for a release', async () => {
  expect(await render(SourceNote, { kind: 'release', version: '0.5.2', href: '#' })).toContain('Source: pg-starwarsgame-lsp release 0.5.2');
});
