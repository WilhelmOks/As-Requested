// A ready-made game moments before the land can be paid for, for developer mode to load.

import { materials } from '../data/materials.js';
import { messages } from '../data/messages.js';
import { nearLand } from '../data/near-land.js';
import { LAND, requisitionById, requisitions } from '../data/requisitions.js';
import { patterns } from '../data/styles.js';
import { requisitionCost, unfoundPackages } from './derived.js';
import { advance } from './sim.js';
import { createState } from './state.js';

/**
 * Everything there is to find and buy before the land is had, whatever the catalogs hold by now. The
 * factory has run for a while, and its income decides how much money is still short.
 */
export function gameNearLand() {
  const { secondsLeft, settleSeconds, time, ducksMade, styledMade, batchesBought, pricePercent, machineModes, owned, ofEachMaterial } = nearLand;
  const land = requisitionById(LAND);
  const stock = Object.fromEntries(materials.filter(({ price }) => price !== undefined).map(({ id }) => [id, ofEachMaterial]));
  const state = Object.assign(createState(), {
    time, ducksMade, styledMade, ducksSold: ducksMade, pricePercent,
    batchesBought: { ...batchesBought }, machineModes: { ...machineModes }, owned: { ...owned }, materials: { ...stock },
    requisitions: requisitions.filter(req => req !== land).flatMap(req => (req.stages ?? [req]).map(() => req.id)),
    patterns: patterns.map(pattern => pattern.id),
    explainedAt: 0, // the plan has long had nothing left to explain
  });
  state.packagesFound = unfoundPackages(state).map(pack => pack.id);

  const cost = requisitionCost(state, land);
  state.funds = cost / 2; // enough for whatever the factory orders meanwhile
  const before = state.funds;
  advance(state, settleSeconds);
  state.funds = cost - (state.funds - before) / settleSeconds * secondsLeft;
  Object.assign(state.materials, stock); // whatever the machines have added meanwhile

  // What was written meanwhile is about moments long past. Only what is never missed, such as the
  // reason for the land, is written anew once the game is loaded.
  const neverMissed = messages.filter(message => message.neverMissed).map(message => message.id);
  state.log = [];
  state.firedMessages = state.firedMessages.filter(id => !neverMissed.includes(id));
  return state;
}
