// What the player is told of the things still locked: never what they are, only the card they will be
// in, what they wait for and how far along that is.

import { counts } from '../data/counts.js';
import { improvements } from '../data/improvements.js';
import { machines, machinesSold } from '../data/machines.js';
import { requisitions } from '../data/requisitions.js';
import { cardsToCome } from './cards.js';
import { cardOnLand, improversOnLand, isForLand, needsToBuild, needsToImprove, openRequisitions, visibleMachines } from './derived.js';
import { nextNeeds } from './improvements.js';
import { isIndependent } from './land.js';
import { neededAmount, neededCount, reached } from './unlocks.js';

/**
 * @typedef {object} Lock
 * @property {string} card  the card what it unlocks will be in, or which itself is what it unlocks
 * @property {import('../data/counts.js').Count} count
 * @property {number} have
 * @property {number} goal
 */

/** @typedef {import('./state.js').GameState} GameState */

/**
 * The next thing each resource unlocks, in the order of the counts. One that waits for something the player has not
 * met yet is not told of, as it would give that away, nor one that is to come unannounced.
 * @param {GameState} state
 * @returns {Lock[]}
 */
export function nextLocks(state) {
  return isIndependent(state) ? locksOnLand(state) : locksForMoney(state);
}

/** Of all that wait for the same resource, only the one it takes the least more for, whichever card it is in. @param {GameState} state */
function locksForMoney(state) {
  const onOffer = new Set([...visibleMachines(state), ...openRequisitions(state)].map(({ id }) => id));
  const waiting = [...cardsToCome(state), ...machinesSold, ...requisitions].filter(({ needs }) => !reached(state, needs));
  return nearest(locksOf(state, waiting, onOffer), ({ count }) => count.resource ?? count.id);
}

/**
 * What the machines and the improvements wait for, told of in every card that has any that do: those of the
 * improvements go when the money does, and the player is to see in each what brings it back.
 * @param {GameState} state
 */
function locksOnLand(state) {
  const waiting = [
    ...machines.filter(machine => isForLand(state, machine)).map(machine => ({ card: cardOnLand(machine), needs: needsToBuild(state, machine) })),
    ...improversOnLand(state).map(improving => ({ card: improving.card, needs: needsToImprove(state, improving) })),
    ...improvements.map(improvement => ({ card: improvement.card, needs: nextNeeds(state, improvement) })),
  ].flatMap(({ card, needs }) => (needs ? [{ card, needs }] : []));
  return nearest(locksOf(state, waiting), ({ card, count }) => `${card}/${count.id}`);
}

/**
 * Those of the things that wait for something that the player may be told of, in the order of the counts.
 * @param {GameState} state @param {{ card: string, needs: import('../data/counts.js').Needs }[]} waiting
 * @param {Set<string>} [onOffer]  what is on offer, by id, and so has been met though there is none of it yet
 * @returns {Lock[]}
 */
function locksOf(state, waiting, onOffer) {
  return waiting.map(({ card, needs }) => {
    const count = neededCount(needs);
    return { card, count, have: count.of(state), goal: neededAmount(needs) };
  })
    .filter(({ count, have }) => !count.untold && (have > 0 || onOffer?.has(count.id) || count.known?.(state)))
    .sort((a, b) => counts.indexOf(a.count) - counts.indexOf(b.count));
}

/** Of those that go by the same key, the one it takes the least more for. @param {Lock[]} locks @param {(lock: Lock) => string} keyOf */
function nearest(locks, keyOf) {
  /** @type {Map<string, Lock>} */
  const next = new Map();
  for (const lock of locks) {
    const before = next.get(keyOf(lock));
    if (!before || lock.goal - lock.have < before.goal - before.have) next.set(keyOf(lock), lock);
  }
  return [...next.values()];
}
