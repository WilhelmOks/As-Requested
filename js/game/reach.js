// What land the AI could take over next: whatever lies beside its own, and across the sea once it knows
// how to lay a cable there.

import { fieldById } from '../data/fields.js';
import { SEA_CABLE } from '../data/improvements.js';
import { landOf, sectorById, sectors } from '../data/sectors.js';
import { isFoundOut } from './improvements.js';
import { isWhole, ownFields, ownIn } from './land.js';

/** @typedef {import('./state.js').GameState} GameState */

/** Whether the AI could take land in a sector: it has some there, or all of one that borders on it or that a cable leads to it from. @param {GameState} state @param {string} sector */
export function isInReach(state, sector) {
  const { borders, overseas = [] } = sectorById(sector);
  const isBeside = (/** @type {string} */ other) => isWhole(state, other);
  return ownIn(state, sector).length > 0 || borders.some(isBeside) || (isFoundOut(state, SEA_CABLE) && overseas.some(isBeside));
}

/** The sectors it could begin with next: those within reach that there is land in, and none of it the AI's. @param {GameState} state */
export const sectorsInReach = state => sectors.filter(({ id, land }) => land && ownIn(state, id).length === 0 && isInReach(state, id));

/** The ids of the fields it can take over next: those that touch one of its own, and the first of every sector within reach. @param {GameState} state */
export function fieldsInReach(state) {
  const own = ownFields(state), begins = sectorsInReach(state).map(({ id }) => landOf(id).home);
  return [...new Set([...own.flatMap(id => fieldById(id).neighbours), ...begins])].filter(id => !own.includes(id));
}
