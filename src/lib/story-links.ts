/** `html` with the hover preview on every link to a story event or reward page. */
export const previewsInHtml = (html: string): string =>
  html.replace(/<a (?![^>]*data-preview)([^>]*href="(\/xml\/story-(?:events|rewards)\/[A-Za-z0-9_]+\/)"[^>]*)>/g, '<a data-preview="$2preview.json" $1>');
