// What the player can do. Each action returns whether it happened: not affording something is
// an ordinary state and returns false; naming something that does not exist is a wiring error
// and throws.

import { requisitions } from '../data/requisitions.js';
import { isItem, kindById, optionById, isPlain } from './style.js';
import {
  batchPrice, canMake, hasFor, hasParts, inStoreroom, isKnown, level, machineById, machineCost, materialById, onHand, partOnHand,
  partStock, resaleValue, shipBlocker, steppedPrice, supplyById, unfoundPatterns,
} from './derived.js';
import { addLog } from './log.js';
import { produceDuck } from './produce.js';

/** @typedef {import('./state.js').GameState} GameState */

/**
 * Pays a price out of the funds if they hold it, and says whether the purchase goes ahead; a free
 * one takes nothing. Every purchase pays here, as its last check, since asking is paying.
 * @param {GameState} state @param {number} price @param {boolean} free
 */
function pay(state, price, free) {
  if (free) return true;
  if (state.funds < price) return false;
  state.funds -= price;
  return true;
}

/**
 * Takes parts out of the supplies and materials on hand if they are all there, and says whether
 * the building goes ahead; a free one takes nothing. Like `pay`, ask it last.
 * @param {GameState} state @param {Record<string, number>} parts @param {boolean} free
 */
function useParts(state, parts, free) {
  if (free) return true;
  if (!hasParts(state, parts)) return false;
  for (const [id, amount] of Object.entries(parts)) partStock(state, id)[id] -= amount;
  return true;
}

/**
 * Takes what a recipe uses out of a stock if it holds it, and says whether the making goes ahead;
 * a free one takes nothing. Like `pay`, ask it last.
 * @param {Record<string, number>} stock @param {import('../data/materials.js').Recipe} recipe @param {boolean} free
 */
function use(stock, recipe, free) {
  if (free) return true;
  if (!hasFor(stock, recipe)) return false;
  for (const [id, amount] of Object.entries(recipe.uses)) stock[id] -= amount;
  return true;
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
 * @param {GameState} state @param {boolean} [free]  pay nothing
 */
export function research(state, free = false) {
  const next = unfoundPatterns(state)[0];
  if (!next || !pay(state, next.researchCost, free)) return false;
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
 * @param {boolean} [free]  use no materials
 */
export function craftItem(state, kindId, optionId, free = false) {
  const option = itemById(kindId, optionId);
  const recipe = /** @type {import('../data/materials.js').Recipe} */ (option.recipe);
  if (!isKnown(state, option) || !use(state.materials, recipe, free)) return false;
  state.storeroom[option.id] = inStoreroom(state, option) + recipe.makes;
  return true;
}

/**
 * Buys one of a material ready-made.
 * @param {GameState} state @param {string} materialId @param {boolean} [free]  pay nothing
 */
export function buyMaterial(state, materialId, free = false) {
  const material = materialById(materialId);
  if (!pay(state, material.price, free)) return false;
  state.materials[material.id] = onHand(state, material) + 1;
  return true;
}

/**
 * Makes one go of a material from raw supplies; only once the workshop that uses them is set up.
 * @param {GameState} state @param {string} materialId @param {boolean} [free]  use no supplies
 */
export function makeMaterial(state, materialId, free = false) {
  const material = materialById(materialId);
  if (!canMake(state, material) || !use(state.supplies, material.made, free)) return false;
  state.materials[material.id] = onHand(state, material) + material.made.makes;
  return true;
}

/**
 * Finishes the bench duck from its vinyl and, out of the storeroom, what it wears, and puts it
 * up for sale; the next one on the bench is styled the same way.
 * @param {GameState} state @param {boolean} [free]  use no vinyl and nothing from the storeroom
 */
export function shipDuck(state, free = false) {
  if (!free && shipBlocker(state)) return false;
  produceDuck(state, state.bench, free);
  if (!isPlain(state.bench)) state.styledMade += 1;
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
 * @param {GameState} state @param {string} supplyId @param {boolean} [free]  pay nothing
 */
export function buySupply(state, supplyId, free = false) {
  const supply = supplyById(supplyId);
  if (!pay(state, batchPrice(state, supply), free)) return false;
  state.supplies[supply.id] += supply.batchSize;
  return true;
}

/**
 * Buys the next level of a machine, or builds it from its parts.
 * @param {GameState} state @param {string} machineId @param {boolean} [free]  pay nothing and use no parts
 */
export function buyMachine(state, machineId, free = false) {
  const machine = machineById(machineId);
  const cost = machine.cost;
  if (!('money' in cost ? pay(state, machineCost(state, machine), free) : useParts(state, cost.parts, free))) return false;
  state.owned[machine.id] = (state.owned[machine.id] ?? 0) + 1;
  return true;
}

/**
 * Sells one level of a machine that makes ducks for just what it cost, money or parts, so that
 * building it and selling it again comes to nothing; there must be one to sell.
 * @param {GameState} state @param {string} machineId
 */
export function sellMachine(state, machineId) {
  const machine = machineById(machineId);
  if (!machine.output) throw new Error(`Machine "${machine.id}" makes nothing, so it cannot be sold.`);
  if (level(state, machine.id) === 0) return false;
  const cost = machine.cost;
  if ('money' in cost) state.funds += resaleValue(state, machine);
  else for (const [id, amount] of Object.entries(cost.parts)) partStock(state, id)[id] = partOnHand(state, id) + amount;
  state.owned[machine.id] -= 1;
  return true;
}

/**
 * Switches a machine that makes ducks on or off, every level of it together. One that makes
 * nothing has no switch.
 * @param {GameState} state @param {string} machineId @param {boolean} on
 */
export function switchMachine(state, machineId, on) {
  const machine = machineById(machineId);
  if (!machine.output) throw new Error(`Machine "${machine.id}" makes nothing, so it has no switch.`);
  state.switchedOff = state.switchedOff.filter(id => id !== machine.id);
  if (!on) state.switchedOff.push(machine.id);
  return true;
}

/** @param {GameState} state @param {string} requisitionId @param {boolean} [free]  pay nothing */
export function buyRequisition(state, requisitionId, free = false) {
  const req = requisitions.find(r => r.id === requisitionId);
  if (!req) throw new Error(`Unknown requisition "${requisitionId}".`);
  if (state.requisitions.includes(req.id) || !pay(state, req.cost, free)) return false;
  state.requisitions.push(req.id);
  return true;
}
