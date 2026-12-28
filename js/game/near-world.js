// A ready-made game before the last field of the first sector is taken, for developer mode to load.

import { fieldById, fieldsOf, HOME } from '../data/fields.js';
import { improvements } from '../data/improvements.js';
import { materials } from '../data/materials.js';
import { messages } from '../data/messages.js';
import { nearWorld } from '../data/near-world.js';
import { LAND, requisitionById } from '../data/requisitions.js';
import { FIRST } from '../data/sectors.js';
import { cable } from '../data/works.js';
import { mineable } from '../data/yields.js';
import { buildWork, buyRequisition, joinTown, layCable, takeField } from './actions.js';
import { requisitionCost, roomOn, worksFor } from './derived.js';
import { hasLandFor } from './improvements.js';
import { ownIn, townPower } from './land.js';
import { gameNearLand } from './near-land.js';
import { fieldsInReach } from './reach.js';
import { advance } from './sim.js';

/** @typedef {import('./state.js').GameState} GameState */

/** Does something the game has to allow. @param {boolean} isDone @param {string} what */
function must(isDone, what) {
  if (!isDone) throw new Error(`The ready-made game cannot ${what}.`);
}

/** Takes over a field and lays a line to it, as thick as they get, from the one it was got to by. @param {GameState} state @param {string} id */
function settle(state, id) {
  must(takeField(state, id, true), `take over "${id}"`);
  const from = fieldById(id).neighbours.find(next => ownIn(state, FIRST).includes(next));
  if (!from) throw new Error(`Nothing of the AI's lies beside "${id}".`);
  for (let n = 0; n < cable.most; n++) must(layCable(state, from, id, true), `lay a cable to "${id}"`);
}

/** Puts mines and plants on a field, as many as fit there. @param {GameState} state @param {string} id */
function fill(state, id) {
  const known = worksFor(state, id);
  for (const { id: work } of known.filter(({ digs }) => digs)) if (roomOn(state, id) > 0) must(buildWork(state, id, work, true), `build "${work}" on "${id}"`);
  const plant = nearWorld.plants.find(name => known.some(work => work.id === name));
  if (!plant) throw new Error(`None of the plants for the ready-made game can stand on "${id}".`);
  while (roomOn(state, id) > 0) must(buildWork(state, id, plant, true), `build "${plant}" on "${id}"`);
}

/** Everything of the first sector but the field farthest off, with works on it and its towns on the net. */
export function gameNearWorld() {
  const { settleSeconds, time, endlessTimes, owned, ofEachMaterial, ofEachSupply } = nearWorld;
  const state = gameNearLand();
  state.funds = requisitionCost(state, requisitionById(LAND));
  must(buyRequisition(state, LAND), 'buy the land');
  state.time = time;
  state.owned = { ...state.owned, ...owned };
  state.improved = Object.fromEntries(improvements.filter(one => hasLandFor(state, one)).map(({ id, stages, endless }) => [id, stages?.length ?? (endless ? endlessTimes : 1)]));

  // Outwards from the factory, so that every line leads on from one that is there already.
  const all = fieldsOf.get(FIRST) ?? [];
  while (ownIn(state, FIRST).length < all.length - 1) settle(state, fieldsInReach(state)[0]);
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
