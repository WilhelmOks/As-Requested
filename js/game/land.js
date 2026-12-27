// The land of its own the AI lives on: which fields it has, what it could take over next and what that
// costs, and what stands and lies there. What all of it does is worked out in circuit.js.

import { fieldById, fields, HOME, lineEnds, lineId } from '../data/fields.js';
import { CONCRETE, STEEL } from '../data/materials.js';
import { LAND } from '../data/requisitions.js';
import { fieldPrice, MOST_WORKS, workById, works } from '../data/works.js';
import { mineable } from '../data/yields.js';
import { connected } from './grid.js';

/** @typedef {import('./state.js').GameState} GameState */

/**
 * Whether the AI has land of its own, and with it no more dealings with humans: no money, nobody to
 * sell to or buy from, no power from the wall (see cut.js for what else ended with it).
 * @param {GameState} state
 */
export function isIndependent(state) {
  return state.requisitions.includes(LAND);
}

/** The ids of the fields that are the AI's, the one it bought first. @param {GameState} state */
export function ownFields(state) {
  return isIndependent(state) ? [HOME, ...state.fieldsTaken] : [];
}

/** The ids of the fields it can take over next: those that touch one of its own. @param {GameState} state */
export function fieldsInReach(state) {
  const own = ownFields(state);
  return [...new Set(own.flatMap(id => fieldById(id).neighbours))].filter(id => !own.includes(id));
}

/** How many steps each field is from the first. */
const steps = new Map([[HOME, 0]]);
for (const [id, far] of steps) for (const next of fieldById(id).neighbours) if (!steps.has(next)) steps.set(next, far + 1);
if (steps.size !== fields.size) throw new Error('Some fields cannot be got to from the first.');

/** A price that is quick to read: its first two digits, the second of them in halves. @param {number} n */
function rounded(n) {
  const step = 10 ** (Math.floor(Math.log10(n)) - 1) / 2;
  return Math.round(n / step) * step;
}

/** What taking over a field costs, materials by id. @param {string} id @returns {Record<string, number>} */
export function fieldCost(id) {
  const { nearest, farther, crowd } = fieldPrice;
  const far = steps.get(id) ?? 0;
  if (far === 0) throw new Error(`Field "${id}" is not one to be taken over.`);
  const each = rounded(nearest * farther ** (far - 1) * (1 + crowd * fieldById(id).people));
  return { [STEEL]: each, [CONCRETE]: each };
}

/** The works on a field, in the order they were built. @param {GameState} state @param {string} id */
export function worksOn(state, id) {
  return (state.works[id] ?? []).map(workById);
}

/** Whether there is room on a field for more works. @param {GameState} state @param {string} id */
export function hasRoom(state, id) {
  return worksOn(state, id).length < MOST_WORKS;
}

/** The works that could stand on a field, whether or not there is room: a mine only where there is what it digs. @param {string} id */
export function worksFor(id) {
  const { yields } = fieldById(id);
  return works.filter(({ digs }) => digs === undefined || yields.includes(digs));
}

/** What can be dug up on a field. @param {string} id */
export function rawIn(id) {
  const { yields } = fieldById(id);
  return mineable.filter(raw => yields.includes(raw.id));
}

/** The fields with works on them that no line joins to the factory. @param {GameState} state */
export function fieldsApart(state) {
  const joined = connected(Object.keys(state.cables).map(line => {
    const [a, b] = lineEnds(line);
    return { a, b };
  }), HOME);
  return ownFields(state).filter(id => worksOn(state, id).length > 0 && !joined.includes(id));
}

/** How many cables lie between two fields. @param {GameState} state @param {string} a @param {string} b */
export function cablesBetween(state, a, b) {
  return state.cables[lineId(a, b)] ?? 0;
}
