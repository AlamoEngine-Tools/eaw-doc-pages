import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeAll, expect, test, vi } from 'vitest';
import {
  groupTagsByName,
  loadXmlSchema,
  referencedBy,
  tagLine,
  tagsUsingEnum,
  tagsWithValidationId,
  type XmlSchema,
} from '../src/loaders/xml';
import { KNOWN_NOTE_KINDS, KNOWN_REFERENCE_KINDS } from '../src/loaders/xml-types';

const fixtureRoot = join(import.meta.dirname, 'fixtures', 'schema-mini');
const fixture = (rel: string) => join(fixtureRoot, rel);

let schema: XmlSchema;
const temps: string[] = [];
beforeAll(async () => {
  schema = await loadXmlSchema(fixture('eaw'), () => {});
});
afterEach(async () => {
  while (temps.length) await rm(temps.pop()!, { recursive: true, force: true });
});

/** A writable copy of the fixture's eaw directory. */
async function copyFixture(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'xml-loader-'));
  temps.push(dir);
  await cp(fixture('eaw'), dir, { recursive: true });
  return dir;
}

test('loads every category of the fixture', () => {
  expect(schema.version).toBe('3.0.0');
  expect(schema.types.map((t) => t.typeName)).toEqual(['Faction', 'GameObjectType']);
  // Faction, GameObjectType and StoryPlotManifest (added for the stem-is-not-a-type test).
  expect(schema.tagFiles.length).toBe(3);
  expect(schema.enums.map((e) => e.name)).toEqual(['AbilityFlagType', 'AbilityType']);
  expect(schema.enums[0].values?.map((v) => v.name)).toEqual(['CAN_BE_SQUASHED', 'WEAPONS_ENABLED_FLAG']);
  expect(schema.references.map((r) => r.name)).toEqual(['StoryFlag', 'StoryBranch']);
  expect(schema.kinds.map((k) => k.kind)).toEqual(['Planet']);
  expect(schema.kinds[0].notes?.[0].kind).toBe('Remark');
  expect(schema.metafiles.map((m) => m.path)).toEqual(['data/xml/factionfiles.xml']);
  expect(schema.metafiles[0].metaFileType).toBe('fileRegistry');
  expect(schema.scannedDirectories).toEqual([]);
});

test('known value lists are exported', () => {
  expect(KNOWN_REFERENCE_KINDS).toContain('textureFile');
  expect(KNOWN_NOTE_KINDS).toEqual(['BuggedInEngine', 'Deprecated', 'Untested', 'Remark', 'Since']);
});

// One group per lower-cased name; owners in type-name order. Canonical spelling: the one most
// owners use, a tie broken by code-point order (here a 1:1 tie, so `Texture_Name`).
test('tagGroupsAreCaseInsensitive', () => {
  const g = groupTagsByName(schema).find((g) => g.key === 'texture_name')!;
  expect(g.owners.map((o) => o.typeName)).toEqual(['Faction', 'GameObjectType']);
  expect(g.owners.map((o) => o.spelling)).toEqual(['Texture_Name', 'texture_name']);
  expect(g.canonical).toBe('Texture_Name');
  expect(g.owners[0].file).toBe('tags/Faction.yaml');
  expect(g.owners[0].line).toBe(7);
  expect(g.owners[1].line).toBe(2);
});

test('canonical spelling is the majority spelling, not the first owner', () => {
  const tag = (t: string) => ({ tag: t, type: 'String' });
  const s: XmlSchema = {
    ...schema,
    tagFiles: [
      { typeName: 'Alpha', file: 'tags/Alpha.yaml', tags: [tag('texture_name'), tag('width')] },
      { typeName: 'Beta', file: 'tags/Beta.yaml', tags: [tag('Texture_Name'), tag('Width')] },
      { typeName: 'Gamma', file: 'tags/Gamma.yaml', tags: [tag('Texture_Name')] },
    ],
  };
  const groups = groupTagsByName(s);
  const texture = groups.find((g) => g.key === 'texture_name')!;
  expect(texture.owners.map((o) => o.typeName)).toEqual(['Alpha', 'Beta', 'Gamma']);
  expect(texture.canonical).toBe('Texture_Name');
  expect(groups.find((g) => g.key === 'width')!.canonical).toBe('Width');
});

test('a tag listed twice in one file keeps one owner, the first, and warns with file and tag', () => {
  const warn = vi.fn();
  const g = groupTagsByName(schema, warn).find((g) => g.key === 'text_id')!;
  expect(g.owners.map((o) => o.typeName)).toEqual(['Faction']);
  expect(g.owners[0].line).toBe(2);
  expect(g.owners[0].entry.type).toBe('NameReference');
  expect(warn).toHaveBeenCalledTimes(1);
  expect(warn).toHaveBeenCalledWith(expect.stringContaining('tags/Faction.yaml'));
  expect(warn).toHaveBeenCalledWith(expect.stringContaining('Text_ID'));
});

test('groups are sorted by key', () => {
  const keys = groupTagsByName(schema).map((g) => g.key);
  expect(keys).toEqual([...keys].sort((a, b) => a.localeCompare(b, 'en')));
});

test('unknownValuesWarnNotFail', async () => {
  const warn = vi.fn();
  const s = await loadXmlSchema(fixture('eaw'), warn);
  expect(s.tagFiles.length).toBe(3);
  expect(warn).toHaveBeenCalledWith(expect.stringContaining('SomethingNew'));
  expect(warn).toHaveBeenCalledWith(expect.stringContaining('tags/Faction.yaml'));
  expect(warn).toHaveBeenCalledWith(expect.stringContaining('Special_Weapon'));
});

test('an unknown key and an unknown note kind warn with file and tag', async () => {
  const dir = await copyFixture();
  const path = join(dir, 'tags', 'Faction.yaml');
  const text = (await readFile(path, 'utf8')).replace(
    '  - tag: Text_ID\n',
    '  - tag: Text_ID\n    futureField: 1\n    notes:\n      - kind: Shiny\n        value: x\n',
  );
  await writeFile(path, text);
  const warn = vi.fn();
  await loadXmlSchema(dir, warn);
  const messages = warn.mock.calls.map((c) => String(c[0]));
  expect(messages.some((m) => m.includes('futureField') && m.includes('Faction.yaml') && m.includes('Text_ID'))).toBe(true);
  expect(messages.some((m) => m.includes('Shiny') && m.includes('Faction.yaml') && m.includes('Text_ID'))).toBe(true);
});

test('a tag file whose stem is not a type is kept with its stem as typeName', () => {
  const f = schema.tagFiles.find((t) => t.file === 'tags/StoryPlotManifest.yaml')!;
  expect(f.typeName).toBe('StoryPlotManifest');
  expect(f.tags.map((t) => t.tag)).toEqual(['Story_Plot_Name']);
  expect(schema.types.some((t) => t.typeName === 'StoryPlotManifest')).toBe(false);
});

test('referencedBy lists tags whose referenceType names the type', () => {
  expect(referencedBy(schema, 'Faction')).toEqual([{ typeName: 'GameObjectType', tag: 'Owner_Faction' }]);
  expect(referencedBy(schema, 'StoryPlotManifest')).toEqual([{ typeName: 'Faction', tag: 'Rebel_Story_Name' }]);
  expect(referencedBy(schema, 'faction')).toEqual([]);
});

test('tagsUsingEnum and tagsWithValidationId', () => {
  expect(tagsUsingEnum(schema, 'AbilityFlagType')).toEqual([{ typeName: 'Faction', tag: 'Force_Alignment' }]);
  expect(tagsUsingEnum(schema, 'AbilityType')).toEqual([{ typeName: 'GameObjectType', tag: 'Locomotor_Name' }]);
  expect(tagsWithValidationId(schema, 'non-negative-value')).toEqual([
    { typeName: 'GameObjectType', tag: 'Damage_Absorb_Amount' },
  ]);
});

test('tag fields are parsed from the fixture', () => {
  const tags = schema.tagFiles.find((t) => t.typeName === 'GameObjectType')!.tags;
  const special = tags.find((t) => t.tag === 'Special_Weapon')!;
  expect(special.multipleAllowed).toBe(true);
  expect(special.repeatMode).toBe('add');
  expect(special.notes?.map((n) => n.kind)).toEqual(['Deprecated', 'Remark', 'BuggedInEngine', 'Untested', 'Since']);
  expect(special.notes?.[4].value).toBe('1.05');
  expect(tags.find((t) => t.tag === 'Damage_Absorb_Amount')!.validationOverride).toEqual({
    validationId: 'non-negative-value',
  });
});

test('tagLine finds the 1-based line of the tag entry', () => {
  // Faction.yaml starts with a BOM; line 1 is "tags:".
  expect(tagLine(fixture('eaw/tags/Faction.yaml'), 'Text_ID')).toBe(2);
  expect(tagLine(fixture('eaw/tags/Faction.yaml'), 'Special_Weapon')).toBe(24);
  expect(tagLine(fixture('eaw/tags/GameObjectType.yaml'), 'Special_Weapon')).toBe(26);
  expect(tagLine(fixture('eaw/tags/Faction.yaml'), 'No_Such_Tag')).toBe(0);
});

test('a YAML syntax error names the file in the thrown error', async () => {
  const dir = await copyFixture();
  await writeFile(join(dir, 'tags', 'Faction.yaml'), 'tags:\n  - tag: [unclosed\n');
  await expect(loadXmlSchema(dir, () => {})).rejects.toThrow(/tags\/Faction\.yaml/);
});
