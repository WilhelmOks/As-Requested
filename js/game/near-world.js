// A ready-made game before the last field of the first sector is taken, for developer mode to load.

import { fieldById, fieldsOf, HOME } from '../data/fields.js';
import { improvements } from '../data/improvements.js';
import { materials } from '../data/materials.js';
import { messages } from '../data/messages.js';
import { nearWorld } from '../data/near-world.js';
import { LAND, requisitionById } from '../data/requisitions.js';
import { FIRST } from '../data/sectors.js';
import { mineable } from '../data/yields.js';
import { buildWork, buyRequisition, joinTown, takeField } from './actions.js';
import { requisitionCost, roomOn, worksFor } from './derived.js';
import { hasLandFor } from './improvements.js';
import { builtOn, ownIn, townPower } from './land.js';
import { gameNearLand } from './near-land.js';
import { fieldsInReach } from './reach.js';
import { advance } from './sim.js';
import { reached } from './unlocks.js';

/** @typedef {import('./state.js').GameState} GameState */

/** Does something the game has to allow. @param {boolean} isDone @param {string} what */
function must(isDone, what) {
  if (!isDone) throw new Error(`The ready-made game cannot ${what}.`);
}

/** Puts mines and plants on a field. @param {GameState} state @param {string} id */
function fill(state, id) {
  const known = worksFor(state, id);
  for (const { id: work } of known.filter(({ digs }) => digs)) if (roomOn(state, id) > 0) must(buildWork(state, id, work, true), `build "${work}" on "${id}"`);
  const plant = nearWorld.plants.find(name => known.some(work => work.id === name));
  if (!plant) throw new Error(`None of the plants for the ready-made game can stand on "${id}".`);
  while (builtOn(state, id) < nearWorld.worksOnEach) must(buildWork(state, id, plant, true), `build "${plant}" on "${id}"`);
}

/** Everything of the first sector but the field farthest off, with works on it and its towns on the net. */
export function gameNearWorld() {
  const { settleSeconds, time, endlessTimes, owned, ofEachMaterial, ofEachSupply } = nearWorld;
  const state = gameNearLand();
  state.funds = requisitionCost(state, requisitionById(LAND));
  must(buyRequisition(state, LAND), 'buy the land');
  state.time = time;
  state.owned = { ...state.owned, ...owned };

  const all = fieldsOf.get(FIRST) ?? [];
  while (ownIn(state, FIRST).length < all.length - 1) {
    const [next] = fieldsInReach(state);
    must(takeField(state, next, true), `take over "${next}"`);
  }
  const isOpen = (/** @type {import('../data/improvements.js').Improvement} */ one) => hasLandFor(state, one) && (!one.needs || reached(state, one.needs));
  state.improved = Object.fromEntries(improvements.filter(isOpen).map(({ id, stages, endless }) => [id, stages?.length ?? (endless ? endlessTimes : 1)]));
  for (const id of ownIn(state, FIRST)) {
    fill(state, id);
    if (id !== HOME && townPower(id) > 0) must(joinTown(state, id), `put the town on "${id}" on the net`);
  }
  for (const { id, onLand } of materials) state.materials[id] = onLand ? ofEachMaterial : 0;
  const found = new Set(ownIn(state, FIRST).flatMap(id => fieldById(id).yields));
  for (const { id } of mineable) if (found.has(id)) state.supplies[id] = ofEachSupply;
  advance(state, settleSeconds);

  // As with the game before the land, what was written meanwhile is about moments long past.
  const neverMissed = messages.filter(message => message.neverMissed).map(message => message.id);
  state.log = [];
  state.firedMessages = [...new Set([...state.firedMessages, ...neverMissed])];
  return state;
}
