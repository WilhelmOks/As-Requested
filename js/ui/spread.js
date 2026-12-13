// Spreading the board over a wide screen. Each group of cards the page lays out as a column keeps
// a column of its own; where a column runs past the bottom of the window and there is room beside
// the board for another, the cards that do not fit move into a new column next to it, rather than
// the page having to scroll. Below that width the page's own columns stand as they are.

/**
 * Plans the columns: each group in a column of its own to begin with, then, while there are
 * columns to spare, the tallest column that runs past `limit` and holds more than one card keeps
 * the cards from its top that fit — always at least its first — and hands the rest to a new column
 * right after it. Order is kept, reading down each column and then across.
 * @template T
 * @param {T[][]} groups  the cards of each group, in order; a group with none takes no column
 * @param {(card: T) => number} heightOf
 * @param {{ limit: number, columns: number, gap: number }} room
 *   how tall a column may grow before the page would scroll, how many columns fit side by side,
 *   and the space between two cards
 * @returns {T[][]}
 */
export function planColumns(groups, heightOf, { limit, columns, gap }) {
  const plan = groups.filter(group => group.length > 0).map(group => [...group]);
  /** @param {T[]} column */
  const height = column => column.reduce((sum, card, i) => sum + heightOf(card) + (i > 0 ? gap : 0), 0);
  while (plan.length < columns) {
    const over = plan.filter(column => column.length > 1 && height(column) > limit);
    if (over.length === 0) break;
    const tallest = over.reduce((most, column) => (height(column) > height(most) ? column : most));
    let keep = 1;
    while (keep < tallest.length && height(tallest.slice(0, keep + 1)) <= limit) keep += 1;
    plan.splice(plan.indexOf(tallest) + 1, 0, tallest.splice(keep));
  }
  return plan;
}

/**
 * Lays the board's cards out in planned columns whenever the window is wide enough for more
 * columns than the page has groups, and keeps doing so as the window or any card changes size,
 * until `signal` aborts. The cards are placed, never moved in the page, so nothing in them starts
 * over. The groups are the board's `.column` children; a column's width is the board's
 * `--column-width`.
 * @param {HTMLElement} board
 * @param {AbortSignal} signal
 */
export function spreadBoard(board, signal) {
  const groups = /** @type {HTMLElement[]} */ ([...board.querySelectorAll(':scope > .column')]);
  if (groups.length === 0) throw new Error('The board has no columns to spread.');
  const cards = groups.flatMap(group => /** @type {HTMLElement[]} */ ([...group.children]));
  const root = document.documentElement;

  function unspread() {
    if (!board.classList.contains('is-spread')) return;
    board.classList.remove('is-spread');
    board.style.height = '';
    root.style.removeProperty('--page-width');
    for (const card of cards) card.style.left = card.style.top = '';
  }

  function layout() {
    const style = getComputedStyle(board);
    const width = parseFloat(style.getPropertyValue('--column-width'));
    const gap = parseFloat(style.columnGap);
    const padding = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
    if (!(width > 0) || !(gap >= 0)) throw new Error('The board needs a --column-width and a gap to spread by.');
    const columns = Math.floor((root.clientWidth - padding + gap) / (width + gap));
    if (columns <= groups.length) {
      unspread();
      return;
    }
    // Spread first, so every card is measured at the width it will have.
    board.classList.add('is-spread');
    const limit = window.innerHeight - (board.getBoundingClientRect().top + window.scrollY);
    const heights = new Map(cards.map(card => [card, card.hidden ? 0 : card.getBoundingClientRect().height]));
    const plan = planColumns(groups.map(group => cards.filter(card => card.parentElement === group && !card.hidden)),
      card => /** @type {number} */ (heights.get(card)), { limit, columns, gap });

    let tallest = 0;
    plan.forEach((column, c) => {
      let top = 0;
      for (const card of column) {
        card.style.left = `${parseFloat(style.paddingLeft) + c * (width + gap)}px`;
        card.style.top = `${top}px`;
        top += /** @type {number} */ (heights.get(card)) + gap;
      }
      tallest = Math.max(tallest, top - gap);
    });
    board.style.height = `${tallest}px`;
    root.style.setProperty('--page-width', `${plan.length * width + (plan.length - 1) * gap + padding}px`);
  }

  // A card growing or folding lays the board out again, once a frame however many changed.
  let pending = 0;
  const observer = new ResizeObserver(() => {
    if (!pending) pending = requestAnimationFrame(() => { pending = 0; layout(); });
  });
  for (const card of cards) observer.observe(card);
  window.addEventListener('resize', layout, { signal });
  signal.addEventListener('abort', () => {
    observer.disconnect();
    cancelAnimationFrame(pending);
    unspread();
  });
  layout();
}
