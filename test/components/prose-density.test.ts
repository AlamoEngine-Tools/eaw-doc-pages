import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';

/** The site stylesheet: the prose rules apply to every `.sl-markdown-content`, release notes included. */
const css = readFileSync(join(import.meta.dirname, '..', '..', 'src', 'styles', 'custom.css'), 'utf8');

/** A selector list split at its top-level commas (not those inside `:is(...)`). */
const splitSelectors = (list: string) => {
  const out: string[] = [];
  let depth = 0;
  let current = '';
  for (const ch of list) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) {
      out.push(current.trim());
      current = '';
    } else current += ch;
  }
  return [...out, current.trim()];
};

/** Every rule as `{ selectors, body }`, comments stripped. */
const rules = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^}]*)\}/g)].map((m) => ({
  selectors: splitSelectors(m[1]),
  body: m[2],
}));

test('the inline nowrap rule never matches block code', () => {
  const nowrap = rules.filter((r) => r.body.includes('white-space: nowrap'));
  expect(nowrap.length).toBeGreaterThan(0);
  for (const { selectors } of nowrap) {
    for (const selector of selectors.filter((s) => /\bcode\b/.test(s))) {
      expect(selector, selector).toContain(':not(pre code)');
    }
  }
  const inlineBlock = rules.filter((r) => r.body.includes('display: inline-block') && r.selectors.some((s) => /\bcode\b/.test(s)));
  for (const { selectors } of inlineBlock) for (const s of selectors) expect(s, s).toContain(':not(pre code)');
});

test('a plain pre in rendered Markdown (release notes) scrolls inside itself', () => {
  const pre = rules.find((r) => r.selectors.some((s) => /^\.sl-markdown-content pre\b/.test(s)));
  expect(pre?.body).toContain('overflow-x: auto');
  expect(pre?.body).toContain('max-width: 100%');
  expect(pre?.body).toContain('white-space: pre');
});
