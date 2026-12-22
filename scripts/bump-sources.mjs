// Moves a pin in sources.json (the schema, or with --target extension the VS Code extension) to the
// newest published release; the extension counts pre-releases while it is pre-1.0.
// Usage: node scripts/bump-sources.mjs --repo OWNER/NAME [--target schema|extension] [--tag vX.Y.Z] [--sources sources.json]
// Without --tag the releases are read through `gh api`; schema releases below SCHEMA_MAJOR don't
// count, and the extension never moves to a release older than its pin, so a pin to a commit stays
// until the release it waits for. A tag given with --tag is taken as it is. Prints
// `changed <old> -> <new>` or `unchanged <tag>`; exits 2 on errors.
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The schema major the site reads (`SCHEMA_MAJOR` in src/loaders/schema-fetch.ts; a test compares them). */
export const SCHEMA_MAJOR = 3;

const TAG = /^v(\d+)\.(\d+)\.(\d+)$/;

function parts(tag) {
  return TAG.exec(tag)?.slice(1).map(Number);
}

function compare(a, b) {
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
}

/** Highest `vX.Y.Z` of at least `minMajor` among non-draft releases (pre-releases only with `includePrerelease`), or undefined. */
export function newestTag(releases, { includePrerelease = false, minMajor = 0 } = {}) {
  let best;
  let bestParts;
  for (const r of releases) {
    if (r.draft || (r.prerelease && !includePrerelease)) continue;
    const p = parts(r.tag_name);
    if (!p || p[0] < minMajor) continue;
    if (!bestParts || compare(p, bestParts) > 0) {
      best = r.tag_name;
      bestParts = p;
    }
  }
  return best;
}

/**
 * Whether moving the pin to a release goes forward. `historyStatus(from, to)` is asked only for a pin
 * to a commit and answers like GitHub's compare: the release must contain that commit.
 */
export function isForward(pin, tag, historyStatus) {
  const pinned = parts(pin);
  if (pinned) return compare(parts(tag), pinned) > 0;
  return ['ahead', 'identical'].includes(historyStatus(pin, tag));
}

/** Rewrites `schema.tag`; every other key stays, 2-space indent, trailing newline. */
export function bumpSchemaTag(sourcesJson, tag) {
  if (!parts(tag)) throw new Error(`invalid tag "${tag}", expected vX.Y.Z`);
  const data = JSON.parse(sourcesJson);
  if (!data.schema || typeof data.schema !== 'object') throw new Error('sources.json has no "schema" entry');
  data.schema.tag = tag;
  return JSON.stringify(data, null, 2) + '\n';
}

/** Rewrites `extension.tag`; every other key stays, 2-space indent, trailing newline. */
export function bumpExtensionTag(sourcesJson, tag) {
  if (!parts(tag)) throw new Error(`invalid tag "${tag}", expected vX.Y.Z`);
  const data = JSON.parse(sourcesJson);
  if (!data.extension || typeof data.extension !== 'object') throw new Error('sources.json has no "extension" entry');
  data.extension.tag = tag;
  return JSON.stringify(data, null, 2) + '\n';
}

function ghApi(...args) {
  const r = spawnSync('gh', ['api', ...args], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    shell: process.platform === 'win32',
  });
  if (r.error) throw new Error(`cannot run gh: ${r.error.message}`);
  if (r.status !== 0) throw new Error(`gh api failed: ${r.stderr.trim()}`);
  return r.stdout.trim();
}

function readReleases(repo) {
  // --paginate prints one JSON array per page, back to back.
  return JSON.parse(ghApi(`repos/${repo}/releases`, '--paginate').replace(/\]\s*\[/g, ','));
}

function readHistoryStatus(repo, from, to) {
  return JSON.parse(ghApi(`repos/${repo}/compare/${from}...${to}`)).status;
}

const TARGETS = ['schema', 'extension'];

export function parseArgs(argv) {
  const out = { sources: 'sources.json', target: 'schema' };
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i];
    const value = argv[i + 1];
    if (!['--repo', '--tag', '--sources', '--target'].includes(key) || value === undefined) {
      throw new Error(`unexpected argument "${key}"`);
    }
    out[key.slice(2)] = value;
  }
  if (!TARGETS.includes(out.target)) throw new Error(`unknown --target "${out.target}", expected schema or extension`);
  return out;
}

function main() {
  try {
    const args = parseArgs(process.argv.slice(2));
    const extension = args.target === 'extension';
    const text = readFileSync(args.sources, 'utf8');
    const old = JSON.parse(text)[args.target]?.tag;
    let tag = args.tag || undefined;
    if (!tag) {
      if (!args.repo) throw new Error('--repo is required without --tag');
      const releases = readReleases(args.repo);
      tag = newestTag(releases, { includePrerelease: extension, minMajor: extension ? 0 : SCHEMA_MAJOR });
      if (!tag && !extension && newestTag(releases)) {
        console.log(`unchanged ${old}`);
        return;
      }
      if (!tag) throw new Error(`no published vX.Y.Z release in ${args.repo}`);
      if (extension && old && !isForward(old, tag, (from, to) => readHistoryStatus(args.repo, from, to))) {
        console.log(`unchanged ${old}`);
        return;
      }
    }
    const next = extension ? bumpExtensionTag(text, tag) : bumpSchemaTag(text, tag);
    if (old === tag) {
      console.log(`unchanged ${tag}`);
      return;
    }
    writeFileSync(args.sources, next);
    console.log(`changed ${old} -> ${tag}`);
  } catch (e) {
    console.error(`bump-sources: ${e.message}`);
    process.exit(2);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
