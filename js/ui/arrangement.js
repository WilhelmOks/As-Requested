// The arrangement of the cards that the player made by hand on a wide screen: in which column each
// lies, and above which others. How far down it lies follows from that, as every card lies as far up
// as those above it let it. An arrangement is for as many columns as the window had room for when it
// was made; where there is room for more or fewer the cards still lie as the page has them (see spread.js).

/**
 * Where a card lies. A wide one lies over the column to the right of it too. Only how the columns
 * lie to each other counts, so that another can come to be on either side.
 * @typedef {{ card: string, column: number }} Spot  the card by its name
 */

/**
 * The cards of every arrangement there is, from the top down, by how many columns it is for. One
 * out of sight keeps its place.
 * @typedef {Record<string, Spot[]>} Arrangements
 */

/** A card as it lies: over how many columns, and how tall, which is nought while it is out of sight. @typedef {Spot & { span: number, height: number }} Block */

/** The player's arrangements from the text they were kept as, none where there is none. @param {string | null | undefined} text @returns {Arrangements} */
export const arrangementsFrom = text => (text ? JSON.parse(text) : {});

/** Only where the cards lie. @param {Block[]} blocks @returns {Spot[]} */
export const spotsOf = blocks => blocks.map(({ card, column }) => ({ card, column }));

/** Those of some cards that are in sight. @template {Block} B @param {B[]} blocks */
export const inSight = blocks => blocks.filter(({ height }) => height > 0);

/** The first of the columns that have cards in sight. @param {Block[]} blocks */
export const firstColumn = blocks => inSight(blocks).reduce((first, { column }) => Math.min(first, column), Infinity);

/** The column after the last of those. @param {Block[]} blocks */
export const endColumn = blocks => inSight(blocks).reduce((end, { column, span }) => Math.max(end, column + span), -Infinity);

/**
 * How far down each card begins.
 * @param {Block[]} blocks  from the top down @param {number} gap  the space between two
 * @returns {(Block & { top: number })[]}
 */
export function stack(blocks, gap) {
  /** Where the next card begins in every column. @type {Map<number, number>} */
  const ends = new Map();
  return blocks.map(block => {
    const under = Array.from({ length: block.span }, (_, i) => block.column + i);
    const top = Math.max(...under.map(column => ends.get(column) ?? 0));
    if (block.height > 0) for (const column of under) ends.set(column, top + block.height + gap);
    return { ...block, top };
  });
}

/**
 * The cards with one more among them: in its column, above the first whose middle lies lower than that one begins.
 * @param {Block[]} blocks  from the top down @param {Block} added @param {number} top  how far down it is to begin @param {number} gap  the space between two
 * @returns {Block[]}
 */
export function putIn(blocks, added, top, gap) {
  const middle = (/** @type {Block & { top: number }} */ block) => block.top + block.height / 2;
  const isBeside = (/** @type {Block} */ { column, span }) => column >= added.column + added.span || added.column >= column + span;
  /** @type {(Block & { top: number })[]} */
  const stacked = stack(blocks, gap).sort((a, b) => middle(a) - middle(b));
  const below = stacked.findIndex(block => !isBeside(block) && middle(block) > top);
  const at = below < 0 ? stacked.length : below;
  return [...stacked.slice(0, at), added, ...stacked.slice(at)].map(({ card, column, span, height }) => ({ card, column, span, height }));
}

/**
 * The column a card is carried to: the nearest, but none farther out than right beside the others,
 * and none that has them lie over more columns than there is room for. One without others has nowhere to go.
 * @param {number} nearest  the column its left edge is at, in parts of one @param {Block} carried
 * @param {Block[]} others @param {number} columns  how many there is room for
 */
export function columnFor(nearest, { column, span }, others, columns) {
  if (inSight(others).length === 0) return column;
  const first = firstColumn(others), end = endColumn(others);
  const least = Math.max(first - span, end - columns), most = Math.min(end, first + columns - span);
  return Math.min(most, Math.max(least, Math.round(nearest)));
}
