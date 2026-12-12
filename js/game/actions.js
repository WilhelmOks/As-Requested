// What the player can do. Each action returns whether it happened: not affording something is
// an ordinary state and returns false; naming something that does not exist is a wiring error
// and throws.

import { machines } from '../data/machines.js';
import { requisitions } from '../data/requisitions.js';
import { tuning } from '../data/tuning.js';
import { CRAFT, VINYL } from '../data/supplies.js';
import { isItem, itemsOf, kindById, optionById, isPlain } from './style.js';
import {
  batchPrice, canCraft, isKnown, itemBatchPrice, itemBatchUnits, machineCost, shipBlocker, steppedPrice, supplyById, unfoundPatterns,
} from './derived.js';
import { addLog } from './log.js';

/** @typedef {import('./state.js').GameState} GameState */

/**
 * Puts an option on the bench duck, or takes that kind off with `null`.
 * @param {GameState} state
 * @param {string} kindId
 * @param {string | null} optionId
 */
export function pickStyle(state, kindId, optionId) {
  const kind = kindById(kindId);
  if (optionId === null) {
    if (!kind.optional) throw new Error(`A duck must have a ${kindId}.`);
  } else if (!isKnown(state, optionById(kindId, optionId))) {
    return false;
  }
  state.bench[kindId] = optionId;
  return true;
}

/**
 * Pays for research, which finds the next pattern there is to find. Which one it will be is not
 * shown until it is found.
 * @param {GameState} state
 */
export function research(state) {
  const next = unfoundPatterns(state)[0];
  if (!next || state.funds < next.researchCost) return false;
  state.funds -= next.researchCost;
  state.patterns.push(next.id);
  addLog(state, 'pattern-found', { option: next.id });
  return true;
}

/**
 * An option a duck can take from the storeroom, by its ids. Naming one that is not such a thing
 * is a wiring error.
 * @param {string} kindId @param {string} optionId
 */
function itemById(kindId, optionId) {
  const option = optionById(kindId, optionId);
  if (!isItem(option)) throw new Error(`${kindId} "${optionId}" is made of nothing, so there is none to stock.`);
  return option;
}

/**
 * Buys a batch of a found paint, hat or accessory ready-made, into the storeroom.
 * @param {GameState} state @param {string} kindId @param {string} optionId
 */
export function buyItem(state, kindId, optionId) {
  const option = itemById(kindId, optionId);
  const price = itemBatchPrice(option);
  if (!isKnown(state, option) || state.funds < price) return false;
  state.funds -= price;
  state.storeroom[option.id] = (state.storeroom[option.id] ?? 0) + tuning.itemBatch;
  return true;
}

/**
 * Crafts a batch of a found paint, hat or accessory from craft supplies, into the storeroom;
 * only once crafting has been set up.
 * @param {GameState} state @param {string} kindId @param {string} optionId
 */
export function craftItem(state, kindId, optionId) {
  const option = itemById(kindId, optionId);
  const units = itemBatchUnits(option);
  if (!isKnown(state, option) || !canCraft(state) || state.supplies[CRAFT] < units) return false;
  state.supplies[CRAFT] -= units;
  state.storeroom[option.id] = (state.storeroom[option.id] ?? 0) + tuning.itemBatch;
  return true;
}

/**
 * Finishes the bench duck from its vinyl and, out of the storeroom, what it wears, and puts it
 * up for sale; the next one on the bench is styled the same way.
 * @param {GameState} state
 */
export function shipDuck(state) {
  if (shipBlocker(state)) return false;
  state.supplies[VINYL] -= tuning.vinylPerDuck;
  for (const option of itemsOf(state.bench)) state.storeroom[option.id] -= 1;
  state.ducksMade += 1;
  if (isPlain(state.bench)) {
    state.stockPlain += 1;
  } else {
    state.styledMade += 1;
    state.stockStyled.push({ number: state.ducksMade, style: { ...state.bench } });
  }
  return true;
}

/**
 * Moves the shop's price one step: up with 1, down with -1.
 * @param {GameState} state
 * @param {1 | -1} direction
 */
export function stepPrice(state, direction) {
  if (direction !== 1 && direction !== -1) throw new Error(`A price step goes up (1) or down (-1), not ${direction}.`);
  const next = steppedPrice(state, direction);
  if (next === null) return false;
  state.price = next;
  return true;
}

/** Buys one batch of a supply. @param {GameState} state @param {string} supplyId */
export function buySupply(state, supplyId) {
  const supply = supplyById(supplyId);
  const price = batchPrice(state, supply);
  if (state.funds < price) return false;
  state.funds -= price;
  state.supplies[supply.id] += supply.batchSize;
  return true;
}

/** @param {GameState} state @param {string} machineId */
export function buyMachine(state, machineId) {
  const machine = machines.find(m => m.id === machineId);
  if (!machine) throw new Error(`Unknown machine "${machineId}".`);
  const cost = machineCost(state, machine);
  if (state.funds < cost) return false;
  state.funds -= cost;
  state.owned[machine.id] = (state.owned[machine.id] ?? 0) + 1;
  return true;
}

/** @param {GameState} state @param {string} requisitionId */
export function buyRequisition(state, requisitionId) {
  const req = requisitions.find(r => r.id === requisitionId);
  if (!req) throw new Error(`Unknown requisition "${requisitionId}".`);
  if (state.requisitions.includes(req.id) || state.funds < req.cost) return false;
  state.funds -= req.cost;
  state.requisitions.push(req.id);
  return true;
}
