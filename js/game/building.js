// What the AI pays in materials for whatever it builds itself, machines in the factory and works on its
// fields alike: slowly more, the more of the kind there is already. Taking one apart gives back what the last
// one took, so that building and taking apart come to nothing, in whatever order.

import { tuning } from '../data/tuning.js';
import { workById } from '../data/works.js';
import { level } from './derived.js';
import { sizeOn } from './land.js';

/** @typedef {import('./state.js').GameState} GameState */
/** @typedef {import('../data/machines.js').Machine} Machine */
/** @typedef {Record<string, number>} Amounts  of materials, by id */

/** How many times what the first one takes so many of a kind take together. @param {number} n */
function timesFirst(n) {
  const { every, by } = tuning.dearer, full = Math.floor(n / every), rest = n % every;
  return n + by * full * (every * (full - 1) / 2 + rest);
}

/**
 * What some more of a kind take where there are so many already.
 * @param {Amounts} first  what the first one takes @param {number} there @param {number} more
 * @returns {Amounts}
 */
function costOfMore(first, there, more) {
  // Rounded as a whole and not one by one, so that it makes no difference how many are built at once.
  const inAll = (/** @type {number} */ each, /** @type {number} */ n) => Math.round(each * timesFirst(n));
  return Object.fromEntries(Object.entries(first).map(([id, each]) => [id, inAll(each, there + more) - inAll(each, there)]));
}

/** What the first of a machine is made of. @param {Machine} machine */
function partsOf(machine) {
  if (!machine.madeOf) throw new Error(`Machine "${machine.id}" is made of nothing, so it can be neither built nor dismantled.`);
  return machine.madeOf;
}

/** What the next of a machine takes. @param {GameState} state @param {Machine} machine */
export const machineParts = (state, machine) => costOfMore(partsOf(machine), level(state, machine.id), 1);

/** What so many of a machine give when they are taken apart; of one there is none of, what the first would. @param {GameState} state @param {Machine} machine @param {number} n */
export const partsBack = (state, machine, n) => costOfMore(partsOf(machine), Math.max(0, level(state, machine.id) - n), n);

/**
 * How many works of each kind stand on all fields together, by id. One counts as so many as it is times as large as
 * one in the first sector, which is why it makes no difference where they are built first.
 * @param {GameState} state
 */
export function worksInAll(state) {
  /** @type {Record<string, number>} */
  const all = {};
  for (const [field, there] of Object.entries(state.works)) {
    for (const [id, n] of Object.entries(there)) all[id] = (all[id] ?? 0) + n * sizeOn(field);
  }
  return all;
}

/**
 * What some more works of a kind on a field take.
 * @param {string} field @param {string} id  of the works @param {Record<string, number>} there  how many there are of each kind (see `worksInAll`) @param {number} [n]
 */
export const workCost = (field, id, there, n = 1) => costOfMore(workById(id).cost, there[id] ?? 0, n * sizeOn(field));

/** What one of the works of a kind on a field gives when it is torn down. @param {string} field @param {string} id  of the works @param {Record<string, number>} there  as above */
export const workBack = (field, id, there) => costOfMore(workById(id).cost, there[id] - sizeOn(field), sizeOn(field));
