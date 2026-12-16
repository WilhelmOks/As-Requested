// Laying the board out on a wide screen. The cards are read in the page's order, group after
// group, and poured down one column after another, so a short group leaves no gap under it: the
// next group's cards carry on in the same column. Each column is as tall as the window lets it be
// before the page would scroll; where the cards do not fit that way, the columns are made just
// tall enough to hold them all. Where only one column fits, the page's own columns stand as they are.

/**
 * Plans the columns: the cards in order, each column taking them while it stays no taller than
 * the tallest a column may be, and always at least one. That height is `limit` where the cards
 * fit into `columns` columns so, and otherwise the least that fits them. Order is kept, reading
 * down each column and then across.
 * @template T
 * @param {T[]} cards  in reading order
 * @param {(card: T) => number} heightOf
 * @param {{ limit: number, columns: number, gap: number }} room
 *   how tall a column may grow before the page would scroll, how many columns fit side by side,
 *   and the space between two cards
 * @returns {T[][]}
 */
export function planColumns(cards, heightOf, { limit, columns, gap }) {
  /** @param {number} most @returns {T[][]} */
  const pour = most => {
    /** @type {T[][]} */
    const plan = [];
    let column = /** @type {T[]} */ ([]), height = 0;
    for (const card of cards) {
      if (column.length > 0 && height + gap + heightOf(card) > most) {
        plan.push(column);
        column = [];
      }
      height = column.length > 0 ? height + gap + heightOf(card) : heightOf(card);
      column.push(card);
    }
    if (column.length > 0) plan.push(column);
    return plan;
  };
  const within = pour(limit);
  if (within.length <= columns) return within;
  // The least height that fits is the height of some run of cards one after another: try them
  // from the lowest up. They are summed as pour sums them, so the run that is the answer fits.
  const runs = [];
  for (let first = 0; first < cards.length; first++) {
    let height = heightOf(cards[first]);
    runs.push(height);
    for (let next = first + 1; next < cards.length; next++) runs.push(height += gap + heightOf(cards[next]));
  }
  for (const most of runs.filter(run => run > limit).sort((a, b) => a - b)) {
    const plan = pour(most);
    if (plan.length <= columns) return plan;
  }
  throw new Error('No column height fits the cards, though one column of them all must.');
}

/**
 * Lays the board's cards out in planned columns whenever the window is wide enough for two
 * columns of at least the board's `--column-min-width`, sharing the board's width between as
 * many as fit, and keeps doing so as the window or any card changes size, until `signal` aborts.
 * The cards are placed, never moved in the page, so nothing in them starts over.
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
    for (const card of cards) card.style.left = card.style.top = card.style.width = '';
  }

  function layout() {
    const style = getComputedStyle(board);
    const narrowest = parseFloat(style.getPropertyValue('--column-min-width'));
    const gap = parseFloat(style.columnGap);
    const rowGap = parseFloat(style.rowGap);
    const padding = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
    if (!(narrowest > 0) || !(gap >= 0) || !(rowGap >= 0)) throw new Error('The board needs a --column-min-width and gaps to spread by.');
    const room = root.clientWidth - padding;
    const columns = Math.floor((room + gap) / (narrowest + gap));
    if (columns < 2) {
      unspread();
      return;
    }
    const width = (room - (columns - 1) * gap) / columns;
    // Spread first, so every card is measured at the width it will have.
    board.classList.add('is-spread');
    for (const card of cards) card.style.width = `${width}px`;
    const limit = window.innerHeight - (board.getBoundingClientRect().top + window.scrollY);
    const shown = cards.filter(card => !card.hidden);
    const heights = new Map(shown.map(card => [card, card.getBoundingClientRect().height]));
    const plan = planColumns(shown, card => /** @type {number} */ (heights.get(card)), { limit, columns, gap: rowGap });

    let tallest = 0;
    plan.forEach((column, c) => {
      let top = 0;
      for (const card of column) {
        card.style.left = `${parseFloat(style.paddingLeft) + c * (width + gap)}px`;
        card.style.top = `${top}px`;
        top += /** @type {number} */ (heights.get(card)) + rowGap;
      }
      tallest = Math.max(tallest, top - rowGap);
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
