import { describe, expect, it } from 'vitest';
// @ts-expect-error plain ESM script without types
import { bumpExtensionTag, newestTag, parseArgs } from '../scripts/bump-sources.mjs';

const rel = (tag_name: string, extra: Record<string, boolean> = {}) => ({
  tag_name,
  draft: false,
  prerelease: false,
  ...extra,
});

describe('newestTag with prereleases', () => {
  it('counts prereleases when asked, drafts never', () => {
    const releases = [rel('v0.6.0', { draft: true }), rel('v0.5.2', { prerelease: true }), rel('v0.5.1', { prerelease: true }), rel('v0.4.0')];
    expect(newestTag(releases, { includePrerelease: true })).toBe('v0.5.2');
    expect(newestTag(releases)).toBe('v0.4.0');
  });
});

describe('bumpExtensionTag', () => {
  const input =
    JSON.stringify(
      {
        schema: { repository: 'AlamoEngine-Tools/eaw-schema', tag: 'v2.3.1' },
        extension: { repository: 'AlamoEngine-Tools/pg-starwarsgame-lsp', tag: 'v0.5.2', path: 'x/aet-eaw-edit' },
      },
      null,
      2,
    ) + '\n';

  it('changes only extension.tag', () => {
    const out = bumpExtensionTag(input, 'v0.6.0');
    expect(out).toBe(input.replace('v0.5.2', 'v0.6.0'));
    expect(JSON.parse(out).schema.tag).toBe('v2.3.1');
  });

  it('throws on an invalid tag and on a file without an extension entry', () => {
    expect(() => bumpExtensionTag(input, '0.6.0')).toThrow();
    expect(() => bumpExtensionTag('{"schema":{}}', 'v0.6.0')).toThrow(/extension/);
  });
});

describe('parseArgs', () => {
  it('defaults to the schema target and accepts extension', () => {
    expect(parseArgs([]).target).toBe('schema');
    expect(parseArgs(['--target', 'extension', '--repo', 'o/r']).target).toBe('extension');
  });

  it('rejects an unknown target', () => {
    expect(() => parseArgs(['--target', 'nope'])).toThrow(/target/);
  });
});
