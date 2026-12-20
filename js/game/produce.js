// Making a duck, by hand or by press, and dressing and packing one waiting in the shop: what it takes comes
// out of the stock, and it goes up for sale.

import { duckNeeds, needOnHand, optionNeeds, takeNeed, wearNeeds } from './derived.js';
import { putOnShelf } from './shelf.js';
import { isPlain, optionsOf } from './style.js';

/**
 * Makes a duck in a style and puts it up for sale. A free one uses nothing; otherwise everything
 * it needs must be on hand, which its caller checks first.
 * @param {import('./state.js').GameState} state
 * @param {import('./style.js').DuckStyle} style
 * @param {object} [how]
 * @param {import('../data/packages.js').Package | null} [how.packedIn]  null for a duck left unpacked
 * @param {boolean} [how.free]
 * @param {number} [how.vinyl]  the vinyl it is moulded from, where a press's yield makes it less than a duck's worth
 */
export function produceDuck(state, style, { packedIn = null, free = false, vinyl } = {}) {
  if (!free) {
    const needs = duckNeeds(style, packedIn, vinyl);
    if (needs.some(need => needOnHand(state, need) < need.n)) {
      throw new Error('A duck was made without what it needs; its maker must check first.');
    }
    for (const need of needs) takeNeed(state, need);
  }
  state.ducksMade += 1;
  putUp(state, style, packedIn);
}

/**
 * Dresses a plain duck waiting in the shop, packs it, or both: the raw supplies and materials for
 * what it wears and for its package come out of the stock, what it was given goes to the back of the
 * turns, and it goes back up for sale. It is the same duck, so no duck is counted as made. A plain
 * duck and everything it is given takes must be on hand, which its dresser checks first.
 * @param {import('./state.js').GameState} state
 * @param {import('./style.js').DuckStyle} style
 * @param {import('../data/packages.js').Package | null} packedIn  null for a duck left unpacked
 */
export function dressDuck(state, style, packedIn) {
  const takes = wearNeeds(style, packedIn);
  if (state.stockPlain < 1 || takes.length === 0 || takes.some(need => needOnHand(state, need) < need.n)) {
    throw new Error('A duck was dressed without a plain duck, anything to give it, or what that takes; its dresser must check first.');
  }
  for (const need of takes) takeNeed(state, need);
  const given = [...optionsOf(style), ...(packedIn ? [packedIn] : [])].filter(thing => optionNeeds(thing).length > 0).map(thing => thing.id);
  state.lastWorn = [...state.lastWorn.filter(id => !given.includes(id)), ...given];
  state.stockPlain -= 1;
  putUp(state, style, packedIn);
}

/**
 * Puts a duck up for sale: among the plain ones, or among those of its kind where it wears anything or is packed.
 * @param {import('./state.js').GameState} state
 * @param {import('./style.js').DuckStyle} style
 * @param {import('../data/packages.js').Package | null} packedIn
 */
function putUp(state, style, packedIn) {
  if (isPlain(style) && !packedIn) state.stockPlain += 1;
  else putOnShelf(state.stockStyled, { style, packedIn: packedIn?.id });
}
