/**
 * Captures of Empire at War Edit for the manual's tutorials, by id (`xml/completion`). The files
 * follow one naming scheme under `src/assets/editor/`, so a page names the id only:
 *
 * - `<id>.png`: a screenshot;
 * - `<id>.light.png` and `<id>.dark.png`: a screenshot per site theme;
 * - `<id>.webm` with `<id>.poster.png`: a recording and its still.
 *
 * A capture whose files don't exist yet resolves to nothing, so its page ships without it.
 * `scripts/captures.json` lists every id with how to take it.
 */
export const CAPTURE_ROOT = '/src/assets/editor/';

export type CaptureFiles<Image> =
  | { kind: 'image'; image: Image }
  | { kind: 'themed'; light: Image; dark: Image }
  | { kind: 'recording'; video: string; poster?: Image };

/** The files for `id` among `images` and `videos`, both keyed by path under `CAPTURE_ROOT`. */
export function resolveCapture<Image>(
  id: string,
  images: Record<string, Image>,
  videos: Record<string, string>,
): CaptureFiles<Image> | undefined {
  const at = (suffix: string) => `${CAPTURE_ROOT}${id}${suffix}`;
  const video = videos[at('.webm')];
  if (video) return { kind: 'recording', video, poster: images[at('.poster.png')] };
  const light = images[at('.light.png')];
  const dark = images[at('.dark.png')];
  if (light && dark) return { kind: 'themed', light, dark };
  const image = images[at('.png')];
  return image ? { kind: 'image', image } : undefined;
}
