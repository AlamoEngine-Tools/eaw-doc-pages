import { describe, expect, it } from 'vitest';
// @ts-expect-error plain ESM script without types
import { bumpExtensionTag, isForward, newestTag, parseArgs } from '../scripts/bump-sources.mjs';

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

describe('isForward', () => {
  const commit = '88d7d1a62da6cbfcb21fa823c81922ae74434dab';
  const history = (status: string) => () => status;
  const unread = () => {
    throw new Error('two release tags need no history');
  };

  it('accepts a newer release than the pinned one, compared by number', () => {
    expect(isForward('v0.9.1', 'v0.10.0', unread)).toBe(true);
  });

  it('refuses the pinned release and older ones', () => {
    expect(isForward('v0.5.2', 'v0.5.2', unread)).toBe(false);
    expect(isForward('v0.6.0', 'v0.5.2', unread)).toBe(false);
  });

  it('accepts a release that contains the pinned commit', () => {
    expect(isForward(commit, 'v0.6.0', history('ahead'))).toBe(true);
    expect(isForward(commit, 'v0.6.0', history('identical'))).toBe(true);
  });

  it('refuses a release without the pinned commit', () => {
    expect(isForward(commit, 'v0.5.2', history('behind'))).toBe(false);
    expect(isForward(commit, 'v0.5.3', history('diverged'))).toBe(false);
  });

  it('asks the history from the pin to the release', () => {
    const asked: string[][] = [];
    isForward(commit, 'v0.6.0', (from: string, to: string) => {
      asked.push([from, to]);
      return 'ahead';
    });
    expect(asked).toEqual([[commit, 'v0.6.0']]);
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
