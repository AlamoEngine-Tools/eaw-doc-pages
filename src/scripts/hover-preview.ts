/**
 * Chip hover previews. Hovering or focusing an element with `data-preview` shows the target's
 * hover card after a short delay: the JSON next to the target page (`preview.json`, written at
 * build time by `src/lib/preview.ts`) fills a clone of the `HoverCard` template that
 * `HoverPreview.astro` puts in the page. Text only ever goes in through `textContent`.
 * No popover on touch-only devices; the chip's `title` is the fallback there.
 */
type Preview = { header: string; status?: string; description?: string; facts: { key: string; value: string }[]; url: string };

const DELAY = 150;
const GAP = 6;
const MARGIN = 8;
const cache = new Map<string, Promise<Preview | undefined>>();
let popover: HTMLElement | undefined;
let owner: Element | undefined;
let showTimer: number | undefined;
let hideTimer: number | undefined;

function load(url: string): Promise<Preview | undefined> {
  let pending = cache.get(url);
  if (!pending) {
    pending = fetch(url)
      .then((r) => (r.ok ? (r.json() as Promise<Preview>) : undefined))
      .catch(() => undefined);
    cache.set(url, pending);
  }
  return pending;
}

function slot(root: Element, name: string): HTMLElement | null {
  return root.querySelector<HTMLElement>(`[data-slot="${name}"]`);
}

/** A clone of the page's HoverCard template filled with the preview, or undefined without a template. */
function build(data: Preview): HTMLElement | undefined {
  const template = document.getElementById('hover-preview-template') as HTMLTemplateElement | null;
  const card = template?.content.firstElementChild?.cloneNode(true) as HTMLElement | undefined;
  if (!card) return undefined;
  slot(card, 'header')!.textContent = data.header;
  const status = slot(card, 'status');
  if (data.status) status!.textContent = data.status;
  else status?.closest('.hover-card__status')?.remove();
  const description = slot(card, 'description');
  if (data.description) description!.textContent = data.description;
  else description?.remove();
  const facts = slot(card, 'facts')!;
  for (const f of data.facts) {
    const dt = document.createElement('dt');
    dt.textContent = f.key;
    const dd = document.createElement('dd');
    dd.textContent = f.value;
    facts.append(dt, dd);
  }
  if (data.facts.length === 0) facts.remove();
  if (!data.description && data.facts.length === 0) card.querySelector('.hover-card__body')?.remove();

  const wrap = document.createElement('div');
  wrap.className = 'hover-preview';
  wrap.id = 'hover-preview';
  wrap.setAttribute('role', 'tooltip');
  wrap.append(card);
  wrap.addEventListener('mouseenter', () => window.clearTimeout(hideTimer));
  wrap.addEventListener('mouseleave', scheduleHide);
  return wrap;
}

/** Below the chip, or above it when the card would run past the bottom of the viewport. */
function place(el: HTMLElement, chip: Element): void {
  const r = chip.getBoundingClientRect();
  const { offsetWidth: w, offsetHeight: h } = el;
  const below = r.bottom + GAP + h + MARGIN <= window.innerHeight || r.top - GAP - h < MARGIN;
  const top = below ? r.bottom + GAP : r.top - GAP - h;
  const left = Math.max(MARGIN, Math.min(r.left, document.documentElement.clientWidth - w - MARGIN));
  el.style.top = `${top + window.scrollY}px`;
  el.style.left = `${left + window.scrollX}px`;
}

function hide(): void {
  window.clearTimeout(showTimer);
  window.clearTimeout(hideTimer);
  popover?.remove();
  popover = undefined;
  owner = undefined;
}

function scheduleHide(): void {
  window.clearTimeout(showTimer);
  window.clearTimeout(hideTimer);
  hideTimer = window.setTimeout(hide, 100);
}

function show(chip: Element): void {
  const url = chip.getAttribute('data-preview');
  if (!url || owner === chip) {
    window.clearTimeout(hideTimer);
    return;
  }
  hide();
  owner = chip;
  showTimer = window.setTimeout(async () => {
    const data = await load(url);
    if (!data || owner !== chip) return;
    const el = build(data);
    if (!el) return;
    el.style.visibility = 'hidden';
    document.body.append(el);
    place(el, chip);
    el.style.visibility = '';
    popover = el;
  }, DELAY);
}

const chipOf = (target: EventTarget | null): Element | null =>
  target instanceof Element ? target.closest('[data-preview]') : null;

if (!window.matchMedia('(hover: none)').matches) {
  document.addEventListener(
    'mouseenter',
    (e) => {
      if (e.target instanceof Element && e.target.matches('[data-preview]')) show(e.target);
    },
    true,
  );
  document.addEventListener(
    'mouseleave',
    (e) => {
      if (e.target instanceof Element && e.target === owner) scheduleHide();
    },
    true,
  );
  document.addEventListener('focusin', (e) => {
    const chip = chipOf(e.target);
    if (chip) show(chip);
  });
  document.addEventListener('focusout', (e) => {
    if (chipOf(e.target) === owner) hide();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && owner) hide();
  });
}
