// Moves the schema pin in sources.json to the newest published release.
// Usage: node scripts/bump-sources.mjs --repo OWNER/NAME [--tag vX.Y.Z] [--sources sources.json]
// Without --tag the releases are read through `gh api`. Prints `changed <old> -> <new>` or
// `unchanged <tag>`; exits 2 on errors.
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const TAG = /^v(\d+)\.(\d+)\.(\d+)$/;

function parts(tag) {
  return TAG.exec(tag)?.slice(1).map(Number);
}

function compare(a, b) {
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
}

/** Highest `vX.Y.Z` among non-draft, non-prerelease releases, or undefined. */
export function newestTag(releases) {
  let best;
  let bestParts;
  for (const r of releases) {
    if (r.draft || r.prerelease) continue;
    const p = parts(r.tag_name);
    if (!p) continue;
    if (!bestParts || compare(p, bestParts) > 0) {
      best = r.tag_name;
      bestParts = p;
    }
  }
  return best;
}

/** Rewrites `schema.tag`; every other key stays, 2-space indent, trailing newline. */
export function bumpSchemaTag(sourcesJson, tag) {
  if (!parts(tag)) throw new Error(`invalid tag "${tag}", expected vX.Y.Z`);
  const data = JSON.parse(sourcesJson);
  if (!data.schema || typeof data.schema !== 'object') throw new Error('sources.json has no "schema" entry');
  data.schema.tag = tag;
  return JSON.stringify(data, null, 2) + '\n';
}

function readReleases(repo) {
  const r = spawnSync('gh', ['api', `repos/${repo}/releases`, '--paginate'], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    shell: process.platform === 'win32',
  });
  if (r.error) throw new Error(`cannot run gh: ${r.error.message}`);
  if (r.status !== 0) throw new Error(`gh api failed: ${r.stderr.trim()}`);
  // --paginate prints one JSON array per page, back to back.
  return JSON.parse(r.stdout.trim().replace(/\]\s*\[/g, ','));
}

function parseArgs(argv) {
  const out = { sources: 'sources.json' };
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i];
    const value = argv[i + 1];
    if (!['--repo', '--tag', '--sources'].includes(key) || value === undefined) {
      throw new Error(`unexpected argument "${key}"`);
    }
    out[key.slice(2)] = value;
  }
  return out;
}

function main() {
  try {
    const args = parseArgs(process.argv.slice(2));
    let tag = args.tag || undefined;
    if (!tag) {
      if (!args.repo) throw new Error('--repo is required without --tag');
      tag = newestTag(readReleases(args.repo));
      if (!tag) throw new Error(`no published vX.Y.Z release in ${args.repo}`);
    }
    const text = readFileSync(args.sources, 'utf8');
    const old = JSON.parse(text).schema?.tag;
    const next = bumpSchemaTag(text, tag);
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
