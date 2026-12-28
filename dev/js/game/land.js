// The land of its own the AI lives on: which fields it has, what it could take over next and what that
// costs, and what stands and lies there. What all of it does is worked out in circuit.js.

import { fieldById, fields, fieldsOf, HOME, lineEnds, lineId } from '../data/fields.js';
import { CONCRETE, STEEL } from '../data/materials.js';
import { LAND } from '../data/requisitions.js';
import { landOf, sectorById, sectors } from '../data/sectors.js';
import { townNeeds } from '../data/towns.js';
import { cable, crowdCosts, crowdDigs, workById } from '../data/works.js';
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

/** The ids of the AI's fields in a sector. @param {GameState} state @param {string} sector */
export const ownIn = (state, sector) => ownFields(state).filter(id => fieldById(id).sector === sector);

/** Whether every field of a sector is the AI's; never of one without any land yet. @param {GameState} state @param {string} sector */
export const isWhole = (state, sector) => ownIn(state, sector).length === fieldsOf.get(sector)?.length;

/** Whether the AI could take land in a sector: it has some there, or all of one that borders on it. @param {GameState} state @param {string} sector */
export const isInReach = (state, sector) => ownIn(state, sector).length > 0 || sectorById(sector).borders.some(other => isWhole(state, other));

/** The ids of the fields it can take over next: those that touch one of its own, and the first of every sector within reach. @param {GameState} state */
export function fieldsInReach(state) {
  const own = ownFields(state);
  const begins = sectors.filter(({ id, land }) => land && isInReach(state, id)).map(({ id }) => landOf(id).home);
  return [...new Set([...own.flatMap(id => fieldById(id).neighbours), ...begins])].filter(id => !own.includes(id));
}

/** How many steps each field is from the one its sector begins with. */
const steps = new Map([...fieldsOf.keys()].map(sector => [landOf(sector).home, 0]));
for (const [id, far] of steps) for (const next of fieldById(id).neighbours) if (!steps.has(next)) steps.set(next, far + 1);
if (steps.size !== fields.size) throw new Error('Some fields cannot be got to from the first of their sector.');

/** A price that is quick to read: its first two digits, the second of them in halves. @param {number} n */
function rounded(n) {
  const step = 10 ** (Math.floor(Math.log10(n)) - 1) / 2;
  return Math.round(n / step) * step;
}

/** What taking over a field costs, materials by id. @param {string} id @returns {Record<string, number>} */
export function fieldCost(id) {
  if (id === HOME) throw new Error(`Field "${id}" is not one to be taken over.`);
  const { people, sector } = fieldById(id), { first, farther } = landOf(sector).price;
  const each = rounded(first * farther ** /** @type {number} */ (steps.get(id)) * (1 + crowdCosts * people));
  return { [STEEL]: each, [CONCRETE]: each };
}

/** How much more mines and pumps bring up on a field than where hardly anybody lives, as a share of that. @param {string} id */
export function richness(id) {
  return crowdDigs * fieldById(id).people;
}

/** How many times as large as in the first sector everything is that is built or lives on a field. @param {string} id */
export const sizeOn = id => landOf(fieldById(id).sector).size;

/** Amounts of materials, so many times over. @param {Record<string, number>} cost @param {number} times */
const timesOver = (cost, times) => Object.fromEntries(Object.entries(cost).map(([id, n]) => [id, n * times]));

/** The works of every size asked for so far, so that the same ones are always the same object. @type {Map<string, import('../data/works.js').Work>} */
const sized = new Map();

/** Works as they are on a field, with all of their numbers as large as its sector has them. @param {string} field @param {string} id  of the works */
export function workOn(field, id) {
  const plain = workById(id), size = sizeOn(field);
  if (size === 1) return plain;
  const name = `${id}×${size}`, known = sized.get(name);
  if (known) return known;
  const { cost, stirs, rate, computes, takes, gives } = plain;
  const work = {
    ...plain, cost: timesOver(cost, size), stirs: stirs * size,
    ...(rate !== undefined && { rate: rate * size }), ...(computes !== undefined && { computes: computes * size }), ...(takes !== undefined && { takes: takes * size }), ...(gives !== undefined && { gives: gives * size }),
  };
  sized.set(name, work);
  return work;
}

/** The works on a field, in the order they were built. @param {GameState} state @param {string} id */
export function worksOn(state, id) {
  return (state.works[id] ?? []).map(work => workOn(id, work));
}

/** What a cable costs that is laid from a field. @param {string} id */
export const cableCost = id => timesOver(cable.cost, sizeOn(id));

/** The power the town on a field would take on the AI's net; none where there is none to put on it, as on the land it bought. @param {string} id */
export function townPower(id) {
  return id === HOME ? 0 : townNeeds[fieldById(id).people] * sizeOn(id);
}

/** The ids of the AI's fields with a town that is not on its net yet. @param {GameState} state */
export function townsToJoin(state) {
  return state.fieldsTaken.filter(id => townPower(id) > 0 && !state.townsOnNet.includes(id));
}

/** The fields with works on them, or a town on the AI's net, that no line joins to the field their sector begins with. @param {GameState} state */
export function fieldsApart(state) {
  const lines = Object.keys(state.cables).map(line => {
    const [a, b] = lineEnds(line);
    return { a, b };
  });
  const joined = [...fieldsOf.keys()].flatMap(sector => connected(lines, landOf(sector).home));
  return ownFields(state).filter(id => (worksOn(state, id).length > 0 || state.townsOnNet.includes(id)) && !joined.includes(id));
}

/** How many cables lie between two fields. @param {GameState} state @param {string} a @param {string} b */
export function cablesBetween(state, a, b) {
  return state.cables[lineId(a, b)] ?? 0;
}
