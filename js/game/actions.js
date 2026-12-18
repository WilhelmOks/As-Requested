// What the player can do. Each action returns whether it happened: not affording something is
// an ordinary state and returns false; naming something that does not exist is a wiring error
// and throws.

import { fullyBought, requisitions } from '../data/requisitions.js';
import { OFF } from '../data/machines.js';
import { isItem, kindById, optionById, isPlain } from './style.js';
import {
  batchPrice, batchesShort, canCraftNow, canHaveSupplies, canMake, duckSupplies, handBatch, hasFor, inStoreroom, isKnown, level, machineById, machineCost,
  machineMaking, materialBatchPrice, materialSwitch, requisitionCost, materialById, onHand, openModes,
  resaleValue, runYield, shipBlocker, steppedPrice, supplyById, unfoundPatterns,
} from './derived.js';
import { addLog } from './log.js';
import { book } from './ledger.js';
import { produceDuck } from './produce.js';

/** @typedef {import('./state.js').GameState} GameState */

/**
 * Pays a price out of the funds if they hold it, and says whether the purchase goes ahead; a free
 * one takes nothing. Every purchase pays here, as its last check, since asking is paying.
 * @param {GameState} state @param {number} price @param {boolean} free
 * @param {import('./ledger.js').AccountKind} kind @param {string} id  what is bought, to book it against
 */
function pay(state, price, free, kind, id) {
  if (free) return true;
  if (state.funds < price) return false;
  state.funds -= price;
  book(state, kind, id, -price);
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
  if (!next || !pay(state, next.researchCost, free, 'pattern', next.id)) return false;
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
 * Crafts one go of a found hat or accessory from the materials its recipe uses, into the
 * storeroom; what it is short of is made first, where it can be.
 * @param {GameState} state @param {string} kindId @param {string} optionId
 * @param {boolean} [free]  make nothing and use no materials
 */
export function craftItem(state, kindId, optionId, free = false) {
  const option = itemById(kindId, optionId);
  const recipe = /** @type {import('../data/materials.js').Recipe} */ (option.recipe);
  if (!isKnown(state, option)) return false;
  if (!free) {
    if (!canCraftNow(state, recipe)) return false;
    // The materials it is short of are made first, their supplies reordered as for any making. A
    // machine only picks what it has the materials for, so for one this makes nothing.
    for (const [id, amount] of Object.entries(recipe.uses)) {
      for (let batch = batchesShort(state, materialById(id), amount); batch > 0; batch--) {
        if (!makeMaterial(state, id)) throw new Error(`Crafting "${option.id}" could not make the ${id} it was found able to.`);
      }
    }
  }
  if (!use(state.materials, recipe, free)) return false;
  state.storeroom[option.id] = inStoreroom(state, option) + recipe.makes;
  state.craftedAt[option.id] = state.time;
  return true;
}

/**
 * Buys a batch of a material ready-made.
 * @param {GameState} state @param {string} materialId @param {boolean} [free]  pay nothing
 */
export function buyMaterial(state, materialId, free = false) {
  const material = materialById(materialId);
  if (!pay(state, materialBatchPrice(material), free, 'material', material.id)) return false;
  state.materials[material.id] = onHand(state, material) + material.batchSize;
  return true;
}

/**
 * Makes a batch of a material by hand from raw supplies, as many as one purchase buys, once the
 * workshop that uses them is set up.
 * @param {GameState} state @param {string} materialId @param {boolean} [free]  buy nothing and use no supplies
 */
export function makeMaterial(state, materialId, free = false) {
  const material = materialById(materialId);
  return makeFrom(state, material, handBatch(material), free);
}

/**
 * Makes one machine's run of a material from raw supplies: what the recipe uses, and what it makes
 * times the machine's yield.
 * @param {GameState} state @param {import('../data/machines.js').Machine} machine @param {string} materialId
 */
export function runMaterial(state, machine, materialId) {
  const material = materialById(materialId);
  const { uses, makes } = material.made;
  return makeFrom(state, material, { uses, makes: makes * runYield(state, machine) }, false);
}

/**
 * Makes a material from raw supplies by a recipe, once the workshop that uses them is set up. What
 * is missing of them the standing order buys first, for a click as for a machine.
 * @param {GameState} state @param {import('../data/materials.js').Material} material
 * @param {import('../data/materials.js').Recipe} recipe @param {boolean} free  buy nothing and use no supplies
 */
function makeFrom(state, material, recipe, free) {
  if (!canMake(state, material)) return false;
  if (!free) {
    if (!canHaveSupplies(state, recipe.uses)) return false;
    reorderFor(state, recipe.uses, `"${material.id}"`);
  }
  if (!use(state.supplies, recipe, free)) return false;
  state.materials[material.id] = onHand(state, material) + recipe.makes;
  state.madeAt[material.id] = state.time;
  return true;
}

/**
 * Buys the batches that bring raw supplies up to what something is made from; whoever asks has
 * checked the money is there, and nothing is bought when they are all on hand.
 * @param {GameState} state @param {Record<string, number>} uses  supply id → amount @param {string} what  what they are for
 */
function reorderFor(state, uses, what) {
  for (const [id, amount] of Object.entries(uses)) {
    while (state.supplies[id] < amount) {
      if (!buySupply(state, id)) throw new Error(`Reordering ${id} for ${what} ran out of money; its caller must check first.`);
    }
  }
}

/**
 * Finishes the bench duck from its vinyl and, out of the storeroom, what it wears, and puts it
 * up for sale; the next one on the bench is styled the same way. What is missing of the vinyl the
 * standing order buys first, as it does for the presses.
 * @param {GameState} state @param {boolean} [free]  buy nothing, and use no vinyl and nothing from the storeroom
 */
export function shipDuck(state, free = false) {
  if (!free) {
    if (shipBlocker(state)) return false;
    reorderFor(state, duckSupplies(state.bench), 'the bench duck');
  }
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
  if (!pay(state, batchPrice(state, supply), free, 'supply', supply.id)) return false;
  state.supplies[supply.id] += supply.batchSize;
  state.batchesBought[supply.id] = (state.batchesBought[supply.id] ?? 0) + 1;
  return true;
}

/**
 * Buys the next level of a machine.
 * @param {GameState} state @param {string} machineId @param {boolean} [free]  pay nothing
 */
export function buyMachine(state, machineId, free = false) {
  const machine = machineById(machineId);
  if (!pay(state, machineCost(state, machine), free, 'machine', machine.id)) return false;
  state.owned[machine.id] = (state.owned[machine.id] ?? 0) + 1;
  // The first time a stage is reached the log says so by itself; past the last, every level does.
  if (machine.stages && level(state, machine.id) > machine.stages.length) addLog(state, 'stage-again', { machine: machine.id });
  return true;
}

/**
 * Sells one level of a machine at a job for just what it cost, so that buying it and selling it
 * again comes to nothing; there must be one to sell.
 * @param {GameState} state @param {string} machineId
 */
export function sellMachine(state, machineId) {
  const machine = machineById(machineId);
  if (!machine.output) throw new Error(`Machine "${machine.id}" makes nothing, so it cannot be sold.`);
  if (level(state, machine.id) === 0) return false;
  const value = resaleValue(state, machine);
  state.funds += value;
  book(state, 'resale', machine.id, value);
  state.owned[machine.id] -= 1;
  return true;
}

/**
 * Sets a machine at a job, every level of it together, to Off or to one of its open modes.
 * @param {GameState} state @param {string} machineId
 * @param {string} modeId  OFF's, or that of one of the machine's open modes
 */
export function chooseMachineMode(state, machineId, modeId) {
  const machine = machineById(machineId);
  if (!machine.output) throw new Error(`Machine "${machine.id}" makes nothing, so it cannot be switched.`);
  if (modeId !== OFF.id && !openModes(state, machine).some(mode => mode.id === modeId)) {
    throw new Error(`Machine "${machine.id}" has no open mode "${modeId}".`);
  }
  state.switchedOff = state.switchedOff.filter(id => id !== machine.id);
  if (modeId === OFF.id) state.switchedOff.push(machine.id);
  else state.machineModes[machine.id] = modeId;
  return true;
}

/**
 * Switches the standing order for one supply on or off; it reorders only once bought, and only
 * while switched on.
 * @param {GameState} state @param {string} supplyId @param {boolean} on
 */
export function switchReorder(state, supplyId, on) {
  const supply = supplyById(supplyId);
  state.reorderOff = state.reorderOff.filter(id => id !== supply.id);
  if (!on) state.reorderOff.push(supply.id);
  return true;
}

/**
 * Switches whether the machines make a material; only one whose machine lets each of its materials
 * be switched has the switch.
 * @param {GameState} state @param {string} materialId @param {boolean} on
 */
export function switchMaking(state, materialId, on) {
  const material = materialById(materialId);
  if (!materialSwitch(material)) {
    throw new Error(`Machine "${machineMaking(material).id}" has no switch for each material, so "${material.id}" cannot be switched off.`);
  }
  state.makeOff = state.makeOff.filter(id => id !== material.id);
  if (!on) state.makeOff.push(material.id);
  return true;
}

/** @param {GameState} state @param {string} requisitionId @param {boolean} [free]  pay nothing */
export function buyRequisition(state, requisitionId, free = false) {
  const req = requisitions.find(r => r.id === requisitionId);
  if (!req) throw new Error(`Unknown requisition "${requisitionId}".`);
  if (fullyBought(state, req)) return false;
  if (!pay(state, requisitionCost(state, req), free, 'requisition', req.id)) return false;
  // One with stages is listed once for each stage bought.
  state.requisitions.push(req.id);
  return true;
}
