// Making a duck, by hand or by press, and dressing and packing one waiting in the shop: what it takes comes
// out of the stock, and it goes up for sale.

import { duckNeeds, needOnHand, optionNeeds, takeNeed, wearNeeds } from './derived.js';
import { isPlain, optionsOf } from './style.js';

/**
 * Makes a duck in a style and puts it up for sale. A free one uses nothing; otherwise everything
 * it needs must be on hand, which its caller checks first.
 * @param {import('./state.js').GameState} state
 * @param {import('./style.js').DuckStyle} style
 * @param {boolean} [free]
 * @param {number} [vinyl]  the vinyl it is moulded from, where a press's yield makes it less than a duck's worth
 */
export function produceDuck(state, style, free = false, vinyl) {
  if (!free) {
    const needs = duckNeeds(style, vinyl);
    if (needs.some(need => needOnHand(state, need) < need.n)) {
      throw new Error('A duck was made without what it needs; its maker must check first.');
    }
    for (const need of needs) takeNeed(state, need);
  }
  state.ducksMade += 1;
  if (isPlain(style)) state.stockPlain += 1;
  else state.stockStyled.push({ style: { ...style } });
}

/**
 * Dresses a plain duck waiting in the shop, and packs it: the raw supplies and materials for what it
 * wears and for its package come out of the stock, what it wears goes to the back of the turns, and
 * it goes back up for sale in its style. It is the same duck, so no duck is counted as made. A plain
 * duck and everything the two take must be on hand, which its dresser checks first.
 * @param {import('./state.js').GameState} state
 * @param {import('./style.js').DuckStyle} style
 * @param {import('../data/packages.js').Package | null} packedIn  null for a duck left unpacked
 */
export function dressDuck(state, style, packedIn) {
  const takes = wearNeeds(style, packedIn);
  if (state.stockPlain < 1 || isPlain(style) || takes.some(need => needOnHand(state, need) < need.n)) {
    throw new Error('A duck was dressed without a plain duck, a style, or what that or its package takes; its dresser must check first.');
  }
  for (const need of takes) takeNeed(state, need);
  const worn = optionsOf(style).filter(option => optionNeeds(option).length > 0).map(option => option.id);
  state.lastWorn = [...state.lastWorn.filter(id => !worn.includes(id)), ...worn];
  state.stockPlain -= 1;
  state.stockStyled.push({ style: { ...style }, ...(packedIn && { packedIn: packedIn.id }) });
}
