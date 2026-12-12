// What the player can do. Each action returns whether it happened: not affording something is
// an ordinary state and returns false; naming something that does not exist is a wiring error
// and throws.

import { machines } from '../data/machines.js';
import { requisitions } from '../data/requisitions.js';
import { isItem, kindById, optionById, isPlain } from './style.js';
import {
  batchPrice, canMake, duckNeeds, hasFor, inStoreroom, isKnown, machineCost, materialById, onHand, shipBlocker, steppedPrice,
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
  if (!isItem(option)) throw new Error(`${kindId} "${optionId}" is not crafted, so there is none to stock.`);
  return option;
}

/**
 * Crafts one go of a found paint, hat or accessory from the materials its recipe uses, into the
 * storeroom.
 * @param {GameState} state @param {string} kindId @param {string} optionId
 * @param {boolean} [onCredit]  use even the materials there are not
 */
export function craftItem(state, kindId, optionId, onCredit = false) {
  const option = itemById(kindId, optionId);
  const recipe = /** @type {import('../data/materials.js').Recipe} */ (option.recipe);
  if (!isKnown(state, option) || !(onCredit || hasFor(state.materials, recipe))) return false;
  take(state.materials, recipe);
  state.storeroom[option.id] = inStoreroom(state, option) + recipe.makes;
  return true;
}

/**
 * Buys one of a material ready-made.
 * @param {GameState} state @param {string} materialId @param {boolean} [onCredit]  pay even what the funds do not hold
 */
export function buyMaterial(state, materialId, onCredit = false) {
  const material = materialById(materialId);
  if (!covers(state.funds, material.price, onCredit)) return false;
  state.funds -= material.price;
  state.materials[material.id] = onHand(state, material) + 1;
  return true;
}

/**
 * Makes one go of a material from raw supplies; only once the workshop that uses them is set up.
 * @param {GameState} state @param {string} materialId @param {boolean} [onCredit]  use even the supplies there are not
 */
export function makeMaterial(state, materialId, onCredit = false) {
  const material = materialById(materialId);
  if (!canMake(state, material) || !(onCredit || hasFor(state.supplies, material.made))) return false;
  take(state.supplies, material.made);
  state.materials[material.id] = onHand(state, material) + material.made.makes;
  return true;
}

/** Takes what a recipe uses out of a stock, below zero where it is short. @param {Record<string, number>} stock @param {import('../data/materials.js').Recipe} recipe */
function take(stock, recipe) {
  for (const [id, amount] of Object.entries(recipe.uses)) stock[id] = (stock[id] ?? 0) - amount;
}

/**
 * Finishes the bench duck from its vinyl and, out of the storeroom, what it wears, and puts it
 * up for sale; the next one on the bench is styled the same way.
 * @param {GameState} state @param {boolean} [onCredit]  use even the vinyl and stock there are not
 */
export function shipDuck(state, onCredit = false) {
  if (shipBlocker(state) && !onCredit) return false;
  for (const need of duckNeeds(state.bench)) {
    if ('supply' in need) state.supplies[need.supply.id] -= need.n;
    else state.storeroom[need.item.id] = inStoreroom(state, need.item) - need.n;
  }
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
