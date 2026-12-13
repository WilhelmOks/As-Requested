// Making a duck, by hand or by machine: what it is made of comes out of the stock, and it goes
// up for sale.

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
  else state.stockStyled.push({ number: state.ducksMade, style: { ...style } });
}
