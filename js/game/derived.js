// Values worked out from the state and the catalogs, never stored.

import { tuning } from '../data/tuning.js';
import { machines } from '../data/machines.js';
import { requisitions } from '../data/requisitions.js';
import { premiumOf } from './style.js';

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

/** @param {GameState} state */
export function vinylBatchPrice(state) {
  return stat(state, 'vinylBatchPrice');
}

/** @param {GameState} state @param {import('../data/machines.js').Machine} machine */
export function machineCost(state, machine) {
  return machine.baseCost * machine.costGrowth ** level(state, machine.id);
}

/** @param {GameState} state @param {import('../data/styles.js').StyleOption} option */
export function isUnlocked(state, option) {
  return option.unlockCost === 0 || state.patterns.includes(option.id);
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
  if (productionRate(state) === 0 || state.vinyl >= tuning.vinylPerDuck) return false;
  return !(hasFlag(state, 'autoVinyl') && state.funds >= vinylBatchPrice(state));
}
