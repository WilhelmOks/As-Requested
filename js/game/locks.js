// What the player is told of the things still locked: never what they are, only what they wait for
// and how far along that is.

import { counts } from '../data/counts.js';
import { machines } from '../data/machines.js';
import { requisitions } from '../data/requisitions.js';
import { needsOfCardsToCome } from './cards.js';
import { openRequisitions, visibleMachines } from './derived.js';
import { neededAmount, neededCount, reached } from './unlocks.js';

/** @typedef {{ count: import('../data/counts.js').Count, have: number, goal: number }} Lock */

/**
 * The next thing each resource unlocks, in the order of the counts: of all that wait for the same
 * resource, only the one it takes the least more for. One that waits for something the player has not
 * met yet is not told of, as it would give that away.
 * @param {import('./state.js').GameState} state
 * @returns {Lock[]}
 */
export function nextLocks(state) {
  const onOffer = new Set([...visibleMachines(state), ...openRequisitions(state)].map(({ id }) => id));
  const locks = [...needsOfCardsToCome(state), ...machines.map(m => m.needs), ...requisitions.map(r => r.needs)]
    .filter(needs => !reached(state, needs))
    .map(needs => {
      const count = neededCount(needs);
      return { count, have: count.of(state), goal: neededAmount(needs) };
    })
    .filter(({ count, have }) => have > 0 || onOffer.has(count.id) || count.known?.(state))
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
