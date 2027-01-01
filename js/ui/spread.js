// Laying the board out on a wide screen. The cards are read in the page's order, group after
// group, and poured down one column after another. A group starts a column of its own wherever
// the window has room for one, and carries on under the group before only where it would otherwise
// need more columns than fit side by side, or taller ones. Each column is as tall as the window lets it be before the page would scroll;
// where the cards do not fit that way, the columns are made just tall enough to hold them all.
// A wide card, marked `is-wide`, lies over two columns at the top, and the cards poured down those
// begin under it. One marked `takes-room` is made as much taller as the window has room for below
// it and as it has a use for. Where that is a wide one, cards that would lie there go to other
// columns, as long as the page does not get longer for it; any other takes only what is left once
// all have their columns, and pushes none out of sight. Where only one column fits, the page's own columns stand as they are.
// Where the player has arranged the cards by hand (see arrangement.js), they lie by that instead.

import { columnFor, endColumn, firstColumn, inSight, putIn, spotsOf, stack } from './arrangement.js';

/** @typedef {import('./arrangement.js').Block} Block */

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
 *
 * A card that is new to an arrangement of the player's comes to lie in it about where it would
 * without one. While the player has a card in hand, the others make room for it where it would
 * lie if it were let go, and the page stays as wide as it was.
 * @param {HTMLElement} board
 * @param {{ above: HTMLElement, glide: import('./glide.js').Glide, arrangements: import('./arrangement.js').Arrangements, arranged: () => void, changed: () => void, signal: AbortSignal }} parts
 *   what stands above the board, what has the cards change size and place, the player's arrangements and what to call once
 *   one of them has changed, and what to call once the cards have been laid out for a card that changed, or have come to where they were going
 * @returns {import('./carry.js').Hand}  what takes a card up and lets it go
 */
export function spreadBoard(board, { above, glide, arrangements, arranged, changed, signal }) {
  const groups = /** @type {HTMLElement[][]} */ ([...board.querySelectorAll(':scope > .column')].map(group => [...group.children]));
  if (groups.length === 0) throw new Error('The board has no columns to spread.');
  const cards = groups.flat();
  const root = document.documentElement;
  const isWide = (/** @type {HTMLElement} */ card) => card.classList.contains('is-wide');
  /** Whether a card is to take the room there is. Folded it needs none, and keeps what it had for when it is opened. @param {HTMLElement} card */
  const takesRoom = card => card.classList.contains('takes-room') && !card.classList.contains('is-folded');
  /** How much room each card that takes any has been given. It is made no taller than it has a use for. @type {Map<HTMLElement, number>} */
  const given = new Map();
  /** How tall each of them is without any, as far as that is known. @type {Map<HTMLElement, number>} */
  const leasts = new Map();
  /** How much the one that others make way for has a use for at its width; null while that is not known. */
  let use = /** @type {number | null} */ (null);
  /** Where the cards were last put, and how wide. */
  let laid = '';
  const nameOf = (/** @type {HTMLElement} */ card) => /** @type {string} */ (card.dataset.card);
  const named = new Map(cards.map(card => [nameOf(card), card]));
  const spanOf = (/** @type {HTMLElement} */ card) => (isWide(card) ? 2 : 1);
  /**
   * How the board is spread: for how many columns there is room, which of them the page begins with and how many
   * it has, how far it is from one to the next and from the page's edge to the first, the space between two cards
   * in one, and the cards from the top down, those that take room only as tall as they have to be.
   * @type {{ columns: number, first: number, used: number, step: number, edge: number, gap: number, blocks: Block[] } | null}
   */
  let grid = null;
  /**
   * The card in the player's hand: by where in it the hand has it, how the cards lie with it let go now, its place on the
   * board then, where in the window it is now, and how the cards were laid when it was taken up. An outline marks its place.
   * @type {{ card: HTMLElement, grip: { x: number, y: number }, spots: import('./arrangement.js').Spot[], place: { left: number, top: number }, at: { left: number, top: number }, before: string, outline: HTMLElement } | null}
   */
  let held = null;

  /** Has no card in hand any more, for the next layout to send it to its place. */
  function letGo() {
    if (!held) return;
    const { left, top } = board.getBoundingClientRect();
    glide.release();
    held.outline.remove();
    held.card.classList.remove('is-held');
    root.classList.remove('is-carrying');
    follow({ left, top });
    held = null;
    laid = '';
  }

  /**
   * Has the card in hand be seen where the hand is, by how far that is from its place.
   * @param {{ left: number, top: number }} [from]  where in the window its place is counted from: as long as it is in hand from the
   *   window's own corner, for it to leave the page as long as it is wherever it is carried
   */
  function follow(from = { left: 0, top: 0 }) {
    if (held) held.card.style.translate = `${held.at.left - from.left - held.place.left}px ${held.at.top - from.top - held.place.top}px`;
  }

  function unspread() {
    grid = null;
    if (!board.classList.contains('is-spread')) return;
    letGo();
    board.classList.remove('is-spread');
    board.style.height = '';
    root.style.removeProperty('--page-width');
    for (const card of cards) {
      card.style.left = card.style.top = card.style.width = card.style.translate = '';
      card.style.removeProperty('--room-given');
    }
    given.clear();
    laid = '';
  }

  /** Finds out how tall a card would be with so much room. @param {HTMLElement} card @param {string} room */
  function tallWith(card, room) {
    card.style.setProperty('--room-given', room);
    const tall = glide.natural(card);
    card.style.setProperty('--room-given', `${given.get(card) ?? 0}px`);
    return tall;
  }

  /** How tall a card that takes room is without any. @param {HTMLElement} card */
  function leastOf(card) {
    const least = leasts.get(card) ?? tallWith(card, '0px');
    leasts.set(card, least);
    return least;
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
      leasts.clear();
      use = null;
      // Spread first, so every card is measured at the width it will have.
      widen();
      for (const card of cards) glide.jump(card);
    }
    const limit = window.innerHeight - (board.getBoundingClientRect().top + window.scrollY);
    const heightOf = (/** @type {HTMLElement} */ card) => glide.heightOf(card);
    // There is nothing to hold on to in a card that has gone, and another width has other places.
    if (held && (heightOf(held.card) === 0 || grid?.columns !== columns)) letGo();
    const shown = groups.map(group => group.filter(card => heightOf(card) > 0));
    const wide = shown.flat().filter(isWide);
    const others = shown.map(group => group.filter(card => !isWide(card)));
    const roomy = shown.flat().filter(takesRoom);
    /** The one the others make way for. */
    const foremost = roomy.find(isWide);
    /** Those that have not been given theirs yet. */
    const waiting = new Set(roomy);
    // What is in a folded one may change unseen.
    for (const card of cards) if (!takesRoom(card)) leasts.delete(card);
    // What it has a use for is all it takes when there is no end of it.
    if (foremost) use ??= tallWith(foremost, '1e5px') - leastOf(foremost);

    const tallOf = (/** @type {HTMLElement} */ card) => (waiting.has(card) ? leastOf(card) : heightOf(card));
    /** The same with so much room given to the one the others make way for. @param {number} room */
    const tallGiven = room => (/** @type {HTMLElement} */ card) => (card === foremost ? leastOf(card) + Math.min(use ?? 0, room) : tallOf(card));
    const blockOf = (/** @type {HTMLElement} */ card, /** @type {number} */ column) => ({ card: nameOf(card), column, span: spanOf(card), height: roomy.includes(card) ? leastOf(card) : heightOf(card) });

    /**
     * Where every card goes as the page has them, and how far down the lowest of them reaches.
     * @param {number} room  how much is given to the one the others make way for
     * @param {number} limit  how tall a column may be, as long as they all fit so
     */
    const pour = (room, limit) => {
      const tallOf = tallGiven(room);
      const { places, starts } = placeWide(wide.map(tallOf), { columns, gap: rowGap });
      const plan = planColumns(others, tallOf, { limit, columns, gap: rowGap, starts });
      let tallest = 0;
      /** @type {{ card: HTMLElement, column: number, top: number }[]} */
      const spots = [];
      /** Notes where a card goes, and says how far down it reaches. @param {HTMLElement} card @param {number} column @param {number} top */
      const put = (card, column, top) => {
        spots.push({ card, column, top });
        const foot = top + tallOf(card);
        tallest = Math.max(tallest, foot);
        return foot;
      };
      wide.forEach((card, i) => put(card, places[i].column, places[i].top));
      plan.forEach((column, c) => {
        let top = starts[c];
        for (const card of column) top = put(card, c, top) + rowGap;
      });
      return { spots, tallest };
    };

    /** The cards as the player has arranged them, with those new to that among them; null where the player has not. */
    const byHand = () => {
      const spots = held?.spots ?? arrangements[columns];
      if (!spots) return null;
      let blocks = spots.map(({ card: name, column }) => {
        const card = named.get(name);
        return card ? blockOf(card, column) : { card: name, column, span: 1, height: 0 };
      });
      const first = inSight(blocks).length > 0 ? firstColumn(blocks) : 0;
      const isNew = (/** @type {HTMLElement} */ card) => !spots.some(spot => spot.card === nameOf(card));
      const added = shown.flat().some(isNew) ? pour(0, limit).spots.filter(({ card }) => isNew(card)) : [];
      for (const { card, column, top } of added.sort((a, b) => a.top - b.top)) blocks = putIn(blocks, blockOf(card, first + column), top, rowGap);
      if (added.length > 0) {
        if (held) held.spots = spotsOf(blocks);
        else {
          arrangements[columns] = spotsOf(blocks);
          arranged();
        }
      }
      // What was out of sight meanwhile may lie farther out than there is room for now.
      const end = (inSight(blocks).length > 0 ? firstColumn(blocks) : 0) + columns;
      return blocks.map(block => ({ ...block, column: Math.min(block.column, end - block.span) }));
    };
    const own = byHand();

    /** Where every card goes that lies in such an order, and how far down each and the lowest of them reaches. @param {Block[]} blocks @param {(card: HTMLElement) => number} tallOf */
    const lay = (blocks, tallOf) => {
      const cards = inSight(blocks).map(block => {
        const card = /** @type {HTMLElement} */ (named.get(block.card));
        return { ...block, height: tallOf(card) };
      });
      const spots = stack(cards, rowGap).map(({ card, column, top, height }) => ({ card: /** @type {HTMLElement} */ (named.get(card)), column, top, foot: top + height }));
      return { spots, tallest: Math.max(...spots.map(({ foot }) => foot)) };
    };
    /** @param {number} room @param {number} limit */
    const arrange = (room, limit) => (own && inSight(own).length > 0 ? lay(own, tallGiven(room)) : pour(room, limit));
    /** Gives a card so much room. Measured anew it may come out a hair different, which must not have the card change size for ever. @param {HTMLElement} card @param {number} room */
    const give = (card, room) => {
      waiting.delete(card);
      const had = given.get(card);
      if (had !== undefined && Math.abs(room - had) <= 1) return;
      given.set(card, room);
      card.style.setProperty('--room-given', `${room}px`);
      if (jumps) glide.jump(card);
      else glide.resize(card);
    };
    // A card that takes room itself ends in sight, above the page's margin.
    const lowest = limit - parseFloat(style.marginBottom);
    let arranging = arrange(0, limit);
    if (foremost) {
      // And the page ends no lower than it would without.
      const foot = Math.max(lowest, arranging.tallest);
      const { top } = /** @type {{ top: number }} */ (arranging.spots.find(({ card }) => card === foremost));
      const room = roomFor(lowest - top - leastOf(foremost), room => arrange(room, foot).tallest <= foot);
      give(foremost, room);
      arranging = arrange(room, foot);
    }
    const middle = (/** @type {{ card: HTMLElement, top: number }} */ { card, top }) => top + tallOf(card) / 2;
    const blocks = own ?? [...arranging.spots].sort((a, b) => middle(a) - middle(b)).map(({ card, column }) => blockOf(card, column));
    for (const card of [...waiting]) {
      // As though it took all it is given, so that more coming into it has nothing else to be found out.
      const layWith = (/** @type {number} */ room) => lay(blocks, other => (other === card ? leastOf(card) + room : tallOf(other))).spots;
      const without = layWith(0);
      give(card, roomFor(lowest, room => layWith(room).every(({ foot }, i) => foot <= Math.max(lowest, without[i].foot))));
    }
    const { spots: laidOut, tallest } = lay(blocks, tallOf);
    const { first, used } = held && grid ? grid : { first: firstColumn(blocks), used: endColumn(blocks) - firstColumn(blocks) };
    const step = width + gap, edge = parseFloat(style.paddingLeft);
    const spots = laidOut.map(({ card, column, top }) => ({ card, left: edge + (column - first) * step, top }));
    grid = { columns, first, used, step, edge, gap: rowGap, blocks };
    const pageWidth = used * step - gap + padding;
    const place = () => {
      widen();
      for (const { card, left, top } of spots) {
        card.style.left = `${left}px`;
        card.style.top = `${top}px`;
        card.style.translate = '';
      }
      if (held) {
        Object.assign(held.outline.style, { left: held.card.style.left, top: held.card.style.top, width: held.card.style.width, height: `${heightOf(held.card)}px` });
        follow();
      }
      board.style.height = `${tallest}px`;
      root.style.setProperty('--page-width', `${pageWidth}px`);
    };
    const placed = spots.map(({ card }) => card);
    if (held) held.place = /** @type {{ left: number, top: number }} */ (spots.find(({ card }) => card === held?.card));
    // Left alone where nothing goes elsewhere, so that a card on its way there is not sent off anew.
    const before = laid;
    laid = JSON.stringify([width, tallest, pageWidth, spots.map(({ card, left, top }) => [card.dataset.card, left, top]).sort()]);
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
      if (jumps || glide.resize(card)) leasts.delete(card);
    }
    glide.changed();
  });
  for (const card of cards) for (const part of card.children) observer.observe(part);
  // The taller it is, the less of the window is left for the cards.
  const overhead = new ResizeObserver(() => glide.changed());
  overhead.observe(above);
  window.addEventListener('resize', () => {
    letGo();
    layout(true);
  }, { signal });
  signal.addEventListener('abort', () => {
    observer.disconnect();
    overhead.disconnect();
    cancelAnimationFrame(pending);
    glide.stop();
    unspread();
  });
  layout(true);

  return {
    take(card, { x, y }) {
      if (!grid) return false;
      const { left, top } = card.getBoundingClientRect(), at = { left, top };
      const outline = document.createElement('div');
      outline.className = 'card-place';
      // The first on the board, for every card to lie over it.
      board.prepend(outline);
      held = { card, grip: { x: x - left, y: y - top }, spots: spotsOf(grid.blocks), place: at, at, before: laid, outline };
      card.classList.add('is-held');
      root.classList.add('is-carrying');
      glide.hold(card);
      // Laid out anew, for the outline to be where the card lies.
      laid = '';
      layout();
      return true;
    },
    carry({ x, y }) {
      if (!held || !grid) return;
      const { left, top } = board.getBoundingClientRect(), { columns, first, step, edge, gap, blocks } = grid, name = nameOf(held.card);
      held.at = { left: x - held.grip.x, top: y - held.grip.y };
      const own = /** @type {Block} */ (blocks.find(({ card }) => card === name)), others = blocks.filter(block => block !== own);
      const column = columnFor(first + (held.at.left - left - edge) / step, own, others, columns);
      const spots = spotsOf(putIn(others, { ...own, column }, held.at.top - top, gap));
      if (JSON.stringify(spots) !== JSON.stringify(held.spots)) {
        held.spots = spots;
        layout();
      }
      follow();
    },
    drop(isKept) {
      if (!held || !grid) return;
      // Put back where it was, it leaves the cards to be arranged as they were.
      if (isKept && laid !== held.before) {
        arrangements[grid.columns] = held.spots;
        arranged();
      }
      letGo();
      layout();
    },
  };
}
