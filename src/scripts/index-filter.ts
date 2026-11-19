/**
 * The index filter (`IndexFilter.astro`): on input, after 100 ms without typing, hides every
 * `tr[data-name]` of the page whose `data-name` and `data-text` do not contain all the query's
 * terms, and fills the `Rows: <n>` line from its template.
 */
import { matchesQuery } from '../lib/index-filter';

const DEBOUNCE_MS = 100;

function init(box: HTMLElement): void {
  const input = box.querySelector<HTMLInputElement>('[data-index-query]');
  const out = box.querySelector<HTMLElement>('[data-index-count]');
  if (!input || !out) return;
  const rows = [...document.querySelectorAll<HTMLTableRowElement>('tr[data-name]')].map((el) => ({
    el,
    name: el.dataset.name ?? '',
    text: el.dataset.text ?? '',
  }));
  const template = out.dataset.template ?? '{count}';
  const format = new Intl.NumberFormat(out.dataset.lang || document.documentElement.lang || 'en');
  let timer: ReturnType<typeof setTimeout> | undefined;

  const apply = () => {
    let shown = 0;
    for (const row of rows) {
      const match = matchesQuery(row, input.value);
      row.el.hidden = !match;
      if (match) shown++;
    }
    out.textContent = template.replace('{count}', format.format(shown));
  };

  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(apply, DEBOUNCE_MS);
  });
  // A query the browser restored (back navigation) applies at once.
  if (input.value) apply();
}

for (const box of document.querySelectorAll<HTMLElement>('[data-index-filter]')) init(box);
