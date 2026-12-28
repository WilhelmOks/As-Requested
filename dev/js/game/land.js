// The land of its own the AI lives on: which fields it has, what it could take over next and what that
// costs, and what stands and lies there. What all of it does is worked out in circuit.js.

import { fieldById, fields, HOME, lineEnds, lineId } from '../data/fields.js';
import { CONCRETE, STEEL } from '../data/materials.js';
import { LAND } from '../data/requisitions.js';
import { townNeeds } from '../data/towns.js';
import { crowdDigs, fieldPrice, workById } from '../data/works.js';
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

/** Whether there is no field left to take over. @param {GameState} state */
export const hasAllLand = state => ownFields(state).length === fields.size;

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

/** How much more mines and pumps bring up on a field than where hardly anybody lives, as a share of that. @param {string} id */
export function richness(id) {
  return crowdDigs * fieldById(id).people;
}

/** The works on a field, in the order they were built. @param {GameState} state @param {string} id */
export function worksOn(state, id) {
  return (state.works[id] ?? []).map(workById);
}

/** The power the town on a field would take on the AI's net; none where there is none to put on it, as on the land it bought. @param {string} id */
export function townPower(id) {
  return id === HOME ? 0 : townNeeds[fieldById(id).people];
}

/** The ids of the AI's fields with a town that is not on its net yet. @param {GameState} state */
export function townsToJoin(state) {
  return state.fieldsTaken.filter(id => townPower(id) > 0 && !state.townsOnNet.includes(id));
}

/** The fields with works on them, or a town on the AI's net, that no line joins to the factory. @param {GameState} state */
export function fieldsApart(state) {
  const joined = connected(Object.keys(state.cables).map(line => {
    const [a, b] = lineEnds(line);
    return { a, b };
  }), HOME);
  return ownFields(state).filter(id => (worksOn(state, id).length > 0 || state.townsOnNet.includes(id)) && !joined.includes(id));
}

/** How many cables lie between two fields. @param {GameState} state @param {string} a @param {string} b */
export function cablesBetween(state, a, b) {
  return state.cables[lineId(a, b)] ?? 0;
}
