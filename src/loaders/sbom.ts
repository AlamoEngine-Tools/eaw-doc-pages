import { access, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fetchWithRetry, RETRY_DELAYS, SchemaFetchError } from './schema-fetch';

/** One package of an SPDX document: its name, version, declared licence and package URL. */
export type SbomPackage = {
  name: string;
  version: string;
  /** `licenseDeclared` as written: an SPDX expression, a `LicenseRef-...`, or `NOASSERTION`. */
  licence: string;
  purl: string;
};

export type SbomDocument = {
  /** The release asset's file name. */
  file: string;
  /** Its download URL; set by `ensureSbom`. */
  url?: string;
  spdxVersion: string;
  /** `creationInfo.created`, as written (ISO 8601). */
  created: string;
  /** The `Tool:` creator without the prefix (`syft-1.42.3`). */
  tool?: string;
  /** The packages with a purl, in document order; entries without one (scanned directories) are left out. */
  packages: SbomPackage[];
};

export type SbomModel = {
  /** The release tag the documents come from (`v0.5.2`). */
  release: string;
  /** The release version without its `v`. */
  version: string;
  /** Absent when the release has no such asset. */
  extension?: SbomDocument;
  server?: SbomDocument;
};

const VERSION_TAG = /^v?\d+\.\d+\.\d+/;

/** A pin to a release tag (`v0.6.0`), not to a commit. */
export const isReleasePin = (tag: string): boolean => VERSION_TAG.test(tag);

/** The release whose SBOMs describe the pin: a version tag itself, or `v<version>` for a commit pin. */
export const sbomRelease = (tag: string, version: string): string =>
  isReleasePin(tag) ? (tag.startsWith('v') ? tag : `v${tag}`) : `v${version}`;

/** The SBOM asset names the release workflow attaches to release `version`. */
export const sbomAssets = (version: string) => ({
  extension: `aet-eaw-edit-${version}.sbom.spdx.json`,
  server: `PG.StarWarsGame.LSP.Server-${version}-win-x64.sbom.spdx.json`,
});

export const releaseAssetUrl = (repository: string, tag: string, file: string) =>
  `https://github.com/${repository}/releases/download/${tag}/${file}`;

type Json = Record<string, any>;
const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Reads an SPDX 2.x JSON document. Anything without a `packages` array fails naming `file`. */
export function parseSpdx(json: unknown, file: string): SbomDocument {
  if (!isObject(json) || !Array.isArray(json.packages)) throw new SchemaFetchError(`sbom: ${file} is not an SPDX JSON document`);
  const creators: unknown[] = Array.isArray(json.creationInfo?.creators) ? json.creationInfo.creators : [];
  const tool = creators.find((c): c is string => typeof c === 'string' && c.startsWith('Tool:'))?.slice(5).trim();
  const packages: SbomPackage[] = [];
  for (const p of json.packages as unknown[]) {
    if (!isObject(p) || typeof p.name !== 'string') continue;
    const refs: unknown[] = Array.isArray(p.externalRefs) ? p.externalRefs : [];
    const purl = refs.find((r): r is Json => isObject(r) && r.referenceType === 'purl' && typeof r.referenceLocator === 'string')?.referenceLocator;
    if (!purl) continue;
    packages.push({
      name: p.name,
      version: typeof p.versionInfo === 'string' ? p.versionInfo : '',
      licence: typeof p.licenseDeclared === 'string' ? p.licenseDeclared : 'NOASSERTION',
      purl,
    });
  }
  return {
    file,
    spdxVersion: typeof json.spdxVersion === 'string' ? json.spdxVersion : '',
    created: typeof json.creationInfo?.created === 'string' ? json.creationInfo.created : '',
    ...(tool ? { tool } : {}),
    packages,
  };
}

async function exists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

/**
 * Downloads the two SBOMs of the release that describes the extension pin into
 * `<cacheDir>/<release>/` and reads them. A cached file is reused without network. An asset the
 * release lacks (a commit pin ahead of its release, an older release) warns and is left out; an
 * asset that is not SPDX JSON fails the build naming it.
 */
export async function ensureSbom(opts: {
  repository: string;
  tag: string;
  /** The extension's version (from its `package.json`), for a commit pin. */
  version: string;
  cacheDir: string;
  fetch?: typeof fetch;
  warn: (msg: string) => void;
  retryDelays?: number[];
}): Promise<SbomModel> {
  const release = sbomRelease(opts.tag, opts.version);
  const version = release.slice(1);
  const dir = join(opts.cacheDir, release);
  await mkdir(dir, { recursive: true });
  const model: SbomModel = { release, version };
  const assets = sbomAssets(version);
  for (const key of ['extension', 'server'] as const) {
    const file = assets[key];
    const path = join(dir, file);
    const url = releaseAssetUrl(opts.repository, release, file);
    if (!(await exists(path))) {
      try {
        const response = await fetchWithRetry(opts.fetch ?? fetch, url, file, opts.retryDelays ?? RETRY_DELAYS);
        await writeFile(`${path}.partial`, Buffer.from(await response.arrayBuffer()));
        await rename(`${path}.partial`, path);
      } catch (e) {
        if (!(e instanceof SchemaFetchError)) throw e;
        await rm(`${path}.partial`, { force: true });
        opts.warn(`sbom: release ${release} has no ${file}; the SBOM page leaves it out (${e.message})`);
        continue;
      }
    }
    let json: unknown;
    try {
      json = JSON.parse(await readFile(path, 'utf8'));
    } catch (e) {
      throw new SchemaFetchError(`sbom: ${file} is not valid JSON: ${(e as Error).message}`);
    }
    model[key] = { ...parseSpdx(json, file), url };
  }
  return model;
}
