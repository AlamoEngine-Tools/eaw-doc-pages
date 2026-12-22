import { execFileSync } from 'node:child_process';

/** The showcase mod's folder in this repository. */
export const SHOWCASE_PATH = 'showcase/StevesEwokMod';

/**
 * The showcase mod's two states as the tutorials name them: `start` is the tagged state the
 * tutorials begin from, `finished` the folder as committed. Each downloads as a zip.
 */
export const SHOWCASE_STATES = { start: 'showcase-start', finished: 'HEAD' } as const;
export type ShowcaseState = keyof typeof SHOWCASE_STATES;

/** The download's site path for a state. */
export function showcaseZipPath(state: ShowcaseState): string {
  return `/downloads/StevesEwokMod-${state}.zip`;
}

/**
 * The state's folder as a zip with `StevesEwokMod/` at its root, from git, so the download is
 * exactly the committed state. The build fails if the tag is missing (a shallow clone).
 */
export function showcaseZip(state: ShowcaseState): Buffer {
  const ref = SHOWCASE_STATES[state];
  return execFileSync('git', ['archive', '--format=zip', '--prefix=StevesEwokMod/', `${ref}:${SHOWCASE_PATH}`], {
    maxBuffer: 16 * 1024 * 1024,
  });
}
