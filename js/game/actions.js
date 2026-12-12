// What the player can do. Each action returns whether it happened: not affording something is
// an ordinary state and returns false; naming something that does not exist is a wiring error
// and throws.

import { machines } from '../data/machines.js';
import { requisitions } from '../data/requisitions.js';
import { kindById, optionById, isPlain, plainStyle } from './style.js';
import { batchPrice, duckCost, isUnlocked, machineCost, shipBlocker, steppedPrice, supplyById } from './derived.js';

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
  } else if (!isUnlocked(state, optionById(kindId, optionId))) {
    return false;
  }
  state.bench[kindId] = optionId;
  return true;
}

/**
 * Buys the pattern for a locked option and puts it on the bench duck.
 * @param {GameState} state
 * @param {string} kindId
 * @param {string} optionId
 */
export function unlockPattern(state, kindId, optionId) {
  const option = optionById(kindId, optionId);
  if (isUnlocked(state, option) || state.funds < option.unlockCost) return false;
  state.funds -= option.unlockCost;
  state.patterns.push(option.id);
  state.bench[kindId] = option.id;
  return true;
}

/**
 * Finishes the bench duck, paying what it takes, and puts it up for sale; a fresh plain duck
 * takes its place.
 * @param {GameState} state
 */
export function shipDuck(state) {
  if (shipBlocker(state)) return false;
  const cost = duckCost(state, state.bench);
  state.funds -= cost.money;
  for (const [id, used] of Object.entries(cost.supplies)) state.supplies[id] -= used;
  state.ducksMade += 1;
  if (isPlain(state.bench)) {
    state.stockPlain += 1;
  } else {
    state.styledMade += 1;
    state.stockStyled.push({ number: state.ducksMade, style: state.bench });
  }
  state.bench = plainStyle();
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
