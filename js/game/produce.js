// Making a duck, by hand or by press, and dressing one waiting in the shop: what it takes comes
// out of the stock, and it goes up for sale.

import { duckNeeds, needOnHand } from './derived.js';
import { isPlain } from './style.js';

/**
 * Makes a duck in a style and puts it up for sale. A free one uses nothing; otherwise everything
 * it needs must be on hand, which its caller checks first.
 * @param {import('./state.js').GameState} state
 * @param {import('./style.js').DuckStyle} style
 * @param {boolean} [free]
 */
export function produceDuck(state, style, free = false) {
  if (!free) {
    const needs = duckNeeds(style);
    if (needs.some(need => needOnHand(state, need) < need.n)) {
      throw new Error('A duck was made without what it needs; its maker must check first.');
    }
    for (const need of needs) {
      if ('supply' in need) state.supplies[need.supply.id] -= need.n;
      else state.storeroom[need.item.id] -= need.n;
    }
  }
  state.ducksMade += 1;
  if (isPlain(style)) state.stockPlain += 1;
  else state.stockStyled.push({ style: { ...style } });
}

/**
 * Dresses a plain duck waiting in the shop: what it wears comes out of the storeroom, and it goes
 * back up for sale in its style. It is the same duck, so no duck is counted as made. A plain duck
 * and everything the style takes must be on hand, which its dresser checks first.
 * @param {import('./state.js').GameState} state
 * @param {import('./style.js').DuckStyle} style
 */
export function dressDuck(state, style) {
  const wears = duckNeeds(style).filter(need => 'item' in need);
  if (state.stockPlain < 1 || isPlain(style) || wears.some(need => needOnHand(state, need) < need.n)) {
    throw new Error('A duck was dressed without a plain duck, a style, or what it wears; its dresser must check first.');
  }
  for (const need of wears) if ('item' in need) state.storeroom[need.item.id] -= need.n;
  state.stockPlain -= 1;
  state.stockStyled.push({ style: { ...style } });
}
