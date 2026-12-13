// Values worked out from the state and the catalogs, never stored.

import { tuning } from '../data/tuning.js';
import { machines } from '../data/machines.js';
import { requisitions } from '../data/requisitions.js';
import { supplies, VINYL } from '../data/supplies.js';
import { materials } from '../data/materials.js';
import { styleKinds } from '../data/styles.js';
import { catalogPlace, isItem, itemsOf, plainStyle, premiumOf } from './style.js';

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

/** @param {string} machineId */
export function machineById(machineId) {
  const machine = machines.find(m => m.id === machineId);
  if (!machine) throw new Error(`Unknown machine "${machineId}".`);
  return machine;
}

/** Whether a machine is switched on; one that makes nothing always counts as on. @param {GameState} state @param {import('../data/machines.js').Machine} machine */
export function isRunning(state, machine) {
  return !state.switchedOff.includes(machine.id);
}

/**
 * Runs per second a machine does at its job: none while it is switched off, or for one with no job.
 * @param {GameState} state @param {import('../data/machines.js').Machine} machine
 */
export function machineRate(state, machine) {
  if (!machine.output || !isRunning(state, machine)) return 0;
  return level(state, machine.id) * stat(state, machine.output.stat);
}

/**
 * Runs per second from every machine at one job.
 * @param {GameState} state @param {import('../data/machines.js').MachineOutput['job']} job
 */
export function outputRate(state, job) {
  return machines.reduce((rate, machine) => rate + (machine.output?.job === job ? machineRate(state, machine) : 0), 0);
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

/**
 * The supplies in use that something needs: a workshop supply only once a found pattern is
 * crafted from a material made from it, or a machine on offer is built from it.
 * @param {GameState} state
 */
export function suppliesInUse(state) {
  return supplies.filter(supply => supplyInUse(state, supply)
    && (madeFrom(supply).length === 0 || neededFrom(state, supply).length > 0 || machinesBuiltWith(state, supply.id).length > 0));
}

/** @param {GameState} state @param {import('../data/supplies.js').Supply} supply */
export function batchPrice(state, supply) {
  return stat(state, supply.priceStat);
}

/**
 * Whether the test cannot go on by itself: no vinyl for another duck, no duck in the shop whose
 * sale would pay for more, and not the money for a batch either.
 * @param {GameState} state
 */
export function isStuck(state) {
  return state.supplies[VINYL] < tuning.vinylPerDuck
    && state.stockPlain === 0 && state.stockStyled.length === 0
    && state.funds < batchPrice(state, supplyById(VINYL));
}

/**
 * The ducks waiting in the shop, one entry for each look with how many wear it, in the catalog's order.
 * @param {GameState} state
 * @returns {{ place: number, style: import('./style.js').DuckStyle, n: number }[]}
 */
export function shopStock(state) {
  /** @type {Map<number, { style: import('./style.js').DuckStyle, n: number }>} */
  const byPlace = new Map();
  if (state.stockPlain > 0) byPlace.set(catalogPlace(plainStyle()), { style: plainStyle(), n: state.stockPlain });
  for (const duck of state.stockStyled) {
    const place = catalogPlace(duck.style);
    const entry = byPlace.get(place);
    if (entry) entry.n += 1;
    else byPlace.set(place, { style: duck.style, n: 1 });
  }
  return [...byPlace].sort(([a], [b]) => a - b).map(([place, entry]) => ({ place, ...entry }));
}

/** @typedef {import('../data/materials.js').Material} Material */
/** @typedef {import('../data/materials.js').Recipe} Recipe */

/** @param {string} materialId */
export function materialById(materialId) {
  const material = materials.find(m => m.id === materialId);
  if (!material) throw new Error(`Unknown material "${materialId}".`);
  return material;
}

/** How much of a material is on hand. @param {GameState} state @param {Material} material */
export function onHand(state, material) {
  return state.materials[material.id] ?? 0;
}

/**
 * Whether a stock holds all a recipe uses: the materials for a style option, the supplies for a
 * material. Every check before crafting or making asks here.
 * @param {Record<string, number>} stock @param {Recipe} recipe
 */
export function hasFor(stock, recipe) {
  return Object.entries(recipe.uses).every(([id, amount]) => (stock[id] ?? 0) >= amount);
}

/** Whether a material can be made in the workshop: the supplies it is made from are in use. @param {GameState} state @param {Material} material */
export function canMake(state, material) {
  return Object.keys(material.made.uses).every(id => supplyInUse(state, supplyById(id)));
}

/** The ids of the materials some found pattern is crafted from. @param {GameState} state */
function materialsForPatterns(state) {
  return new Set(styleKinds.flatMap(kind => kind.options)
    .filter(option => option.recipe && isKnown(state, option))
    .flatMap(option => Object.keys(/** @type {Recipe} */ (option.recipe).uses)));
}

/**
 * The materials some found pattern is crafted from, or some machine on offer is built from, in
 * catalog order.
 * @param {GameState} state
 */
export function materialsInUse(state) {
  const used = materialsForPatterns(state);
  return materials.filter(material => used.has(material.id) || machinesBuiltWith(state, material.id).length > 0);
}

/**
 * The materials of a family that some found pattern is crafted from, in catalog order: what its
 * machine makes.
 * @param {GameState} state @param {string} family
 */
export function neededInFamily(state, family) {
  const used = materialsForPatterns(state);
  return materials.filter(material => material.family === family && used.has(material.id));
}

/**
 * What the batches would cost that bring the supplies up to one run of a material; nothing when
 * they are all on hand.
 * @param {GameState} state @param {Material} material
 */
export function reorderCost(state, material) {
  return Object.entries(material.made.uses).reduce((sum, [id, amount]) => {
    const supply = supplyById(id);
    const batches = Math.ceil(Math.max(0, amount - state.supplies[id]) / supply.batchSize);
    return sum + batches * batchPrice(state, supply);
  }, 0);
}

/**
 * Whether a material machine could make a run of a material now: its supplies are on hand, or
 * the standing order can buy what is missing.
 * @param {GameState} state @param {Material} material
 */
export function machineCanMake(state, material) {
  return hasFor(state.supplies, material.made)
    || (hasFlag(state, 'autoSupplies') && state.funds >= reorderCost(state, material));
}

/**
 * What a material machine makes next: of what its family's patterns need, what there is least of
 * among what it could make now, the earlier in the catalog on a tie; null when it could make none.
 * @param {GameState} state @param {import('../data/machines.js').Machine} machine
 */
export function nextMaterial(state, machine) {
  const output = machine.output;
  if (output?.job !== 'make') throw new Error(`Machine "${machine.id}" makes no materials.`);
  return neededInFamily(state, output.family)
    .filter(material => machineCanMake(state, material))
    .reduce((/** @type {Material | null} */ least, material) =>
      (least === null || onHand(state, material) < onHand(state, least) ? material : least), null);
}

/**
 * Material machines that would run but can make nothing, for want of raw supplies.
 * @param {GameState} state @param {import('../data/machines.js').Machine} machine
 */
export function makingWaits(state, machine) {
  return machineRate(state, machine) > 0 && nextMaterial(state, machine) === null;
}

/** The machines on offer built with a part, a supply or a material, by its id. @param {GameState} state @param {string} partId */
export function machinesBuiltWith(state, partId) {
  return visibleMachines(state).filter(machine => 'parts' in machine.cost && Object.hasOwn(machine.cost.parts, partId));
}

/** A machine part by id: a supply or a material. Naming neither is a wiring error. @param {string} partId */
export function partById(partId) {
  const part = supplies.find(s => s.id === partId) ?? materials.find(m => m.id === partId);
  if (!part) throw new Error(`"${partId}" is neither a supply nor a material, so nothing can be built from it.`);
  return part;
}

/** The record in the state a part's amount is kept in. @param {GameState} state @param {string} partId */
export function partStock(state, partId) {
  return supplies.includes(/** @type {import('../data/supplies.js').Supply} */ (partById(partId))) ? state.supplies : state.materials;
}

/** How much of a part is on hand. @param {GameState} state @param {string} partId */
export function partOnHand(state, partId) {
  return partStock(state, partId)[partId] ?? 0;
}

/** Whether all the parts are on hand, by id. @param {GameState} state @param {Record<string, number>} parts */
export function hasParts(state, parts) {
  return Object.entries(parts).every(([id, amount]) => partOnHand(state, id) >= amount);
}

/** The materials made from a supply. @param {import('../data/supplies.js').Supply} supply */
export function madeFrom(supply) {
  return materials.filter(material => Object.hasOwn(material.made.uses, supply.id));
}

/** The materials made from a supply that some found pattern is crafted from. @param {GameState} state @param {import('../data/supplies.js').Supply} supply */
export function neededFrom(state, supply) {
  const inUse = materialsInUse(state);
  return madeFrom(supply).filter(material => inUse.includes(material));
}

/** What one of an option costs crafted from materials bought ready-made. @param {import('../data/styles.js').StyleOption} option */
export function itemCost(option) {
  if (!option.recipe) throw new Error(`"${option.id}" is not crafted, so it costs nothing to make.`);
  const { uses, makes } = option.recipe;
  return Object.entries(uses).reduce((sum, [id, amount]) => sum + amount * materialById(id).price, 0) / makes;
}

/** What one of a material costs made from supplies, at their batch prices. @param {GameState} state @param {Material} material */
export function makeCost(state, material) {
  const { uses, makes } = material.made;
  return Object.entries(uses).reduce((sum, [id, amount]) => {
    const supply = supplyById(id);
    return sum + amount * batchPrice(state, supply) / supply.batchSize;
  }, 0) / makes;
}

/** How many of an option are in the storeroom. @param {GameState} state @param {import('../data/styles.js').StyleOption} option */
export function inStoreroom(state, option) {
  return state.storeroom[option.id] ?? 0;
}

/**
 * @typedef {{ supply: import('../data/supplies.js').Supply, n: number }
 *   | { item: import('../data/styles.js').StyleOption, n: number }} Need
 */

/**
 * What making one duck in a style takes: the vinyl it is moulded from, and from the storeroom one
 * of each paint, hat or accessory it wears.
 * @param {import('./style.js').DuckStyle} style
 * @returns {Need[]}
 */
export function duckNeeds(style) {
  return [
    { supply: supplyById(VINYL), n: tuning.vinylPerDuck },
    ...itemsOf(style).map(item => ({ item, n: 1 })),
  ];
}

/** How much of what a need names is on hand. @param {GameState} state @param {Need} need */
export function needOnHand(state, need) {
  return 'supply' in need ? state.supplies[need.supply.id] : inStoreroom(state, need.item);
}

/**
 * What stops the bench duck being made: the first of its needs there is too little of; null when
 * nothing does.
 * @param {GameState} state
 */
export function shipBlocker(state) {
  return duckNeeds(state.bench).find(need => needOnHand(state, need) < need.n) ?? null;
}

/**
 * What selling one of a machine bought with money gives back: what the last one cost, so that
 * buying and selling again comes to nothing. One built from parts gives its parts back instead.
 * @param {GameState} state @param {import('../data/machines.js').Machine} machine
 */
export function resaleValue(state, machine) {
  if (!machine.output) throw new Error(`Machine "${machine.id}" makes nothing, so it cannot be sold.`);
  if (!('money' in machine.cost)) throw new Error(`Machine "${machine.id}" is built from parts, so selling it gives back parts, not money.`);
  return machine.cost.money * machine.cost.growth ** (level(state, machine.id) - 1);
}

/** @param {GameState} state @param {import('../data/machines.js').Machine} machine */
export function machineCost(state, machine) {
  if (!('money' in machine.cost)) throw new Error(`Machine "${machine.id}" is built from parts, so it has no price.`);
  return machine.cost.money * machine.cost.growth ** level(state, machine.id);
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

/**
 * The machines on offer. One that makes materials only once some found pattern needs one of them,
 * since until then it would have nothing to make.
 * @param {GameState} state
 */
export function visibleMachines(state) {
  return machines.filter(machine => machine.reveal(state)
    && (machine.output?.job !== 'make' || neededInFamily(state, machine.output.family).length > 0));
}

/** Whether the test has begun: time runs only once the task has been accepted. @param {GameState} state */
export function hasBegun(state) {
  return state.time > 0;
}

/** Requisitions already bought, in the order the catalog lists them. @param {GameState} state */
export function boughtRequisitions(state) {
  return requisitions.filter(req => state.requisitions.includes(req.id));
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
  if (outputRate(state, 'mould') === 0 || state.supplies[VINYL] >= tuning.vinylPerDuck) return false;
  return !(hasFlag(state, 'autoVinyl') && state.funds >= batchPrice(state, supplyById(VINYL)));
}

/**
 * Whether a machine that dresses ducks could put an option on one now: a found extra in the
 * storeroom, or with the materials to craft it on hand.
 * @param {GameState} state @param {import('../data/styles.js').StyleOption} option
 */
export function onHandForDressing(state, option) {
  return isItem(option) && isKnown(state, option)
    && (inStoreroom(state, option) >= 1 || hasFor(state.materials, /** @type {Recipe} */ (option.recipe)));
}

/**
 * What the machines that dress ducks wait for while they run: 'ducks' with no plain duck in the
 * shop to take, 'extras' with nothing on hand to dress one in; null while neither stops them.
 * @param {GameState} state
 * @returns {'ducks' | 'extras' | null}
 */
export function dressingWaitsFor(state) {
  if (outputRate(state, 'dress') === 0) return null;
  if (state.stockPlain === 0) return 'ducks';
  if (!styleKinds.some(kind => kind.options.some(option => onHandForDressing(state, option)))) return 'extras';
  return null;
}
