import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';
import {
  buildCatalogue,
  buildRules,
  formatId,
  groupNumber,
  parseCrossTagRule,
  parseDiagnosticIds,
  parseGroups,
  parseHandler,
  readCommit,
  splitClasses,
  // @ts-expect-error plain ESM script without types
} from '../tools/diagnostics-bridge/bridge.mjs';
import { loadDiagnostics } from '../src/loaders/sarif';

const FIX = join(__dirname, 'fixtures', 'lsp-mini');
const read = (f: string) => readFile(join(FIX, f), 'utf8');

async function build() {
  return buildRules({
    idsSource: await read('DiagnosticIds.cs'),
    groupSource: await read('DiagnosticGroup.cs'),
    handlerSources: [await read('MiniHandler.cs')],
    crossTagSources: [await read('MiniRules.cs')],
  });
}

const dirs: string[] = [];
afterEach(async () => {
  while (dirs.length) await rm(dirs.pop()!, { recursive: true, force: true });
});

test('parses ids with summary, remarks and retired', async () => {
  const ids = parseDiagnosticIds(await read('DiagnosticIds.cs'));
  expect(ids.map((i: { name: string }) => i.name)).toEqual([
    'DurationBelowOneSecond',
    'RetiredRule',
    'RetiredObsolete',
    'Undocumented',
    'MiniEitherOr',
    'MiniFactRule',
  ]);
  const [dur, retired, obsolete, bare] = ids;
  expect(dur).toMatchObject({ group: 'Values', number: 7, retired: false });
  expect(dur.summary).toBe('A duration below one second. The engine reads `Foo` as whole seconds; see Other.');
  expect(dur.remarks).toBe('First paragraph of the remarks.\n\nSecond paragraph, with a value of `< 1`.');
  expect(retired.retired).toBe(true);
  expect(retired.summary).toBe('No longer raised: it was the `Foo` rule. Kept so a suppression stays inert.');
  // an attribute and a wrapped declaration do not detach the doc block
  expect(obsolete).toMatchObject({ name: 'RetiredObsolete', number: 9, retired: true });
  expect(obsolete.summary).toBe('RETIRED in 0.5.0 - never reuse the number. It flagged a thing.');
  expect(bare).toMatchObject({ summary: '', remarks: '', retired: false });
});

test('ids are formatted aetswg-GGG-NNNN', async () => {
  expect(formatId(3, 7)).toBe('aetswg-003-0007');
  const groups = parseGroups(await read('DiagnosticGroup.cs'));
  expect(groupNumber(groups, 'CrossTag')).toBe(7);
  expect(() => groupNumber(groups, 'Nope')).toThrow(/Nope/);
});

test('handler binding yields validationId on the rule', async () => {
  expect(parseHandler(await read('MiniHandler.cs'))).toEqual({
    defaultId: 'MiniFactRule',
    validationId: 'mini-validation',
    factType: 'MiniFact',
  });
  expect(parseHandler('class X { }')).toEqual({});
  const { rules } = await build();
  expect(rules.find((r: { name: string }) => r.name === 'MiniFactRule').properties.validationId).toBe('mini-validation');
});

test('cross-tag rule tags and elements reach the rule', async () => {
  const { ruleClasses } = parseCrossTagRule(await read('MiniRules.cs'));
  const either = ruleClasses.find((c: { className: string }) => c.className === 'MiniEitherOrRule');
  expect(either.tags).toEqual(['Can_Do_A', 'Can_Do_B']);
  expect(either.elements).toEqual(['combat_bonus_ability', 'other_ability']);
  expect(either.ids).toEqual(['MiniEitherOr']);

  const { rules, warnings } = await build();
  const byName = (n: string) => rules.find((r: { name: string }) => r.name === n);
  expect(byName('MiniEitherOr').properties.tags).toEqual(['Can_Do_A', 'Can_Do_B']);
  expect(byName('MiniEitherOr').properties.elements).toEqual(['combat_bonus_ability', 'other_ability']);
  // the fact-backed class reaches its rule through the handler that serves its fact
  expect(byName('MiniFactRule').properties.tags).toEqual(['Can_Do_A', 'Can_Do_B', 'Heal_Range']);
  expect(byName('MiniFactRule').properties.elements).toEqual(['heal_ability']);
  expect(byName('Undocumented').properties.tags).toBeUndefined();
  expect(warnings).toEqual([expect.stringContaining('OrphanRule')]);
});

test('output validates: every rule has id, name, helpUri; no defaultConfiguration', async () => {
  const { rules } = await build();
  const doc = buildCatalogue(rules, 'abc1234');
  expect(doc.version).toBe('2.1.0');
  expect(doc.runs[0].tool.driver).toMatchObject({ name: 'aetswg', version: 'abc1234' });
  expect(doc.runs[0].results).toEqual([]);
  const ids = doc.runs[0].tool.driver.rules.map((r: { id: string }) => r.id);
  expect(ids).toEqual(['aetswg-001-0001', 'aetswg-003-0007', 'aetswg-003-0008', 'aetswg-003-0009', 'aetswg-007-0002', 'aetswg-007-0003']);
  for (const r of doc.runs[0].tool.driver.rules) {
    expect(r.name).toBeTruthy();
    expect(r.helpUri).toBe(`https://aet-sweaw-modding.readthedocs.io/eaw-edit/diagnostics/${r.id}/`);
    expect(r).not.toHaveProperty('defaultConfiguration');
  }
  const dur = doc.runs[0].tool.driver.rules[1];
  expect(dur.shortDescription.text).toBe('A duration below one second.');
  expect(dur.fullDescription.text).toContain('First paragraph of the remarks.');
  const bare = doc.runs[0].tool.driver.rules[0];
  expect(bare).not.toHaveProperty('shortDescription');
  expect(bare).not.toHaveProperty('fullDescription');
  expect(bare.properties.retired).toBeUndefined();
  expect(doc.runs[0].tool.driver.rules[2].properties.retired).toBe(true);
  expect(doc.runs[0].tool.driver.rules[3].properties.retired).toBe(true);

  // the project's own loader accepts it
  const dir = await mkdtemp(join(tmpdir(), 'bridge-'));
  dirs.push(dir);
  const file = join(dir, 'out.sarif.json');
  await writeFile(file, JSON.stringify(doc));
  const warnings: string[] = [];
  const loaded = await loadDiagnostics(file, (m) => warnings.push(m));
  expect(warnings).toEqual([]);
  expect(loaded.toolVersion).toBe('abc1234');
  expect(loaded.rules).toHaveLength(6);
});

test('a file with several handlers yields one binding each', () => {
  const src = `public sealed class A : XmlDiagnosticsHandler<AFact>
{
    public override DiagnosticId? DefaultId => DiagnosticIds.One;
}

public sealed class B : XmlDiagnosticsHandler<BFact>
{
    public override DiagnosticId? DefaultId => DiagnosticIds.Two;
    public override string ValidationId => "b";
}`;
  expect(splitClasses(src).map(parseHandler)).toEqual([
    { defaultId: 'One', factType: 'AFact' },
    { defaultId: 'Two', validationId: 'b', factType: 'BFact' },
  ]);
});

describe('readCommit', () => {
  async function repo(head: string, extra?: Record<string, string>) {
    const dir = await mkdtemp(join(tmpdir(), 'bridge-git-'));
    dirs.push(dir);
    await mkdir(join(dir, '.git', 'refs', 'heads'), { recursive: true });
    await writeFile(join(dir, '.git', 'HEAD'), head);
    for (const [p, c] of Object.entries(extra ?? {})) await writeFile(join(dir, '.git', p), c);
    return dir;
  }
  const sha = '0123456789abcdef0123456789abcdef01234567';

  test('loose ref', async () => {
    const dir = await repo('ref: refs/heads/main\n', { 'refs/heads/main': `${sha}\n` });
    expect(await readCommit(dir)).toBe('0123456');
  });
  test('packed ref and detached head', async () => {
    const packed = await repo('ref: refs/heads/main\n', { 'packed-refs': `# pack-refs\n${sha} refs/heads/main\n` });
    expect(await readCommit(packed)).toBe('0123456');
    expect(await readCommit(await repo(`${sha}\n`))).toBe('0123456');
  });
  test('unknown when unreadable', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'bridge-nogit-'));
    dirs.push(dir);
    expect(await readCommit(dir)).toBe('unknown');
  });
});
