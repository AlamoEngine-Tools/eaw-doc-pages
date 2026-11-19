import { createHash } from 'node:crypto';
import { access, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

export type SchemaIndex = {
  schemaVersion: string;
  types: string[];
  kinds: string[];
  tags: string[];
  enums: string[];
  hardcoded: string[];
  meta: string[];
  baselineHash: string;
};

export type SchemaPaths = { eawDir: string; luaDir: string; tag: string; hashVerified: boolean };

type LuaManifest = { files: string[]; libraries?: Record<string, string>; entryPoints: string };

export class SchemaFetchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SchemaFetchError';
  }
}

export function rawUrl(repository: string, tag: string, relPath: string): string {
  return `https://raw.githubusercontent.com/${repository}/refs/tags/${tag}/${relPath}`;
}

/** Order in which the schema repository concatenates the index lists when hashing. */
const HASH_ORDER = ['tags', 'types', 'kinds', 'enums', 'hardcoded', 'meta'] as const;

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
  for (const list of HASH_ORDER) {
    const v = obj[list];
    if (!Array.isArray(v) || !v.every((x) => typeof x === 'string')) {
      throw new SchemaFetchError(`${rel}: list '${list}' is missing or not an array of strings`);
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

  if (await exists(join(finalDir, '.complete'))) {
    const marker = await readFile(join(finalDir, '.complete'), 'utf8');
    return paths(finalDir, !marker.includes('unverified'));
  }

  // Download into a sibling directory so an interrupted run never leaves a half-filled tag directory.
  const workDir = `${finalDir}.partial`;
  await rm(workDir, { recursive: true, force: true });

  const download = async (relPath: string): Promise<Buffer> => {
    const url = rawUrl(repository, tag, relPath);
    let response: Response;
    try {
      response = await doFetch(url);
    } catch (e) {
      throw new SchemaFetchError(`Could not fetch ${relPath} (${url}): ${(e as Error).message}`);
    }
    if (!response.ok) {
      throw new SchemaFetchError(`Could not fetch ${relPath} (${url}): HTTP ${response.status}`);
    }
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
  if (!hashVerified) {
    doWarn(
      `baselineHash mismatch for ${repository}@${tag}: index says ${index.baselineHash}, files hash to ${actual} (the upstream hook hashes a CRLF working copy); continuing`,
    );
  }

  const manifest = checkLuaManifest(
    parseJson('lua/_files.json', (await download('lua/_files.json')).toString('utf8')),
    'lua/_files.json',
  );
  for (const rel of manifest.files) await download(`lua/${rel}`);
  await download(`lua/${manifest.entryPoints}`);

  await writeFile(join(workDir, '.complete'), `${repository}@${tag}\n${hashVerified ? 'verified' : 'unverified'}\n`);
  await rm(finalDir, { recursive: true, force: true });
  await rename(workDir, finalDir);
  return paths(finalDir, hashVerified);
}
