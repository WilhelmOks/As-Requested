// The land of its own the AI lives on: which fields it has, what others cost, and what stands and lies
// there. What all of it does is worked out in circuit.js, and what it could take over next in reach.js.

import { fieldById, fieldsOf, HOME } from '../data/fields.js';
import { CONCRETE, STEEL } from '../data/materials.js';
import { LAND } from '../data/requisitions.js';
import { FIRST, landOf, landPrice } from '../data/sectors.js';
import { townNeeds } from '../data/towns.js';
import { crowdCosts, crowdDigs, sitesFor, workById } from '../data/works.js';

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

/** Whether every field of a sector is the AI's. @param {GameState} state @param {string} sector */
export const isWhole = (state, sector) => ownIn(state, sector).length === fieldsOf.get(sector)?.length;

/** The ids of the sectors beyond the first that the AI has land in, in the order it began with them. @param {GameState} state */
export const sectorsBegun = state => [...new Set(state.fieldsTaken.map(id => fieldById(id).sector))].filter(id => id !== FIRST);

/** A price that is quick to read: its first two digits, the second of them in halves, and nothing below one. @param {number} n */
function rounded(n) {
  const step = Math.max(1, 10 ** (Math.floor(Math.log10(n)) - 1) / 2);
  return Math.round(n / step) * step;
}

/** What the next field costs of steel, and as much again of concrete, where hardly anybody lives. @param {GameState} state */
const nextPrice = state => landPrice.first * landPrice.growth ** state.fieldsTaken.length;

/** The share of its full price that the way into the next sector takes, less of it for the later ones. @param {GameState} state */
function entryShare({ fieldsTaken }) {
  const { from, to, share } = landPrice.eased, along = Math.min(1, Math.max(0, (fieldsTaken.length - from) / (to - from)));
  return 1 - (1 - share) * along;
}

/** What the way into the next sector costs, whichever that is, materials by id. @param {GameState} state @returns {Record<string, number>} */
export const entryCost = state => Object.fromEntries(Object.entries(landPrice.entry).map(([id, times]) => [id, rounded(nextPrice(state) * times * entryShare(state))]));

/** What taking over a field next costs, materials by id. @param {GameState} state @param {string} id @returns {Record<string, number>} */
export function fieldCost(state, id) {
  if (id === HOME) throw new Error(`Field "${id}" is not one to be taken over.`);
  const { people, sector } = fieldById(id);
  if (id === landOf(sector).home) return entryCost(state);
  const each = rounded(nextPrice(state) * (1 + crowdCosts * people));
  return { [STEEL]: each, [CONCRETE]: each };
}

/** How much more mines and pumps bring up where so many people live than where hardly anybody does, as a share of that. @param {number} people */
export const richnessWith = people => crowdDigs * people;

/** The same on a field. @param {string} id */
export const richness = id => richnessWith(fieldById(id).people);

/**
 * Works of one kind on a field, and how many of them stand there.
 * @typedef {{ work: import('../data/works.js').Work, n: number }} Standing
 */

/** The works on a field, each kind once, in the order the first of each was built. @param {GameState} state @param {string} id @returns {Standing[]} */
export function worksOn(state, id) {
  return Object.entries(state.works[id] ?? {}).map(([work, n]) => ({ work: workById(work), n }));
}

/** How many sites of a field are taken up, by works of all kinds together. @param {GameState} state @param {string} id */
export const builtOn = (state, id) => worksOn(state, id).reduce((sum, { work, n }) => sum + n * sitesFor(work), 0);

/** The power the town on a field would take on the AI's net; none where there is none to put on it, as on the land it bought. @param {string} id */
export function townPower(id) {
  return id === HOME ? 0 : townNeeds[fieldById(id).people];
}

/** The ids of the AI's fields with a town that is not on its net yet. @param {GameState} state */
export function townsToJoin(state) {
  return state.fieldsTaken.filter(id => townPower(id) > 0 && !state.townsOnNet.includes(id));
}
