// What the AI pays in materials for whatever it builds itself, machines in the factory and works on its
// fields alike: every one there is of a kind makes the next one dearer, wherever that stands and whoever paid
// for it. Taking one apart gives back just what building it again takes, so that the one after the other comes to
// nothing. How many there are is all that counts, never how the AI came by them.

import { CONCRETE, materials, STEEL } from '../data/materials.js';
import { supplies, VINYL } from '../data/supplies.js';
import { tuning } from '../data/tuning.js';
import { workById } from '../data/works.js';
import { timesDearer } from './dearer.js';
import { hasWork, level, worksFor } from './derived.js';
import { entryCost, ownFields } from './land.js';
import { sectorsInReach } from './reach.js';

/** @typedef {import('./state.js').GameState} GameState */
/** @typedef {import('../data/machines.js').Machine} Machine */
/** @typedef {Record<string, number>} Amounts  of materials, by id */

/**
 * What some of a kind take when there are so many of it before them, and what they give back.
 * @param {string} id  of the machine or the works @param {Amounts | undefined} first  what the first one takes
 * @param {number} from @param {number} some @param {import('./dearer.js').Dearer} [dearer]
 * @returns {Amounts}
 */
function costOf(id, first, from, some, dearer = tuning.dearer) {
  if (!first) throw new Error(`"${id}" is made of nothing, so it can be neither built nor taken apart.`);
  return Object.fromEntries(Object.entries(first).map(([material, each]) => {
    let sum = 0;
    // Every one is rounded by itself, so that it makes no difference how many are built at once.
    for (let n = from; n < from + some; n++) sum += Math.round(each * timesDearer(dearer, n));
    return [material, sum];
  }));
}

/** What the next of a machine takes. @param {GameState} state @param {Machine} machine */
export const machineParts = (state, machine) => costOf(machine.id, machine.madeOf, level(state, machine.id), 1);

/**
 * What so many of a machine give when they are taken apart; of one there is none of, what the first would. Those there is
 * no work for any more are never built again, so each of them only gives what it is made of.
 * @param {GameState} state @param {Machine} machine @param {number} n
 */
export const partsBack = (state, machine, n) => costOf(machine.id, machine.madeOf, Math.max(0, level(state, machine.id) - n), n, hasWork(state, machine) ? undefined : { growth: 1 });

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
export const workCost = (state, id, n = 1, there = worksInAll(state)) => costOf(id, workById(id).cost, there[id] ?? 0, n, workById(id).dearer);

/** What one of the works of a kind gives when it is torn down. @param {GameState} state @param {string} id  of the works */
export const workBack = (state, id) => costOf(id, workById(id).cost, worksInAll(state)[id] - 1, 1, workById(id).dearer);

/** Raw supplies and materials, by id, in the order they are listed in everywhere on the AI's own land, each of them once. @param {Iterable<string>} ids */
export function asListed(ids) {
  const these = new Set(ids);
  return [...new Set([VINYL, ...materials.map(({ id }) => id), ...supplies.map(({ id }) => id)])].filter(id => these.has(id));
}

/**
 * All that anything on the map takes that the AI could build or take over there next, by id: on its own fields as far as it knows how, and the way into another sector once there is one.
 * @param {GameState} state
 */
export function takenOnLand(state) {
  return asListed([STEEL, CONCRETE, ...ownFields(state).flatMap(id => worksFor(state, id)).flatMap(work => Object.keys(work.cost)),
    ...(sectorsInReach(state).length > 0 ? Object.keys(entryCost(state)) : [])]);
}
