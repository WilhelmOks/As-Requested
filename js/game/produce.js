// Making ducks, by hand or by press, and dressing and packing one waiting in the shop: what it takes comes
// out of the stock, and it goes up for sale.

import { VINYL } from '../data/supplies.js';
import { duckNeeds, needOnHand, optionNeeds, takeNeed, wearNeeds } from './derived.js';
import { putOnShelf } from './shelf.js';
import { isPlain, optionsOf, plainStyle } from './style.js';

/**
 * Makes a duck in a style, or some of the same at once, and puts it up for sale. A free one uses nothing;
 * otherwise everything it needs must be on hand, which its caller checks first.
 * @param {import('./state.js').GameState} state
 * @param {import('./style.js').DuckStyle} style
 * @param {object} [how]
 * @param {import('../data/packages.js').Package | null} [how.packedIn]  null for a duck left unpacked
 * @param {boolean} [how.free]
 * @param {number} [how.vinyl]  the vinyl it is moulded from, where a press's yield makes it less than a duck's worth
 * @param {number} [how.n]  how many of them
 */
export function produceDuck(state, style, { packedIn = null, free = false, vinyl, n = 1 } = {}) {
  if (!free) {
    const needs = duckNeeds(style, packedIn, vinyl).map(need => ({ ...need, n: need.n * n }));
    if (needs.some(need => needOnHand(state, need) < need.n)) {
      throw new Error('A duck was made without what it needs; its maker must check first.');
    }
    for (const need of needs) takeNeed(state, need);
  }
  state.ducksMade += n;
  putUp(state, style, packedIn, n);
}

/**
 * Presses plain ducks, as many of those due as there is vinyl for. All of them at once: the presses on the AI's own
 * land come to so many that one after another would hold up everything that moves on the page.
 * @param {import('./state.js').GameState} state
 * @param {number} due  a whole number
 * @param {number} vinyl  what each of them takes
 * @returns {number}  how many it made
 */
export function pressPlain(state, due, vinyl) {
  let n = Math.min(due, Math.floor(state.supplies[VINYL] / vinyl));
  // What is divided can come out as one more than there is enough for, by a trace.
  if (n * vinyl > state.supplies[VINYL]) n--;
  if (n > 0) produceDuck(state, plainStyle(), { vinyl, n });
  return n;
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
 * Puts a duck up for sale, or some of the same: among the plain ones, or among those of its kind where it wears anything or is packed.
 * @param {import('./state.js').GameState} state
 * @param {import('./style.js').DuckStyle} style
 * @param {import('../data/packages.js').Package | null} packedIn
 * @param {number} [n]
 */
function putUp(state, style, packedIn, n = 1) {
  if (isPlain(style) && !packedIn) state.stockPlain += n;
  else putOnShelf(state.stockStyled, { style, packedIn: packedIn?.id }, n);
}
