// Values worked out from the state and the catalogs, never stored.

import { tuning } from '../data/tuning.js';
import { machines } from '../data/machines.js';
import { requisitions } from '../data/requisitions.js';
import { CRAFT, supplies, VINYL } from '../data/supplies.js';
import { styleKinds } from '../data/styles.js';
import { itemsOf, plainStyle, premiumOf } from './style.js';

/** @typedef {import('./state.js').GameState} GameState */

/** @param {GameState} state @param {string} machineId */
export function level(state, machineId) {
  return state.owned[machineId] ?? 0;
}

/** @param {string} statId */
function statDef(statId) {
  const def = tuning.stats[/** @type {keyof typeof tuning.stats} */ (statId)];
  if (!def) throw new Error(`Unknown stat "${statId}": every stat needs a base in tuning.stats.`);
  return def;
}

/** @param {string} statId */
export function statLabel(statId) {
  return statDef(statId).label;
}

/**
 * A stat's base value multiplied by every requisition bought and every machine level owned.
 * @param {GameState} state
 * @param {string} statId
 */
export function stat(state, statId) {
  let value = statDef(statId).base;
  for (const req of requisitions) {
    if (!state.requisitions.includes(req.id)) continue;
    for (const effect of req.effects ?? []) if (effect.stat === statId) value *= effect.mul;
  }
  for (const machine of machines) {
    if (machine.effect?.stat === statId) value *= machine.effect.mul ** level(state, machine.id);
  }
  return value;
}

/** @param {GameState} state @param {string} flag */
export function hasFlag(state, flag) {
  return requisitions.some(req => req.flag === flag && state.requisitions.includes(req.id));
}

/** Buyers per second at the shop's current price. @param {GameState} state */
export function demand(state) {
  return stat(state, 'demand') * (stat(state, 'fairPrice') / state.price) ** tuning.priceElasticity;
}

/**
 * The price one step up (+1) or down (−1), or null where that would go below the lowest price.
 * @param {GameState} state
 * @param {1 | -1} direction
 */
export function steppedPrice(state, direction) {
  const step = tuning.priceStep;
  const next = Math.round((state.price + direction * step) / step) * step;
  return next >= step ? next : null;
}

/** Ducks per second from all machines that make them. @param {GameState} state */
export function productionRate(state) {
  let rate = 0;
  for (const machine of machines) {
    if (machine.outputStat) rate += level(state, machine.id) * stat(state, machine.outputStat);
  }
  return rate;
}

/** The shop's price, plus whatever the duck's style adds. @param {GameState} state @param {import('./style.js').DuckStyle} style */
export function duckPrice(state, style) {
  return state.price + premiumOf(style);
}

/** @param {string} supplyId */
export function supplyById(supplyId) {
  const supply = supplies.find(s => s.id === supplyId);
  if (!supply) throw new Error(`Unknown supply "${supplyId}".`);
  return supply;
}

/** @param {GameState} state @param {import('../data/supplies.js').Supply} supply */
export function supplyInUse(state, supply) {
  return !supply.flag || hasFlag(state, supply.flag);
}

/** @param {GameState} state */
export function suppliesInUse(state) {
  return supplies.filter(supply => supplyInUse(state, supply));
}

/** @param {GameState} state @param {import('../data/supplies.js').Supply} supply */
export function batchPrice(state, supply) {
  return stat(state, supply.priceStat);
}

/** Whether paint, hats and accessories can be crafted from craft supplies. @param {GameState} state */
export function canCraft(state) {
  return supplyInUse(state, supplyById(CRAFT));
}

/** What one of an option costs bought ready-made. @param {import('../data/styles.js').StyleOption} option */
export function itemPrice(option) {
  return option.material * tuning.readyMadeUnitPrice;
}

/** What one press of an option's Buy button costs. @param {import('../data/styles.js').StyleOption} option */
export function itemBatchPrice(option) {
  return itemPrice(option) * tuning.itemBatch;
}

/** The craft supplies one press of an option's Craft button uses. @param {import('../data/styles.js').StyleOption} option */
export function itemBatchUnits(option) {
  return option.material * tuning.itemBatch;
}

/** How many of an option are in the storeroom. @param {GameState} state @param {import('../data/styles.js').StyleOption} option */
export function inStoreroom(state, option) {
  return state.storeroom[option.id] ?? 0;
}

/**
 * What stops the bench duck being made: the vinyl it is moulded from, or a paint, hat or
 * accessory it wears that the storeroom has none of; null when nothing does.
 * @param {GameState} state
 * @returns {{ supply: import('../data/supplies.js').Supply } | { item: import('../data/styles.js').StyleOption } | null}
 */
export function shipBlocker(state) {
  if (state.supplies[VINYL] < tuning.vinylPerDuck) return { supply: supplyById(VINYL) };
  const missing = itemsOf(state.bench).find(option => inStoreroom(state, option) === 0);
  return missing ? { item: missing } : null;
}

/** @param {GameState} state @param {import('../data/machines.js').Machine} machine */
export function machineCost(state, machine) {
  return machine.baseCost * machine.costGrowth ** level(state, machine.id);
}

/** Whether a duck may wear an option: known from the start, or found by research. @param {GameState} state @param {import('../data/styles.js').StyleOption} option */
export function isKnown(state, option) {
  return option.researchCost === 0 || state.patterns.includes(option.id);
}

/**
 * Whether a kind has anything to choose between: an option other than the plain one that has
 * been found, or that the bench is wearing and so can be taken off.
 * @param {GameState} state @param {import('../data/styles.js').StyleKind} kind
 */
export function hasChoice(state, kind) {
  const plain = plainStyle()[kind.id];
  return kind.options.some(option => option.id !== plain && (isKnown(state, option) || state.bench[kind.id] === option.id));
}

/** Every pattern research has still to find, in the order it finds them: cheapest first. @param {GameState} state */
export function unfoundPatterns(state) {
  return styleKinds
    .flatMap(kind => kind.options.filter(option => !isKnown(state, option)))
    .sort((a, b) => a.researchCost - b.researchCost);
}

/** @param {GameState} state */
export function visibleMachines(state) {
  return machines.filter(machine => machine.reveal(state));
}

/** Requisitions on offer: revealed and not yet bought. @param {GameState} state */
export function openRequisitions(state) {
  return requisitions.filter(req => !state.requisitions.includes(req.id) && req.reveal(state));
}

/**
 * Presses that cannot run: there is output but no vinyl, and nothing will reorder it.
 * @param {GameState} state
 */
export function pressesIdle(state) {
  if (productionRate(state) === 0 || state.supplies[VINYL] >= tuning.vinylPerDuck) return false;
  return !(hasFlag(state, 'autoVinyl') && state.funds >= batchPrice(state, supplyById(VINYL)));
}
