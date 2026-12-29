// How construction machines fill the free places on the AI's fields: with more of what stands there, each
// kind keeping its share. They build whole storeys only, or finish one, so that the shares stay as the
// player made them however often there is only enough for a part of it. What it takes is paid in actions.js.

import { addedByBuilding } from './resistance.js';
import { frameUnder, hasFor, stat } from './derived.js';
import { isFoundOut } from './improvements.js';
import { workCost, worksInAll } from './building.js';
import { builtOn, sizeOn } from './land.js';
import { materials } from '../data/materials.js';
import { supplies } from '../data/supplies.js';

/** @typedef {import('./state.js').GameState} GameState */

/**
 * Works built at once: how many of each kind, by id, and what all of them take together.
 * @typedef {object} Load
 * @property {Record<string, number>} works
 * @property {Record<string, number>} materials
 * @property {Record<string, number>} supplies
 */

/** The improvement that gets the AI the machines for it. */
export const MACHINES = 'construction-machines';

/** Whether there are machines to fill fields with. @param {GameState} state */
export const canFill = state => isFoundOut(state, MACHINES);

/** Adds amounts by id to others. @param {Record<string, number>} sums @param {Record<string, number>} more @param {number} [times] */
function add(sums, more, times = 1) {
  for (const [id, n] of Object.entries(more)) sums[id] = (sums[id] ?? 0) + n * times;
}

/** Amounts by id in the order the game lists what they are of, whichever works or field came first. @param {Record<string, number>} sums */
const listed = sums => Object.fromEntries([...materials, ...supplies].flatMap(({ id }) => (sums[id] ? [[id, sums[id]]] : [])));

/**
 * So many places shared out among the kinds that stand on a field as those are, by id. What does not come out
 * even goes to whichever is the most short of its share, and of those to the one that was there first.
 * @param {Record<string, number>} there @param {number} places
 */
function sharedOut(there, places) {
  const all = Object.values(there).reduce((sum, n) => sum + n, 0);
  const dues = Object.entries(there).map(([id, n]) => ({ id, n: Math.floor(places * n / all), short: places * n % all }));
  const left = places - dues.reduce((sum, { n }) => sum + n, 0);
  for (const due of [...dues].sort((a, b) => b.short - a.short).slice(0, left)) due.n += 1;
  return Object.fromEntries(dues.flatMap(({ id, n }) => (n > 0 ? [[id, n]] : [])));
}

/**
 * All that is still to be built on a field, storey by storey: first the rest of the one begun, then the next
 * ones. Nothing where nothing stands, as the machines would not know what of.
 * @param {GameState} state @param {string} field
 * @param {Record<string, number>} [inAll]  how many works there are of each kind, which decides what more of them take; every load that is gone on from is added to it
 * @returns {Generator<Load>}
 */
export function* loadsFor(state, field, inAll = worksInAll(state)) {
  const each = stat(state, 'worksPerField'), most = each * stat(state, 'storeys'), there = { ...state.works[field] };
  if (!canFill(state)) return;
  for (let n = builtOn(state, field); n > 0 && n < most;) {
    const places = each - n % each, works = sharedOut(there, places);
    /** @type {Load} */
    const load = { works, materials: {}, supplies: {} };
    for (const [id, some] of Object.entries(works)) add(load.materials, workCost(field, id, inAll, some));
    add(load.supplies, frameUnder(state, field, n + 1), places);
    yield load;
    add(there, works);
    add(inAll, works, sizeOn(field));
    n += places;
  }
}

/** Whether there is enough for a load. @param {GameState} state @param {Load} load */
export const hasForLoad = (state, { materials, supplies }) => hasFor(state.materials, materials) && hasFor(state.supplies, supplies);

/** Whether there is enough to build at least one storey, or the rest of one, on any of some fields. @param {GameState} state @param {string[]} ids */
export function canBegin(state, ids) {
  const inAll = worksInAll(state);
  return ids.some(id => {
    const { value } = loadsFor(state, id, inAll).next();
    return value && hasForLoad(state, value);
  });
}

/**
 * All it takes to fill a field: the works, what they take of materials and raw supplies, and the resistance they
 * add as long as its town gets no power; null where there is nothing to fill.
 * @param {GameState} state @param {string} field @param {Record<string, number>} [inAll]  as `loadsFor` has it
 */
export function fillingOf(state, field, inAll) {
  const loads = [...loadsFor(state, field, inAll)];
  if (loads.length === 0) return null;
  /** @type {Record<string, number>} */
  const works = {}, cost = {};
  for (const load of loads) {
    add(works, load.works);
    add(cost, load.materials);
    add(cost, load.supplies);
  }
  return { field, works, cost: listed(cost), adds: addedByBuilding(state, field, works) };
}

/** The same for all of some fields together, with how much each adds to the resistance; null where there is nothing to fill on any. @param {GameState} state @param {string[]} ids */
export function fillingsOf(state, ids) {
  const inAll = worksInAll(state), all = ids.flatMap(id => fillingOf(state, id, inAll) ?? []);
  if (all.length === 0) return null;
  /** @type {Record<string, number>} */
  const cost = {};
  for (const filling of all) add(cost, filling.cost);
  return {
    cost: listed(cost), adds: all.map(({ field, adds }) => ({ field, adds })),
    places: all.reduce((sum, { works }) => sum + Object.values(works).reduce((n, some) => n + some, 0), 0),
  };
}
