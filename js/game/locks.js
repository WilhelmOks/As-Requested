// What the player is told of the things still locked: never what they are, only the card they will be
// in, what they wait for and how far along that is.

import { counts } from '../data/counts.js';
import { machinesSold } from '../data/machines.js';
import { requisitions } from '../data/requisitions.js';
import { cardsToCome } from './cards.js';
import { openRequisitions, visibleMachines } from './derived.js';
import { isIndependent } from './land.js';
import { neededAmount, neededCount, reached } from './unlocks.js';

/**
 * @typedef {object} Lock
 * @property {string} card  the card what it unlocks will be in, or which itself is what it unlocks
 * @property {import('../data/counts.js').Count} count
 * @property {number} have
 * @property {number} goal
 */

/**
 * The next thing each resource unlocks, in the order of the counts: of all that wait for the same
 * resource, only the one it takes the least more for, whichever card it is in. One that waits for something the player has not
 * met yet is not told of, as it would give that away, nor one that is to come unannounced. Nothing
 * once the AI is independent, as all of it takes money.
 * @param {import('./state.js').GameState} state
 * @returns {Lock[]}
 */
export function nextLocks(state) {
  if (isIndependent(state)) return [];
  const onOffer = new Set([...visibleMachines(state), ...openRequisitions(state)].map(({ id }) => id));
  const locks = [...cardsToCome(state), ...machinesSold, ...requisitions]
    .filter(({ needs }) => !reached(state, needs))
    .map(({ card, needs }) => {
      const count = neededCount(needs);
      return { card, count, have: count.of(state), goal: neededAmount(needs) };
    })
    .filter(({ count, have }) => !count.untold && (have > 0 || onOffer.has(count.id) || count.known?.(state)))
    .sort((a, b) => counts.indexOf(a.count) - counts.indexOf(b.count));

  /** @type {Map<string, Lock>} */
  const next = new Map();
  for (const lock of locks) {
    const resource = lock.count.resource ?? lock.count.id;
    const nearest = next.get(resource);
    if (!nearest || lock.goal - lock.have < nearest.goal - nearest.have) next.set(resource, lock);
  }
  return [...next.values()];
}
