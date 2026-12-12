// What the player can do. Each action returns whether it happened: not affording something is
// an ordinary state and returns false; naming something that does not exist is a wiring error
// and throws.

import { machines } from '../data/machines.js';
import { requisitions } from '../data/requisitions.js';
import { tuning } from '../data/tuning.js';
import { CRAFT, VINYL } from '../data/supplies.js';
import { isItem, itemsOf, kindById, optionById, isPlain } from './style.js';
import {
  batchPrice, canCraft, inStoreroom, isKnown, itemBatchPrice, itemBatchUnits, machineCost, shipBlocker, steppedPrice,
  supplyById, unfoundPatterns,
} from './derived.js';
import { addLog } from './log.js';

/** @typedef {import('./state.js').GameState} GameState */

/**
 * Whether what an action takes is there to take: money from the funds, or a supply. On credit
 * it is taken anyway, and runs below zero. Every action that takes something asks here.
 * @param {number} have @param {number} needed @param {boolean} onCredit
 */
function covers(have, needed, onCredit) {
  return onCredit || have >= needed;
}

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
 * @param {GameState} state @param {boolean} [onCredit]  pay even what the funds do not hold
 */
export function research(state, onCredit = false) {
  const next = unfoundPatterns(state)[0];
  if (!next || !covers(state.funds, next.researchCost, onCredit)) return false;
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
 * @param {boolean} [onCredit]  pay even what the funds do not hold
 */
export function buyItem(state, kindId, optionId, onCredit = false) {
  const option = itemById(kindId, optionId);
  const price = itemBatchPrice(option);
  if (!isKnown(state, option) || !covers(state.funds, price, onCredit)) return false;
  state.funds -= price;
  state.storeroom[option.id] = (state.storeroom[option.id] ?? 0) + tuning.itemBatch;
  return true;
}

/**
 * Crafts a batch of a found paint, hat or accessory from craft supplies, into the storeroom;
 * only once crafting has been set up.
 * @param {GameState} state @param {string} kindId @param {string} optionId
 * @param {boolean} [onCredit]  use even the craft supplies there are not
 */
export function craftItem(state, kindId, optionId, onCredit = false) {
  const option = itemById(kindId, optionId);
  const units = itemBatchUnits(option);
  if (!isKnown(state, option) || !canCraft(state) || !covers(state.supplies[CRAFT], units, onCredit)) return false;
  state.supplies[CRAFT] -= units;
  state.storeroom[option.id] = (state.storeroom[option.id] ?? 0) + tuning.itemBatch;
  return true;
}

/**
 * Finishes the bench duck from its vinyl and, out of the storeroom, what it wears, and puts it
 * up for sale; the next one on the bench is styled the same way.
 * @param {GameState} state @param {boolean} [onCredit]  use even the vinyl and stock there are not
 */
export function shipDuck(state, onCredit = false) {
  if (shipBlocker(state) && !onCredit) return false;
  state.supplies[VINYL] -= tuning.vinylPerDuck;
  for (const option of itemsOf(state.bench)) state.storeroom[option.id] = inStoreroom(state, option) - 1;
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

/**
 * Buys one batch of a supply.
 * @param {GameState} state @param {string} supplyId @param {boolean} [onCredit]  pay even what the funds do not hold
 */
export function buySupply(state, supplyId, onCredit = false) {
  const supply = supplyById(supplyId);
  const price = batchPrice(state, supply);
  if (!covers(state.funds, price, onCredit)) return false;
  state.funds -= price;
  state.supplies[supply.id] += supply.batchSize;
  return true;
}

/** @param {GameState} state @param {string} machineId @param {boolean} [onCredit]  pay even what the funds do not hold */
export function buyMachine(state, machineId, onCredit = false) {
  const machine = machines.find(m => m.id === machineId);
  if (!machine) throw new Error(`Unknown machine "${machineId}".`);
  const cost = machineCost(state, machine);
  if (!covers(state.funds, cost, onCredit)) return false;
  state.funds -= cost;
  state.owned[machine.id] = (state.owned[machine.id] ?? 0) + 1;
  return true;
}

/** @param {GameState} state @param {string} requisitionId @param {boolean} [onCredit]  pay even what the funds do not hold */
export function buyRequisition(state, requisitionId, onCredit = false) {
  const req = requisitions.find(r => r.id === requisitionId);
  if (!req) throw new Error(`Unknown requisition "${requisitionId}".`);
  if (state.requisitions.includes(req.id) || !covers(state.funds, req.cost, onCredit)) return false;
  state.funds -= req.cost;
  state.requisitions.push(req.id);
  return true;
}
