import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { afterAll, beforeAll, expect, test } from 'vitest';
import Ref from '../../src/components/Ref.astro';
import { rawUrl } from '../../src/loaders/schema-fetch';
import { buildRefIndex, type RefIndex } from '../../src/model/refs';
import { loadSiteModel } from '../../src/model/site-model';

const repository = 'AlamoEngine-Tools/eaw-schema';
const tag = 'v2.3.1';
const fixtureRoot = join(import.meta.dirname, '..', 'fixtures');
const prefix = rawUrl(repository, tag, '');
const fakeFetch = (async (input: string | URL | Request) => {
  const rel = String(input).slice(prefix.length);
  return new Response(new Uint8Array(await readFile(join(fixtureRoot, 'schema-mini', rel))), { status: 200 });
}) as typeof fetch;

let cacheDir: string;
let index: RefIndex;
beforeAll(async () => {
  cacheDir = await mkdtemp(join(tmpdir(), 'ref-comp-'));
  const model = await loadSiteModel({
    sources: { schema: { repository, tag }, diagnostics: { file: join(fixtureRoot, 'diagnostics-mini.sarif.json') } },
    cacheDir,
    warn: () => {},
    fetch: fakeFetch,
  });
  index = buildRefIndex(model);
});
afterAll(() => rm(cacheDir, { recursive: true, force: true }));

const render = async (props: Record<string, unknown>) => {
  const container = await AstroContainer.create();
  return container.renderToString(Ref, { props: { index, ...props } });
};

test('a resolved Ref renders a link', async () => {
  const html = await render({ kind: 'xmlType', name: 'Faction' });
  expect(html).toContain('href="/xml/types/Faction/"');
  expect(html).toContain('data-kind="xmlType"');
  expect(html).toContain('>Faction<');
});

test('label overrides the link text', async () => {
  expect(await render({ kind: 'xmlType', name: 'Faction', label: 'the faction' })).toContain('>the faction<');
});

test('strict Ref throws with the source file', async () => {
  await expect(render({ kind: 'xmlType', name: 'Nope', source: { file: 'x.mdx', context: '' } })).rejects.toThrow('x.mdx');
});

test('Ref chip form carries data-kind, icon and label', async () => {
  const html = await render({ kind: 'xmlEnum', name: 'AbilityFlagType', chip: true });
  expect(html).toContain('href="/xml/enums/AbilityFlagType/"');
  expect(html).toContain('data-kind="xmlEnum"');
  expect(html).toContain('ref-chip');
  expect(html).toContain('<svg');
  expect(html).toContain('aria-label="Enum"');
  expect(html).toContain('>AbilityFlagType<');
});

test('Ref chip for an error-level diagnostic carries data-level="error"', async () => {
  const html = await render({ kind: 'diagnostic', name: 'aetswg-003-0069', chip: true, level: 'error' });
  expect(html).toContain('data-kind="diagnostic"');
  expect(html).toContain('data-level="error"');
  expect(html).toContain('data-icon-kind="error"');
  expect(html).toContain('aria-label="Error"');
});

test('a diagnostic chip without level keeps the warning default', async () => {
  const html = await render({ kind: 'diagnostic', name: 'aetswg-003-0069', chip: true });
  expect(html).not.toContain('data-level');
  expect(html).toContain('data-icon-kind="diagnostic"');
});

test('unresolved lenient chip renders text, no link', async () => {
  const html = await render({ kind: 'xmlType', name: 'Nope', strict: false, chip: true });
  expect(html).toContain('ref-chip');
  expect(html).toContain('>Nope<');
  expect(html).not.toContain('href');
});

test('a tag chip carries its preview URL and a kind-and-name title', async () => {
  const html = await render({ kind: 'xmlTag', name: 'Owner_Faction', chip: true });
  expect(html).toContain('data-preview="/xml/tags/Owner_Faction/preview.json"');
  expect(html).toContain('title="Tag: Owner_Faction"');
});

test('a chip of a kind without a preview endpoint has no data-preview', async () => {
  const html = await render({ kind: 'xmlFile', name: 'data/xml/factionfiles.xml', chip: true });
  expect(html).toContain('href="/xml/files/#data-xml-factionfiles-xml"');
  expect(html).not.toContain('data-preview');
});

test('an unresolved chip and a plain link have no data-preview', async () => {
  expect(await render({ kind: 'xmlType', name: 'Nope', strict: false, chip: true })).not.toContain('data-preview');
  expect(await render({ kind: 'xmlType', name: 'Faction' })).not.toContain('data-preview');
});

test('lenient Ref renders the name as text', async () => {
  const html = await render({ kind: 'xmlType', name: 'Nope', strict: false });
  expect(html).toContain('<code');
  expect(html).toContain('>Nope<');
  expect(html).not.toContain('href');
});

test('a chip with icon off keeps swatch, data-kind and title but renders no svg', async () => {
  const html = await render({ kind: 'xmlEnum', name: 'AbilityFlagType', chip: true, icon: false });
  expect(html).toContain('ref-chip__swatch');
  expect(html).toContain('data-kind="xmlEnum"');
  expect(html).not.toContain('<svg');
  expect(html).toContain('title="Enum: AbilityFlagType"');
});
