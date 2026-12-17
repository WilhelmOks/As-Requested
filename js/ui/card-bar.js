// The bar of cards above a phone's tabs. It has a button for each card the open tab shows, marks
// the card at the top of the screen, and keeps marking it as the page scrolls; a button scrolls
// its card up to the top. Below the tab's last card there is room enough for that one, too, to
// come up to the top, so the card a button was pressed for is always the one marked.

/**
 * Which of the cards is at the top of the screen: the last whose top has come up to the line cards
 * are scrolled to, within the gap between two cards; the first while none has.
 * @param {number[]} tops  where each card's top is on screen, in the order the page reads
 * @param {number} line  where on screen a card is scrolled to
 * @param {number} gap  the space between two cards
 * @returns {number} its place among them
 */
export function cardAtTop(tops, line, gap) {
  return Math.max(tops.findLastIndex(top => top < line + gap), 0);
}

/**
 * Keeps the bar of cards as the page changes, until `signal` aborts. It does anything only while
 * the bar shows, which is at a phone's width.
 * @param {{ bar: HTMLElement, board: HTMLElement, topBar: HTMLElement, signal: AbortSignal }} parts
 *   the bar of cards, the board whose columns are the tabs, and the bar that stays at the top of
 *   the screen
 * @returns {{ refresh: () => void, jump: (card: string) => void }}
 *   `refresh` brings the bar up to date at once, for when the open tab changes; `jump` scrolls a
 *   card up to the top
 */
export function followCards({ bar, board, topBar, signal }) {
  const columns = /** @type {HTMLElement[]} */ ([...board.querySelectorAll(':scope > .column')]);
  const cards = columns.flatMap(column => /** @type {HTMLElement[]} */ ([...column.children]));
  const buttons = new Map(/** @type {HTMLElement[]} */ ([...bar.querySelectorAll('[data-id]')]).map(button => [button.dataset.id, button]));
  const missing = cards.find(card => !buttons.has(card.dataset.card));
  if (missing) throw new Error(`Card "${missing.dataset.card}" has no button in the bar of cards.`);

  const inUse = () => getComputedStyle(bar).display !== 'none';
  function openTab() {
    const open = columns.find(column => column.classList.contains('is-current'));
    if (!open) throw new Error('No tab is marked open for the bar of cards to follow.');
    return open;
  }
  const shown = () => /** @type {HTMLElement[]} */ ([...openTab().children]).filter(card => !card.hidden);
  const gap = () => parseFloat(getComputedStyle(openTab()).rowGap);
  /** Where on screen a card is scrolled to: just under the bar at the top, once that bar has stuck there. */
  const line = () => parseFloat(getComputedStyle(topBar).top) + topBar.offsetHeight + gap();

  /** Leaves room enough below the open tab's last card for it to come up to the line. */
  function makeRoom() {
    const open = openTab();
    for (const column of columns) if (column !== open) column.style.paddingBottom = '';
    const last = shown().at(-1);
    const had = parseFloat(open.style.paddingBottom) || 0;
    const scrolls = document.documentElement.scrollHeight - window.innerHeight - had;
    const reach = last ? last.getBoundingClientRect().top + window.scrollY - line() : 0;
    const need = Math.max(0, Math.ceil(reach - scrolls));
    open.style.paddingBottom = need > 0 ? `${need}px` : '';
  }

  function mark() {
    const list = shown();
    const top = list[cardAtTop(list.map(card => card.getBoundingClientRect().top), line(), gap())];
    for (const [name, button] of buttons) button.setAttribute('aria-current', String(top?.dataset.card === name));
    const button = top && buttons.get(top.dataset.card);
    if (button) keepInSight(button);
  }

  /** Scrolls the bar just far enough sideways for `button` to be in it whole. @param {HTMLElement} button */
  function keepInSight(button) {
    const left = button.offsetLeft;
    const right = left + button.offsetWidth;
    if (left < bar.scrollLeft) bar.scrollLeft = left;
    else if (right > bar.scrollLeft + bar.clientWidth) bar.scrollLeft = right - bar.clientWidth;
  }

  function refresh() {
    if (!inUse()) {
      for (const column of columns) column.style.paddingBottom = '';
      return;
    }
    const list = shown();
    for (const [name, button] of buttons) button.hidden = !list.some(card => card.dataset.card === name);
    makeRoom();
    mark();
  }

  /** @param {string} name */
  function jump(name) {
    const card = cards.find(c => c.dataset.card === name);
    if (!card) throw new Error(`No card "${name}" to jump to.`);
    makeRoom();
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: card.getBoundingClientRect().top + window.scrollY - line(), behavior: still ? 'auto' : 'smooth' });
  }

  // A card growing, folding, coming or going, or another tab opening brings the bar up to date,
  // once a frame however many changed; scrolling marks the card at the top again.
  let refreshing = 0, marking = 0;
  const observer = new ResizeObserver(() => {
    if (!refreshing) refreshing = requestAnimationFrame(() => { refreshing = 0; refresh(); });
  });
  for (const card of cards) observer.observe(card);
  window.addEventListener('resize', refresh, { signal });
  window.addEventListener('scroll', () => {
    if (!marking) marking = requestAnimationFrame(() => { marking = 0; if (inUse()) mark(); });
  }, { signal, passive: true });
  signal.addEventListener('abort', () => {
    observer.disconnect();
    cancelAnimationFrame(refreshing);
    cancelAnimationFrame(marking);
    for (const column of columns) column.style.paddingBottom = '';
  });
  refresh();
  return { refresh, jump };
}
