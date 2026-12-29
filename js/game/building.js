// What the AI pays in materials for whatever it builds itself, machines in the factory and works on its
// fields alike: every one there is of a kind makes the next one dearer, wherever that stands and whoever paid
// for it. Taking one apart gives back just what building it again takes, so that the one after the other comes to
// nothing.

import { tuning } from '../data/tuning.js';
import { workById } from '../data/works.js';
import { level } from './derived.js';

/** @typedef {import('./state.js').GameState} GameState */
/** @typedef {import('../data/machines.js').Machine} Machine */
/** @typedef {Record<string, number>} Amounts  of materials, by id */

/**
 * What some of a kind take when there are so many of it before them, and what they give back.
 * @param {GameState} state @param {string} id  of the machine or the works @param {Amounts | undefined} first  what the first one takes
 * @param {number} from @param {number} some
 * @returns {Amounts}
 */
function costOf(state, id, first, from, some) {
  if (!first) throw new Error(`"${id}" is made of nothing, so it can be neither built nor taken apart.`);
  const atFirstPrice = state.atFirstPrice[id] ?? 0;
  return Object.fromEntries(Object.entries(first).map(([material, each]) => {
    let sum = 0;
    // Every one is rounded by itself, so that it makes no difference how many are built at once.
    for (let n = from; n < from + some; n++) sum += n < atFirstPrice ? each : Math.round(each * tuning.dearer ** n);
    return [material, sum];
  }));
}

/** What the next of a machine takes. @param {GameState} state @param {Machine} machine */
export const machineParts = (state, machine) => costOf(state, machine.id, machine.madeOf, level(state, machine.id), 1);

/** What so many of a machine give when they are taken apart; of one there is none of, what the first would. @param {GameState} state @param {Machine} machine @param {number} n */
export const partsBack = (state, machine, n) => costOf(state, machine.id, machine.madeOf, Math.max(0, level(state, machine.id) - n), n);

/** How many works of each kind stand on all fields together, by id. @param {GameState} state */
export function worksInAll(state) {
  /** @type {Record<string, number>} */
  const all = {};
  for (const there of Object.values(state.works)) {
    for (const [id, n] of Object.entries(there)) all[id] = (all[id] ?? 0) + n;
  }
  return all;
}

/**
 * What some more works of a kind take, on whichever field.
 * @param {GameState} state @param {string} id  of the works @param {number} [n] @param {Record<string, number>} [there]  how many there are of each kind, where that is not what stands now
 */
export const workCost = (state, id, n = 1, there = worksInAll(state)) => costOf(state, id, workById(id).cost, there[id] ?? 0, n);

/** What one of the works of a kind gives when it is torn down. @param {GameState} state @param {string} id  of the works */
export const workBack = (state, id) => costOf(state, id, workById(id).cost, worksInAll(state)[id] - 1, 1);
