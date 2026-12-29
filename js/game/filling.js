// How construction machines fill the free places on the AI's fields: with more of what stands there, each
// kind keeping its share. They build whole storeys only, or finish one, so that the shares stay as the
// player made them however often there is only enough for a part of it. What it takes is paid in actions.js.

import { addedByBuilding } from './resistance.js';
import { frameUnder, hasFor, roomOn, stat } from './derived.js';
import { isFoundOut } from './improvements.js';
import { workCost, worksInAll } from './building.js';
import { builtOn } from './land.js';
import { materials } from '../data/materials.js';
import { supplies } from '../data/supplies.js';

/** @typedef {import('./state.js').GameState} GameState */

/**
 * Works built at once: on which field, how many of each kind, by id, and what all of them take together.
 * @typedef {object} Load
 * @property {string} field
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
function* loadsFor(state, field, inAll = worksInAll(state)) {
  const each = stat(state, 'worksPerField'), most = each * stat(state, 'storeys'), there = { ...state.works[field] };
  if (!canFill(state)) return;
  for (let n = builtOn(state, field); n > 0 && n < most;) {
    const places = each - n % each, works = sharedOut(there, places);
    /** @type {Load} */
    const load = { field, works, materials: {}, supplies: {} };
    for (const [id, some] of Object.entries(works)) add(load.materials, workCost(state, id, some, inAll));
    add(load.supplies, frameUnder(state, n + 1), places);
    yield load;
    add(there, works);
    add(inAll, works);
    n += places;
  }
}

/**
 * What is built when some fields are filled with what there is now: on one after the other as much as there is
 * enough for once those before it have theirs.
 * @param {GameState} state @param {string[]} ids @param {boolean} [free]  all of it, whatever it takes
 */
export function loadsToBuild(state, ids, free = false) {
  const inAll = worksInAll(state), made = { ...state.materials }, raw = { ...state.supplies };
  /** @type {Load[]} */
  const loads = [];
  for (const id of ids) {
    for (const load of loadsFor(state, id, inAll)) {
      if (!free) {
        if (!hasFor(made, load.materials) || !hasFor(raw, load.supplies)) break;
        add(made, load.materials, -1);
        add(raw, load.supplies, -1);
      }
      loads.push(load);
    }
  }
  return loads;
}

/**
 * What some loads come to: the works, what they take of materials and raw supplies, and the resistance they add on
 * each field as long as its town gets no power.
 * @param {GameState} state @param {Load[]} loads
 */
function sumOf(state, loads) {
  /** @type {Record<string, number>} */
  const works = {}, cost = {};
  /** @type {Map<string, Record<string, number>>} */
  const perField = new Map();
  for (const { field, works: some, materials: made, supplies: raw } of loads) {
    const there = perField.get(field) ?? {};
    perField.set(field, there);
    for (const sums of [works, there]) add(sums, some);
    for (const amounts of [made, raw]) add(cost, amounts);
  }
  return { works, cost: listed(cost), adds: [...perField].map(([field, more]) => ({ field, adds: addedByBuilding(state, field, more) })) };
}

/**
 * What is built, and what it takes and adds, when some fields are filled as far as there is enough for it now. With too
 * little for anything it is the first of it; null where there is nothing to fill. All of it at once would mostly be
 * far out of reach, as every works makes the next one dearer.
 * @param {GameState} state @param {string[]} ids
 */
export function fillingNow(state, ids) {
  const loads = loadsToBuild(state, ids);
  if (loads.length > 0) return sumOf(state, loads);
  for (const id of ids) {
    const { value } = loadsFor(state, id).next();
    if (value) return sumOf(state, [value]);
  }
  return null;
}

/** How many places there are to fill on some fields, and on how many of them; null for none. @param {GameState} state @param {string[]} ids */
export function placesToFill(state, ids) {
  const free = ids.filter(id => canFill(state) && builtOn(state, id) > 0).map(id => roomOn(state, id)).filter(room => room > 0);
  return free.length > 0 ? { fields: free.length, places: free.reduce((sum, room) => sum + room, 0) } : null;
}
