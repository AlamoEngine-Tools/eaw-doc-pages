/**
 * The index filter (`IndexFilter.astro`): on input, after 100 ms without typing, hides every
 * `tr[data-name]` and `[data-filter-item]` of the page whose `data-name` and `data-text` do not
 * contain all the query's terms, hides every `[data-filter-group]` left without a visible row,
 * and fills the `Rows: <n>` line from its template. The rule itself is `applyQuery`.
 */
import { applyQuery } from '../lib/index-filter';

const DEBOUNCE_MS = 100;

function init(box: HTMLElement): void {
  const input = box.querySelector<HTMLInputElement>('[data-index-query]');
  const out = box.querySelector<HTMLElement>('[data-index-count]');
  if (!input || !out) return;
  const rows = [...document.querySelectorAll<HTMLElement>('tr[data-name], [data-filter-item][data-name]')].map((el) => ({
    el,
    name: el.dataset.name ?? '',
    text: el.dataset.text ?? '',
    hidden: false,
  }));
  // A group's rows are the filtered rows inside it, whatever their element (table row or card).
  const groups = [...document.querySelectorAll<HTMLElement>('[data-filter-group]')].map((el) => ({
    el,
    rows: rows.filter((row) => el.contains(row.el)),
    hidden: false,
  }));
  const template = out.dataset.template ?? '{count}';
  const format = new Intl.NumberFormat(out.dataset.lang || document.documentElement.lang || 'en');
  let timer: ReturnType<typeof setTimeout> | undefined;

  const apply = () => {
    const shown = applyQuery(rows, groups, input.value);
    for (const item of [...rows, ...groups]) item.el.hidden = item.hidden;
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
