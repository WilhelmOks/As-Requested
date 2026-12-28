// The land of its own the AI lives on: which fields it has, what others cost, and what stands and lies
// there. What all of it does is worked out in circuit.js, and what it could take over next in reach.js.

import { fieldById, fields, fieldsOf, HOME, lineEnds, lineId } from '../data/fields.js';
import { CONCRETE, STEEL } from '../data/materials.js';
import { LAND } from '../data/requisitions.js';
import { beyond, FIRST, landOf } from '../data/sectors.js';
import { townNeeds } from '../data/towns.js';
import { cable, crowdCosts, crowdDigs, storeyFrame, workById } from '../data/works.js';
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

/** The ids of the sectors beyond the first that the AI has land in, in the order it began with them. @param {GameState} state */
export const sectorsBegun = state => [...new Set(state.fieldsTaken.map(id => fieldById(id).sector))].filter(id => id !== FIRST);

/** How many steps each field is from the one its sector begins with. */
const steps = new Map([...fieldsOf.keys()].map(sector => [landOf(sector).home, 0]));
for (const [id, far] of steps) for (const next of fieldById(id).neighbours) if (!steps.has(next)) steps.set(next, far + 1);
if (steps.size !== fields.size) throw new Error('Some fields cannot be got to from the first of their sector.');

/** A price that is quick to read: its first two digits, the second of them in halves. @param {number} n */
function rounded(n) {
  const step = 10 ** (Math.floor(Math.log10(n)) - 1) / 2;
  return Math.round(n / step) * step;
}

/** What the way into a sector costs, materials by id: the next one, whichever that is, or one begun with already. @param {GameState} state @param {string} [sector] @returns {Record<string, number>} */
export function entryCost(state, sector) {
  const begun = sectorsBegun(state), at = sector === undefined ? -1 : begun.indexOf(sector);
  const times = beyond.growth ** (at < 0 ? begun.length : at);
  return Object.fromEntries(Object.entries(beyond.entry).map(([id, n]) => [id, n * times]));
}

/** What taking over a field costs, materials by id. @param {GameState} state @param {string} id @returns {Record<string, number>} */
export function fieldCost(state, id) {
  if (id === HOME) throw new Error(`Field "${id}" is not one to be taken over.`);
  const { people, sector } = fieldById(id), { home, price } = landOf(sector), far = /** @type {number} */ (steps.get(id));
  if (id === home) return entryCost(state, sector);
  const least = price ? price.first * price.farther ** far : entryCost(state, sector)[STEEL] * beyond.field * beyond.farther ** (far - 1);
  const each = rounded(least * (1 + crowdCosts * people));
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

/**
 * Works of one kind on a field, and how many of them stand there.
 * @typedef {{ work: import('../data/works.js').Work, n: number }} Standing
 */

/** The works on a field, each kind once, in the order the first of each was built. @param {GameState} state @param {string} id @returns {Standing[]} */
export function worksOn(state, id) {
  return Object.entries(state.works[id] ?? {}).map(([work, n]) => ({ work: workOn(id, work), n }));
}

/** How many works stand on a field, of all kinds together. @param {GameState} state @param {string} id */
export const builtOn = (state, id) => Object.values(state.works[id] ?? {}).reduce((sum, n) => sum + n, 0);

/** What a cable costs that is laid from a field. @param {string} id */
export const cableCost = id => timesOver(cable.cost, sizeOn(id));

/** What the frame takes of raw supplies that carries works on a field above others. @param {string} id */
export const frameCost = id => timesOver(storeyFrame.cost, sizeOn(id));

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
