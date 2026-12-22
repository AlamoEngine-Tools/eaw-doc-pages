import { describe, expect, it } from 'vitest';
// @ts-expect-error plain ESM script without types
import { bumpSchemaTag, newestTag, SCHEMA_MAJOR as BUMP_MAJOR } from '../scripts/bump-sources.mjs';
import { SCHEMA_MAJOR } from '../src/loaders/schema-fetch';

const rel = (tag_name: string, extra: Record<string, boolean> = {}) => ({
  tag_name,
  draft: false,
  prerelease: false,
  ...extra,
});

describe('newestTag', () => {
  it('ignores drafts and prereleases', () => {
    const releases = [
      rel('v3.0.0', { draft: true }),
      rel('v2.5.0', { prerelease: true }),
      rel('v2.4.0'),
      rel('v2.3.1'),
    ];
    expect(newestTag(releases)).toBe('v2.4.0');
  });

  it('compares components numerically', () => {
    expect(newestTag([rel('v2.9.1'), rel('v2.10.0'), rel('v2.9.12')])).toBe('v2.10.0');
  });

  it('returns undefined for an empty list and for non-semver tags', () => {
    expect(newestTag([])).toBeUndefined();
    expect(newestTag([rel('nightly'), rel('v2.3'), rel('2.3.1'), rel('v2.3.1-rc1')])).toBeUndefined();
  });

  it('leaves out releases below the asked major', () => {
    expect(newestTag([rel('v2.3.1'), rel('v3.0.0')], { minMajor: 3 })).toBe('v3.0.0');
    expect(newestTag([rel('v2.3.1')], { minMajor: 3 })).toBeUndefined();
  });

  it('knows the schema major the loader reads', () => {
    expect(BUMP_MAJOR).toBe(SCHEMA_MAJOR);
  });
});

describe('bumpSchemaTag', () => {
  const input =
    JSON.stringify(
      {
        schema: { repository: 'AlamoEngine-Tools/eaw-schema', tag: 'v2.3.1' },
        diagnostics: { file: 'data/d.json', repository: 'x/y', generatedFrom: 'abc' },
      },
      null,
      2,
    ) + '\n';

  it('changes only the tag', () => {
    const out = bumpSchemaTag(input, 'v2.4.0');
    expect(JSON.parse(out)).toEqual({
      schema: { repository: 'AlamoEngine-Tools/eaw-schema', tag: 'v2.4.0' },
      diagnostics: { file: 'data/d.json', repository: 'x/y', generatedFrom: 'abc' },
    });
    expect(out).toBe(input.replace('v2.3.1', 'v2.4.0'));
  });

  it('keeps key order, 2-space indent and a trailing newline', () => {
    const out = bumpSchemaTag(input, 'v2.4.0');
    expect(Object.keys(JSON.parse(out))).toEqual(['schema', 'diagnostics']);
    expect(out).toContain('\n  "schema": {\n    "repository"');
    expect(out.endsWith('}\n')).toBe(true);
  });

  it('throws on an invalid tag', () => {
    expect(() => bumpSchemaTag(input, '2.4.0')).toThrow();
    expect(() => bumpSchemaTag(input, 'v2.4')).toThrow();
  });
});
