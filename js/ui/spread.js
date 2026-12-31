// Laying the board out on a wide screen. The cards are read in the page's order, group after
// group, and poured down one column after another. A group starts a column of its own wherever
// the window has room for one, and carries on under the group before only where it would otherwise
// need more columns than fit side by side, or taller ones. Each column is as tall as the window lets it be before the page would scroll;
// where the cards do not fit that way, the columns are made just tall enough to hold them all.
// A wide card, marked `is-wide`, lies over two columns at the top, and the cards poured down those
// begin under it. One marked `takes-room` is made as much taller as the window has room for below
// it and as its style has a use for, and cards that would lie there go to other columns, as long as
// the page does not get longer for it. Where only one column fits, the page's own columns stand as they are.

/**
 * Finds the wide cards their places, one after another: each over two columns, as far up as there
 * is room for it and then as far left. The first column is left to the cards the page begins with,
 * unless there are only the two.
 * @param {number[]} heights
 * @param {{ columns: number, gap: number }} room  at least two columns
 * @returns {{ places: { column: number, top: number }[], starts: number[] }}
 *   the left one of the two columns each lies over, and where in each column the cards under them begin
 */
export function placeWide(heights, { columns, gap }) {
  const starts = Array.from({ length: columns }, () => 0);
  const places = heights.map(height => {
    let place = { column: 0, top: Infinity };
    for (let column = columns > 2 ? 1 : 0; column + 1 < columns; column++) {
      const top = Math.max(starts[column], starts[column + 1]);
      if (top < place.top) place = { column, top };
    }
    starts[place.column] = starts[place.column + 1] = place.top + height + gap;
    return place;
  });
  return { places, starts };
}

/**
 * Plans the columns: the cards in order, each column taking them while it stays no taller than
 * the tallest a column may be, and always at least one, unless it begins under a wide card: there
 * it may stay empty. That height is `limit` where the cards fit into `columns` columns so, and
 * otherwise the least that fits them. A group starts a new column wherever the cards from it on
 * still fit into the columns left. Order is kept, reading down each column and then across.
 * @template T
 * @param {T[][]} groups  the cards in reading order, group by group
 * @param {(card: T) => number} heightOf
 * @param {{ limit: number, columns: number, gap: number, starts?: number[] }} room
 *   how tall a column may grow before the page would scroll, how many columns fit side by side,
 *   the space between two cards, and where each column begins, at the top unless said otherwise
 * @returns {T[][]}
 */
export function planColumns(groups, heightOf, { limit, columns, gap, starts = [] }) {
  const cards = groups.flat();
  /** Where in `cards` each group begins. */
  const groupStarts = new Set();
  let at = 0;
  for (const group of groups) {
    groupStarts.add(at);
    at += group.length;
  }

  /**
   * The cards from `from` on, poured into the columns from `first` on, each taking them while they
   * fit: as few columns as that height allows, but for the cards sent on to the next one.
   * @param {number} from @param {number} first @param {number} most
   * @param {(card: number, next: number) => boolean} [apart]  whether a card goes on to the next
   *   column though it would fit under the one before it
   * @returns {T[][]}
   */
  const pour = (from, first, most, apart = () => false) => {
    /** @type {T[][]} */
    const plan = [];
    let column = /** @type {T[]} */ ([]), height = 0;
    const next = () => {
      plan.push(column);
      column = [];
    };
    /** How tall the column would be with one more card in it. @param {T} card */
    const grown = card => (column.length > 0 ? height + gap : starts[first + plan.length] ?? 0) + heightOf(card);
    for (let i = from; i < cards.length; i++) {
      const card = cards[i];
      if (column.length > 0 && apart(i, first + plan.length + 1)) next();
      // A column that begins at the top takes any card, however tall.
      while (grown(card) > most && (column.length > 0 || starts[first + plan.length])) next();
      height = grown(card);
      column.push(card);
    }
    if (column.length > 0) plan.push(column);
    return plan;
  };
  const most = pour(0, 0, limit).length <= columns ? limit : leastFitting();
  return pour(0, 0, most, (i, next) => groupStarts.has(i) && pour(i, next, most).length <= columns - next);

  /** The least height a column may have for the cards to fit into `columns` columns. */
  function leastFitting() {
    // It is the height of some run of cards one after another, from where some column begins: try
    // them from the lowest up. They are summed as pour sums them, so the run that is the answer fits.
    const runs = [];
    for (const start of new Set([0, ...starts])) {
      for (let first = 0; first < cards.length; first++) {
        let run = start + heightOf(cards[first]);
        runs.push(run);
        for (let next = first + 1; next < cards.length; next++) runs.push(run = run + gap + heightOf(cards[next]));
      }
    }
    const least = runs.filter(run => run > limit).sort((a, b) => a - b).find(run => pour(0, 0, run).length <= columns);
    if (least === undefined) throw new Error('No column height fits the cards, though one column of them all must.');
    return least;
  }
}

/**
 * The most whole pixels a card can be made taller by, given what fits. Whatever fits does so with less as well.
 * @param {number} most  no more than that, and none where it is below that
 * @param {(more: number) => boolean} fits
 */
export function roomFor(most, fits) {
  let [least, over] = [0, Math.max(0, Math.floor(most)) + 1];
  while (over - least > 1) {
    const more = Math.floor((least + over) / 2);
    if (fits(more)) least = more;
    else over = more;
  }
  return least;
}

/**
 * Lays the board's cards out in planned columns whenever the window is wide enough for two
 * columns of at least the board's `--column-min-width`, sharing the board's width between as
 * many as fit, and keeps doing so as the window or any card changes size, until `signal` aborts.
 * The cards are placed, never moved in the page, so nothing in them starts over. With the window
 * they are in their places at once; with a card they glide there.
 * @param {HTMLElement} board
 * @param {{ above: HTMLElement, glide: import('./glide.js').Glide, changed: () => void, signal: AbortSignal }} parts
 *   what stands above the board, what has the cards change size and place, and what to call once they have been laid out for a
 *   card that changed, or have come to where they were going
 */
export function spreadBoard(board, { above, glide, changed, signal }) {
  const groups = /** @type {HTMLElement[][]} */ ([...board.querySelectorAll(':scope > .column')].map(group => [...group.children]));
  if (groups.length === 0) throw new Error('The board has no columns to spread.');
  const cards = groups.flat();
  const root = document.documentElement;
  const isWide = (/** @type {HTMLElement} */ card) => card.classList.contains('is-wide');
  /** Whether a card is to take the room there is. Folded it needs none, and keeps what it had for when it is opened. @param {HTMLElement} card */
  const takesRoom = card => card.classList.contains('takes-room') && !card.classList.contains('is-folded');
  /** How much taller the card that takes room has been made. */
  let taken = 0;
  /** How much it has a use for at its width; null while that is not known. */
  let use = /** @type {number | null} */ (null);
  /** Where the cards were last put, and how wide. */
  let laid = '';

  function unspread() {
    if (!board.classList.contains('is-spread')) return;
    board.classList.remove('is-spread');
    board.style.height = '';
    root.style.removeProperty('--page-width');
    for (const card of cards) {
      card.style.left = card.style.top = card.style.width = '';
      card.style.removeProperty('--room-taken');
    }
    taken = 0;
    laid = '';
  }

  /** Finds out how much room a card has a use for: what it takes when there is no end of it. @param {HTMLElement} card */
  function useOf(card) {
    const [most, least] = ['1e5px', '0px'].map(room => {
      card.style.setProperty('--room-taken', room);
      return glide.natural(card);
    });
    card.style.setProperty('--room-taken', `${taken}px`);
    return most - least;
  }

  /** @param {boolean} [jumps]  whether every card is to be as tall as it is now, and in its place at once */
  function layout(jumps = false) {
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
      if (jumps) for (const card of cards) glide.jump(card);
      return;
    }
    const width = (room - (columns - 1) * gap) / columns;
    const widen = () => {
      board.classList.add('is-spread');
      for (const card of cards) card.style.width = `${isWide(card) ? 2 * width + gap : width}px`;
    };
    if (jumps) {
      use = null;
      // Spread first, so every card is measured at the width it will have.
      widen();
      for (const card of cards) glide.jump(card);
    }
    const limit = window.innerHeight - (board.getBoundingClientRect().top + window.scrollY);
    const heightOf = (/** @type {HTMLElement} */ card) => glide.heightOf(card);
    const shown = groups.map(group => group.filter(card => heightOf(card) > 0));
    const wide = shown.flat().filter(isWide);
    const others = shown.map(group => group.filter(card => !isWide(card)));
    const roomy = wide.find(takesRoom);

    /**
     * Where every card goes, how far down the lowest of them reaches, and how many columns that takes.
     * @param {number} more  how much taller than it has to be the card that takes room is
     * @param {number} limit  how tall a column may be, as long as they all fit so
     */
    const arrange = (more, limit) => {
      const tallOf = (/** @type {HTMLElement} */ card) => (card === roomy ? heightOf(card) - taken + more : heightOf(card));
      const { places, starts } = placeWide(wide.map(tallOf), { columns, gap: rowGap });
      const plan = planColumns(others, heightOf, { limit, columns, gap: rowGap, starts });
      let tallest = 0;
      /** @type {{ card: HTMLElement, left: number, top: number }[]} */
      const spots = [];
      /** Notes where a card goes, and says how far down it reaches. @param {HTMLElement} card @param {number} column @param {number} top */
      const put = (card, column, top) => {
        spots.push({ card, left: parseFloat(style.paddingLeft) + column * (width + gap), top });
        const foot = top + tallOf(card);
        tallest = Math.max(tallest, foot);
        return foot;
      };
      wide.forEach((card, i) => put(card, places[i].column, places[i].top));
      plan.forEach((column, c) => {
        let top = starts[c];
        for (const card of column) top = put(card, c, top) + rowGap;
      });
      return { spots, tallest, used: Math.max(plan.length, ...places.map(({ column }) => column + 2)) };
    };
    let arranged = arrange(0, limit);
    if (roomy) {
      // The card itself ends in sight, above the page's margin, and the page ends no lower than it would without.
      const inSight = limit - parseFloat(style.marginBottom), foot = Math.max(inSight, arranged.tallest);
      const { top } = /** @type {{ top: number }} */ (arranged.spots.find(({ card }) => card === roomy));
      use ??= useOf(roomy);
      const room = roomFor(Math.min(use, inSight - top - (heightOf(roomy) - taken)), more => arrange(more, foot).tallest <= foot);
      // Measured anew it may come out a hair different, which must not have the card change size for ever.
      const isNew = Math.abs(room - taken) > 1;
      arranged = arrange(isNew ? room : taken, foot);
      if (isNew) {
        taken = room;
        roomy.style.setProperty('--room-taken', `${taken}px`);
        if (jumps) glide.jump(roomy);
        else glide.resize(roomy);
      }
    }
    const { spots, tallest, used } = arranged;
    const pageWidth = used * width + (used - 1) * gap + padding;
    const place = () => {
      widen();
      for (const { card, left, top } of spots) {
        card.style.left = `${left}px`;
        card.style.top = `${top}px`;
      }
      board.style.height = `${tallest}px`;
      root.style.setProperty('--page-width', `${pageWidth}px`);
    };
    const placed = spots.map(({ card }) => card);
    // Left alone where nothing goes elsewhere, so that a card on its way there is not sent off anew.
    const before = laid;
    laid = JSON.stringify([width, tallest, pageWidth, spots.map(({ card, left, top }) => [card.dataset.card, left, top])]);
    if (jumps) glide.place(placed, place);
    else if (laid === before) glide.stay();
    else glide.move(placed, place);
  }

  // A card growing or folding lays the board out again, once a frame however many changed.
  let pending = 0;
  glide.changed = () => {
    pending ||= requestAnimationFrame(() => {
      pending = 0;
      layout();
      changed();
    });
  };
  // What is in the cards is watched rather than the cards: they are given their size here, step by
  // step, and a browser reports it as an error when what it tells of is changed for being told of.
  const observer = new ResizeObserver(seen => {
    // The one card that fills a phone's screen has its size from that.
    const jumps = root.classList.contains('wide-tab-open');
    for (const card of new Set(seen.map(({ target }) => /** @type {HTMLElement} */ (target.parentElement)))) {
      if (jumps) glide.jump(card);
      else glide.resize(card);
    }
    glide.changed();
  });
  for (const card of cards) for (const part of card.children) observer.observe(part);
  // The taller it is, the less of the window is left for the cards.
  const overhead = new ResizeObserver(() => glide.changed());
  overhead.observe(above);
  window.addEventListener('resize', () => layout(true), { signal });
  signal.addEventListener('abort', () => {
    observer.disconnect();
    overhead.disconnect();
    cancelAnimationFrame(pending);
    glide.stop();
    unspread();
  });
  layout(true);
}
