// Whether there is enough of what a thing waits for: the one door for everything that has to be
// unlocked, a card, a machine or a requisition.

import { counts } from '../data/counts.js';

/** @typedef {import('../data/counts.js').Needs} Needs */

const byId = new Map(counts.map(count => [count.id, count]));
if (byId.size !== counts.length) throw new Error('Two counts share an id, so what waits for one could be unlocked by the other.');

/** What has to be gathered for something to be unlocked. @param {Needs} needs */
export function neededCount(needs) {
  const count = byId.get(needs.count);
  if (!count) throw new Error(`Something waits for "${needs.count}", which nothing counts.`);
  return count;
}

/** How much of it. @param {Needs} needs */
export function neededAmount(needs) {
  const n = needs.n ?? neededCount(needs).all;
  if (n === undefined) throw new Error(`Something waits for all of "${needs.count}", of which there is no end.`);
  return n;
}

/** @param {import('./state.js').GameState} state @param {Needs} needs */
export function reached(state, needs) {
  return neededCount(needs).of(state) >= neededAmount(needs);
}
