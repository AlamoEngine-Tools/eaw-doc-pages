/**
 * Captures of Empire at War Edit for the manual's tutorials, by id (`xml/completion`). Every
 * capture comes in both site themes, taken in VS Code's Light Modern and Dark Modern, and the page
 * shows the one matching the reader's theme. The files follow one naming scheme under
 * `src/assets/editor/`, so a page names the id only:
 *
 * - `<id>.light.png` and `<id>.dark.png`: a screenshot;
 * - `<id>.light.webm` with `<id>.light.poster.png`, and the same for `dark`: a recording and its
 *   still.
 *
 * A capture missing any of its files resolves to nothing, so its page ships without it rather than
 * with one theme. `scripts/captures.json` lists every id; `scripts/capture-briefs.md` says how to
 * take each.
 */
export const CAPTURE_ROOT = '/src/assets/editor/';

export const THEMES = ['light', 'dark'] as const;
export type Theme = (typeof THEMES)[number];

export type Recording<Image> = { video: string; poster: Image };

export type CaptureFiles<Image> =
  | { kind: 'image'; light: Image; dark: Image }
  | { kind: 'recording'; light: Recording<Image>; dark: Recording<Image> };

/** The files for `id` among `images` and `videos`, both keyed by path under `CAPTURE_ROOT`. */
export function resolveCapture<Image>(
  id: string,
  images: Record<string, Image>,
  videos: Record<string, string>,
): CaptureFiles<Image> | undefined {
  const at = (suffix: string) => `${CAPTURE_ROOT}${id}${suffix}`;
  const recording = (theme: Theme): Recording<Image> | undefined => {
    const video = videos[at(`.${theme}.webm`)];
    const poster = images[at(`.${theme}.poster.png`)];
    return video && poster ? { video, poster } : undefined;
  };
  const light = recording('light');
  const dark = recording('dark');
  if (light && dark) return { kind: 'recording', light, dark };
  const lightImage = images[at('.light.png')];
  const darkImage = images[at('.dark.png')];
  return lightImage && darkImage ? { kind: 'image', light: lightImage, dark: darkImage } : undefined;
}

/** The file names a capture of `kind` needs, relative to `CAPTURE_ROOT`. */
export function captureFileNames(id: string, kind: 'png' | 'webm'): string[] {
  return THEMES.flatMap((theme) => (kind === 'webm' ? [`${id}.${theme}.webm`, `${id}.${theme}.poster.png`] : [`${id}.${theme}.png`]));
}
