import { createHash } from 'node:crypto';
import { access, cp, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

export type SchemaIndex = {
  schemaVersion: string;
  types: string[];
  kinds: string[];
  tags: string[];
  enums: string[];
  meta: string[];
  references: string[];
  baselineHash: string;
};

/** The schema major version the site reads; a schema of another major is refused. */
export const SCHEMA_MAJOR = 3;

export type SchemaPaths = { eawDir: string; luaDir: string; tag: string; hashVerified: boolean };

type LuaManifest = { files: string[]; libraries?: Record<string, string>; entryPoints: string };

export class SchemaFetchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SchemaFetchError';
  }
}

/** A full commit id: a pin to a commit before its release is tagged. */
export const isCommit = (ref: string) => /^[0-9a-f]{40}$/.test(ref);

/** A pin as a page shows it: a tag as it is, a commit by its first seven characters. */
export const shortRef = (ref: string) => (isCommit(ref) ? ref.slice(0, 7) : ref);

/** A file at a tag, or at a commit when the pin is a full commit id. */
export function rawUrl(repository: string, tag: string, relPath: string): string {
  return `https://raw.githubusercontent.com/${repository}/${isCommit(tag) ? tag : `refs/tags/${tag}`}/${relPath}`;
}

/** Order in which the schema repository concatenates the index lists when hashing. */
const HASH_ORDER = ['tags', 'types', 'kinds', 'enums', 'meta', 'references'] as const;

function parseJson(rel: string, text: string): unknown {
  try {
    return JSON.parse(text);
  } catch (e) {
    throw new SchemaFetchError(`${rel} is not valid JSON: ${(e as Error).message}`);
  }
}

function checkIndex(value: unknown, rel: string): SchemaIndex {
  if (typeof value !== 'object' || value === null) throw new SchemaFetchError(`${rel} is not a JSON object`);
  const obj = value as Record<string, unknown>;
  const major = typeof obj.schemaVersion === 'string' ? Number(obj.schemaVersion.split('.')[0]) : NaN;
  if (major !== SCHEMA_MAJOR) {
    throw new SchemaFetchError(`${rel}: schemaVersion '${String(obj.schemaVersion)}' is not ${SCHEMA_MAJOR}.x, the version the site reads`);
  }
  for (const list of HASH_ORDER) {
    // A list the index leaves out is empty.
    const v = (obj[list] ??= []);
    if (!Array.isArray(v) || !v.every((x) => typeof x === 'string')) {
      throw new SchemaFetchError(`${rel}: list '${list}' is not an array of strings`);
    }
  }
  if (typeof obj.baselineHash !== 'string') {
    throw new SchemaFetchError(`${rel}: baselineHash is missing or not a string`);
  }
  return obj as unknown as SchemaIndex;
}

function checkLuaManifest(value: unknown, rel: string): LuaManifest {
  if (typeof value !== 'object' || value === null) throw new SchemaFetchError(`${rel} is not a JSON object`);
  const obj = value as Record<string, unknown>;
  if (!Array.isArray(obj.files) || !obj.files.every((x) => typeof x === 'string')) {
    throw new SchemaFetchError(`${rel}: 'files' is missing or not an array of strings`);
  }
  if (typeof obj.entryPoints !== 'string') {
    throw new SchemaFetchError(`${rel}: 'entryPoints' is missing or not a string`);
  }
  return obj as unknown as LuaManifest;
}

/** SHA-256 over the raw bytes of every file the index lists, as lower-case hex. */
export async function computeBaselineHash(root: string, index: SchemaIndex): Promise<string> {
  checkIndex(index, 'eaw/_index.json');
  const hash = createHash('sha256');
  for (const list of HASH_ORDER) {
    for (const rel of index[list]) hash.update(await readFile(join(root, rel)));
  }
  return hash.digest('hex');
}

/** Waits between attempts: 500 ms, then 1500 ms (three attempts in all). */
export const RETRY_DELAYS = [500, 1500];
/** Per-attempt time limit. */
const ATTEMPT_TIMEOUT = 20_000;

/** 429 and 5xx are worth another attempt; any other failing status is final. */
const retryable = (status: number) => status === 429 || status >= 500;

/**
 * GETs `url`, retrying on 429, 5xx and network errors (including the per-attempt timeout) after
 * each of `delays`; a 404 or other client error fails at once. Throws `SchemaFetchError` naming `relPath`.
 */
export async function fetchWithRetry(doFetch: typeof fetch, url: string, relPath: string, delays: number[]): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    let failure: string;
    try {
      const response = await doFetch(url, { signal: AbortSignal.timeout(ATTEMPT_TIMEOUT) });
      if (response.ok) return response;
      failure = `HTTP ${response.status}`;
      if (!retryable(response.status)) throw new SchemaFetchError(`Could not fetch ${relPath} (${url}): ${failure}`);
    } catch (e) {
      if (e instanceof SchemaFetchError) throw e;
      failure = (e as Error).message;
    }
    if (attempt >= delays.length) {
      throw new SchemaFetchError(`Could not fetch ${relPath} (${url}) after ${attempt + 1} attempts: ${failure}`);
    }
    await new Promise((done) => setTimeout(done, delays[attempt]));
  }
}

/** Waits between attempts to move a finished download into place: about 4 s in all. */
export const RENAME_DELAYS = [100, 250, 500, 1000, 2000];

/** Errors Windows raises while another process (a virus scanner, the indexer) holds a new file. */
const LOCKED = new Set(['EPERM', 'EBUSY', 'EACCES']);

const copyTree = (from: string, to: string) => cp(from, to, { recursive: true });

/**
 * Renames `from` to `to`, trying again after each of `delays` while the rename fails with
 * `LOCKED`. When the last attempt is still refused (a dev server's file watcher holds the new
 * directory open), it copies `from` to `to` instead and removes `from` if it can. Any other
 * error is thrown as it is.
 */
export async function renameIntoPlace(from: string, to: string, delays = RENAME_DELAYS, doRename = rename, doCopy = copyTree): Promise<void> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await doRename(from, to);
    } catch (e) {
      if (!LOCKED.has((e as NodeJS.ErrnoException).code ?? '')) throw e;
      if (attempt >= delays.length) {
        await doCopy(from, to);
        await rm(from, { recursive: true, force: true }).catch(() => {});
        return;
      }
    }
    await new Promise((done) => setTimeout(done, delays[attempt]));
  }
}

async function exists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

export async function ensureSchema(opts: {
  repository: string;
  tag: string;
  cacheDir: string;
  fetch?: typeof fetch;
  warn?: (msg: string) => void;
  /** Waits between attempts of one download; defaults to `RETRY_DELAYS`. */
  retryDelays?: number[];
}): Promise<SchemaPaths> {
  const { repository, tag, cacheDir } = opts;
  const doFetch = opts.fetch ?? fetch;
  const doWarn = opts.warn ?? ((m: string) => console.warn(m));
  const finalDir = join(cacheDir, tag);
  const paths = (dir: string, hashVerified: boolean): SchemaPaths => ({
    eawDir: join(dir, 'eaw'),
    luaDir: join(dir, 'lua'),
    tag,
    hashVerified,
  });

  const mismatch = (expected: string, actual: string) =>
    `baselineHash mismatch for ${repository}@${tag}: index says ${expected}, files hash to ${actual}; continuing`;

  if (await exists(join(finalDir, '.complete'))) {
    // `.complete`: `<repository>@<tag>`, `verified` or `unverified`, then for an unverified
    // download the index hash and the files' hash, so a cached build repeats the warning.
    const [, verdict = '', expected = '', actual = ''] = (await readFile(join(finalDir, '.complete'), 'utf8'))
      .split(/\r?\n/)
      .map((line) => line.trim());
    const hashVerified = verdict !== 'unverified';
    if (!hashVerified) {
      if (expected && actual) doWarn(`${mismatch(expected, actual)} (cached download)`);
      else {
        // A marker written before the hashes were recorded: hash the cached files again.
        const eawDir = join(finalDir, 'eaw');
        const index = checkIndex(parseJson('eaw/_index.json', await readFile(join(eawDir, '_index.json'), 'utf8')), 'eaw/_index.json');
        doWarn(`${mismatch(index.baselineHash, await computeBaselineHash(eawDir, index))} (cached download)`);
      }
    }
    return paths(finalDir, hashVerified);
  }

  // Download into a sibling directory so an interrupted run never leaves a half-filled tag directory.
  const workDir = `${finalDir}.partial`;
  await rm(workDir, { recursive: true, force: true });

  const download = async (relPath: string): Promise<Buffer> => {
    const url = rawUrl(repository, tag, relPath);
    const response = await fetchWithRetry(doFetch, url, relPath, opts.retryDelays ?? RETRY_DELAYS);
    const bytes = Buffer.from(await response.arrayBuffer());
    const target = join(workDir, relPath);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, bytes);
    return bytes;
  };

  const index = checkIndex(
    parseJson('eaw/_index.json', (await download('eaw/_index.json')).toString('utf8')),
    'eaw/_index.json',
  );
  for (const list of HASH_ORDER) {
    for (const rel of index[list]) await download(`eaw/${rel}`);
  }

  const actual = await computeBaselineHash(join(workDir, 'eaw'), index);
  const hashVerified = actual === index.baselineHash;
  if (!hashVerified) doWarn(mismatch(index.baselineHash, actual));

  const manifest = checkLuaManifest(
    parseJson('lua/_files.json', (await download('lua/_files.json')).toString('utf8')),
    'lua/_files.json',
  );
  for (const rel of manifest.files) await download(`lua/${rel}`);
  await download(`lua/${manifest.entryPoints}`);

  const verdict = hashVerified ? 'verified\n' : `unverified\n${index.baselineHash}\n${actual}\n`;
  await writeFile(join(workDir, '.complete'), `${repository}@${tag}\n${verdict}`);
  await rm(finalDir, { recursive: true, force: true });
  await renameIntoPlace(workDir, finalDir);
  return paths(finalDir, hashVerified);
}
