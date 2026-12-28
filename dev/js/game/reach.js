// What land the AI could take over next: whatever lies beside its own, and once the first sector is its
// own as a whole, the way into any other.

import { fieldById } from '../data/fields.js';
import { FIRST, landOf, sectors } from '../data/sectors.js';
import { isWhole, ownFields, ownIn } from './land.js';

/** @typedef {import('./state.js').GameState} GameState */

/** Whether the AI could take land in a sector, if there is any: it has some there, or all of the first. @param {GameState} state @param {string} sector */
export const isInReach = (state, sector) => isWhole(state, FIRST) || ownIn(state, sector).length > 0;

/** Whether there is no land left to take over in this version of the game. @param {GameState} state */
export const isAllTaken = state => sectors.every(({ id, land }) => !land || isWhole(state, id));

/** The sectors it could begin with next: those within reach that there is land in, and none of it the AI's. @param {GameState} state */
export const sectorsInReach = state => sectors.filter(({ id, land }) => land && ownIn(state, id).length === 0 && isInReach(state, id));

/** The ids of the fields it can take over next: those that touch one of its own, and the first of every sector within reach. @param {GameState} state */
export function fieldsInReach(state) {
  const own = ownFields(state), begins = sectorsInReach(state).map(({ id }) => landOf(id).home);
  return [...new Set([...own.flatMap(id => fieldById(id).neighbours), ...begins])].filter(id => !own.includes(id));
}
