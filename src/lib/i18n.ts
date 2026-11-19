// Starlight's global types add `t` to `App.Locals`.
/// <reference types="@astrojs/starlight" />
import catalogue from '../content/i18n/en.json';
import { warn } from '../model/build-context';

const fallback: Record<string, string> = catalogue;
const reported = new Set<string>();

/** Replaces each `{name}` in `template` with `params.name`; unknown placeholders stay as written. */
function substitute(template: string, params?: Record<string, string | number>): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (whole, name: string) => (name in params ? String(params[name]) : whole));
}

/**
 * A UI string from the `site.` catalogue. Uses Starlight's `locals.t` when the build provides it
 * and the key exists there, else `src/content/i18n/en.json` (container tests run without
 * Starlight's middleware). A missing key renders as the key and is recorded as a build warning.
 * Placeholders are `{name}`; they are filled here, not by i18next.
 */
export function t(key: string, params?: Record<string, string | number>, locals?: App.Locals): string {
  // The catalogue keys are generated from en.json, so Starlight's key union does not list them.
  const lt = locals?.t as (((key: string) => unknown) & { exists?: (key: string) => boolean }) | undefined;
  let template: string | undefined;
  if (typeof lt === 'function' && (typeof lt.exists !== 'function' || lt.exists(key))) {
    const value = lt(key);
    if (typeof value === 'string' && value !== key) template = value;
  }
  template ??= fallback[key];
  if (template === undefined) {
    if (!reported.has(key)) {
      reported.add(key);
      warn(`i18n: missing catalogue key '${key}'`);
    }
    return key;
  }
  return substitute(template, params);
}

/** The page's language for schema text: Astro's current locale, else `en`. */
export function pageLang(currentLocale: string | undefined): string {
  return currentLocale ?? 'en';
}
