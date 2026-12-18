// Values worked out from the state and the catalogs, never stored.

import { tuning } from '../data/tuning.js';
import { machines, RUNNING } from '../data/machines.js';
import { requisitions, stagesBought } from '../data/requisitions.js';
import { supplies, VINYL } from '../data/supplies.js';
import { materials } from '../data/materials.js';
import { styleKinds } from '../data/styles.js';
import { catalogPlace, isItem, optionsOf, plainStyle, premiumOf } from './style.js';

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
 * A stat's base value multiplied by what every requisition bought does and every machine level owned.
 * @param {GameState} state
 * @param {string} statId
 */
export function stat(state, statId) {
  let value = statDef(statId).base;
  for (const req of requisitions) {
    for (const effect of requisitionEffects(state, req)) if (effect.stat === statId) value *= effect.mul;
  }
  for (const machine of machines) {
    if (machine.effect?.stat === statId) value *= effectAt(machine, level(state, machine.id));
  }
  return value;
}

/**
 * What a machine's effect multiplies its stat by at a level: its multiplier once for every level.
 * @param {import('../data/machines.js').Machine} machine @param {number} owned
 */
export function effectAt(machine, owned) {
  if (!machine.effect) throw new Error(`Machine "${machine.id}" has no effect.`);
  return machine.effect.mul ** owned;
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

/**
 * The ways a machine at a job can work now, beside Off: each whose flag has been set.
 * @param {GameState} state @param {import('../data/machines.js').Machine} machine
 */
export function openModes(state, machine) {
  if (!machine.output) throw new Error(`Machine "${machine.id}" makes nothing, so it has no modes.`);
  return (machine.modes ?? [RUNNING]).filter(mode => !mode.flag || hasFlag(state, mode.flag));
}

/**
 * How a machine at a job works while it runs: as last chosen, or until a choice is made, in the
 * first of its open modes.
 * @param {GameState} state @param {import('../data/machines.js').Machine} machine
 */
export function machineMode(state, machine) {
  const open = openModes(state, machine);
  return open.find(mode => mode.id === state.machineModes[machine.id]) ?? open[0];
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
 * What one run of a machine gets out of what it uses, as a multiple of what it otherwise would:
 * its yield stat, for a machine that has one.
 * @param {GameState} state @param {import('../data/machines.js').Machine} machine
 */
export function runYield(state, machine) {
  return machine.output?.yieldStat ? stat(state, machine.output.yieldStat) : 1;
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
 * crafted from a material made from it.
 * @param {GameState} state
 */
export function suppliesInUse(state) {
  return supplies.filter(supply => supplyInUse(state, supply)
    && (madeFrom(supply).length === 0 || neededFrom(state, supply).length > 0));
}

/**
 * Whether a standing order reorders a supply: it has been bought, and the player has not switched
 * it off for this supply. Every reorder asks here.
 * @param {GameState} state @param {import('../data/supplies.js').Supply} supply
 */
export function reorders(state, supply) {
  return hasFlag(state, supply.orderFlag) && !state.reorderOff.includes(supply.id);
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

/** What one purchase of a material costs: its whole batch. @param {Material} material */
export function materialBatchPrice(material) {
  return material.price * material.batchSize;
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

/** The materials some found pattern is crafted from, in catalog order. @param {GameState} state */
export function materialsInUse(state) {
  const used = new Set(styleKinds.flatMap(kind => kind.options)
    .filter(option => isKnown(state, option))
    .flatMap(option => option.paint ? [option.paint] : Object.keys(option.recipe?.uses ?? {})));
  return materials.filter(material => used.has(material.id));
}

/**
 * The materials of a family that some found pattern is crafted from, in catalog order: what its
 * machine makes.
 * @param {GameState} state @param {string} family
 */
export function neededInFamily(state, family) {
  return materialsInUse(state).filter(material => material.family === family);
}

/**
 * What the batches would cost that bring the supplies up to these amounts; nothing when they are
 * all on hand.
 * @param {GameState} state @param {Record<string, number>} uses  supply id → amount
 */
function reorderCost(state, uses) {
  return Object.entries(uses).reduce((sum, [id, amount]) => {
    const supply = supplyById(id);
    const batches = Math.ceil(Math.max(0, amount - state.supplies[id]) / supply.batchSize);
    return sum + batches * batchPrice(state, supply);
  }, 0);
}

/**
 * Whether raw supplies can be had in these amounts now: every one short of them is reordered, and
 * there is the money to buy what is short; nothing is short when they are all on hand.
 * @param {GameState} state @param {Record<string, number>} uses  supply id → amount
 */
export function canHaveSupplies(state, uses) {
  return Object.entries(uses).every(([id, amount]) => state.supplies[id] >= amount || reorders(state, supplyById(id)))
    && state.funds >= reorderCost(state, uses);
}

/**
 * What making a material by hand takes: a batch as big as one bought, from the raw supplies a
 * machine uses for as many, each rounded up to a whole amount where a machine's run does not
 * divide it.
 * @param {Material} material
 * @returns {Recipe}
 */
export function handBatch(material) {
  const { uses, makes } = material.made;
  return {
    uses: Object.fromEntries(Object.entries(uses).map(([id, n]) => [id, Math.ceil(n * material.batchSize / makes)])),
    makes: material.batchSize,
  };
}

/**
 * Whether a machine could make a run of a material now, from raw supplies on hand or reordered.
 * @param {GameState} state @param {Material} material
 */
export function canRun(state, material) {
  return canHaveSupplies(state, material.made.uses);
}

/**
 * Whether a batch of a material can be made by hand now, from raw supplies on hand or reordered.
 * @param {GameState} state @param {Material} material
 */
export function canMakeByHand(state, material) {
  return canMake(state, material) && canHaveSupplies(state, handBatch(material).uses);
}

/**
 * How many batches of a material made by hand it takes to bring what is on hand up to an amount;
 * none when there is that much already.
 * @param {GameState} state @param {Material} material @param {number} amount
 */
export function batchesShort(state, material, amount) {
  return Math.ceil(Math.max(0, amount - onHand(state, material)) / handBatch(material).makes);
}

/**
 * Whether a recipe can be crafted by hand now: the materials it is short of can be made by hand, in
 * as many batches as each takes, from raw supplies on hand or reordered.
 * @param {GameState} state @param {Recipe} recipe
 */
export function canCraftNow(state, recipe) {
  /** @type {Record<string, number>} */
  const supplies = {};
  for (const [id, amount] of Object.entries(recipe.uses)) {
    const material = materialById(id);
    const batches = batchesShort(state, material, amount);
    if (batches === 0) continue;
    if (!canMake(state, material)) return false;
    for (const [supply, n] of Object.entries(handBatch(material).uses)) supplies[supply] = (supplies[supply] ?? 0) + batches * n;
  }
  return canHaveSupplies(state, supplies);
}

/**
 * Which of the things a machine could make now it makes next, so that it keeps them level: the one
 * there is least of; null when there is none. On a tie, the one made longest ago, one never made
 * before any, so that a thing used up as fast as it is made cannot keep the machine to itself; then
 * the one listed first.
 * @template T
 * @param {T[]} candidates
 * @param {(thing: T) => number} have  how many there are
 * @param {(thing: T) => number | undefined} madeAt  the game time it was last made, if ever
 * @returns {T | null}
 */
function scarcest(candidates, have, madeAt) {
  const since = (/** @type {T} */ thing) => madeAt(thing) ?? -Infinity;
  /** @param {T} a @param {T} b */
  const before = (a, b) => have(a) < have(b) || (have(a) === have(b) && since(a) < since(b));
  return candidates.reduce((/** @type {T | null} */ next, thing) => (next === null || before(thing, next) ? thing : next), null);
}

/**
 * The machine that makes a material's family.
 * @param {Material} material
 */
export function machineMaking(material) {
  const machine = machines.find(m => m.output?.job === 'make' && m.output.family === material.family);
  if (!machine) throw new Error(`No machine makes the ${material.family} family of "${material.id}".`);
  return machine;
}

/**
 * The switch a material's machine puts on it, for whether it makes it; null when its machine has
 * none.
 * @param {Material} material
 * @returns {import('../data/machines.js').MaterialSwitch | null}
 */
export function materialSwitch(material) {
  const output = machineMaking(material).output;
  return output?.job === 'make' ? output.materialSwitch ?? null : null;
}

/**
 * Whether a material shows its switch for whether its machine makes it: that machine has one,
 * and there is one of the machine.
 * @param {GameState} state @param {Material} material
 */
export function hasMakingSwitch(state, material) {
  return materialSwitch(material) !== null && level(state, machineMaking(material).id) >= 1;
}

/**
 * Whether the machines make a material, as far as the player has a say: not switched off. Every
 * machine's pick asks here.
 * @param {GameState} state @param {Material} material
 */
export function machinesMake(state, material) {
  return !state.makeOff.includes(material.id);
}

/**
 * What a material machine may make: what its family's found patterns need, less what the player
 * has switched off.
 * @param {GameState} state @param {import('../data/machines.js').Machine} machine
 */
export function mayMake(state, machine) {
  const output = machine.output;
  if (output?.job !== 'make') throw new Error(`Machine "${machine.id}" makes no materials.`);
  return neededInFamily(state, output.family).filter(material => machinesMake(state, material));
}

/**
 * What a material machine makes next: the scarcest of what it may make and could make now.
 * @param {GameState} state @param {import('../data/machines.js').Machine} machine
 */
export function nextMaterial(state, machine) {
  const candidates = mayMake(state, machine).filter(material => canRun(state, material));
  return scarcest(candidates, material => onHand(state, material), material => state.madeAt[material.id]);
}

/**
 * What a crafting machine crafts next, of the found hats and accessories it has the
 * materials for: in its mode `scarcest`, the scarcest of them in the storeroom; in its mode `best`,
 * of each kind only the one adding the most, and of those the scarcest, so the kinds take turns.
 * @param {GameState} state @param {string} mode  the id of the machine's mode
 */
export function nextItem(state, mode) {
  checkStorageMode(mode);
  const craftable = styleKinds.map(kind => kind.options
    .filter(option => isItem(option) && isKnown(state, option) && hasFor(state.materials, /** @type {Recipe} */ (option.recipe))));
  const candidates = mode === 'scarcest' ? craftable.flat()
    : craftable.map(mostLucrative).filter(option => option !== null);
  return scarcestStored(state, candidates);
}

/**
 * What a styling machine puts on a duck, of one kind, from what is on hand: in its mode `scarcest`,
 * what there is least of; in its mode `best`, what adds the most; null with none of the kind there.
 * @param {GameState} state @param {import('../data/styles.js').StyleKind} kind @param {string} mode  the id of the machine's mode
 */
export function toWear(state, kind, mode) {
  checkStorageMode(mode);
  const there = kind.options.filter(option => {
    const need = wornNeed(option);
    return need !== null && needOnHand(state, need) >= need.n;
  });
  return mode === 'scarcest' ? scarcestStored(state, there) : mostLucrative(there);
}

/** The modes of the machines that work from and into the storeroom. @param {string} mode */
function checkStorageMode(mode) {
  if (mode !== 'scarcest' && mode !== 'best') throw new Error(`No machine working the storeroom has a mode "${mode}".`);
}

/**
 * Of some colours, hats and accessories, the one there is least of on hand to wear; on a tie, the
 * one made or crafted longest ago.
 * @param {GameState} state @param {import('../data/styles.js').StyleOption[]} options
 */
function scarcestStored(state, options) {
  return scarcest(options,
    option => needOnHand(state, /** @type {Need} */ (wornNeed(option))),
    option => option.paint ? state.madeAt[option.paint] : state.craftedAt[option.id]);
}

/**
 * Of some options, the one adding the most to a duck's price; null of none.
 * @param {import('../data/styles.js').StyleOption[]} options
 */
function mostLucrative(options) {
  return options.reduce((/** @type {import('../data/styles.js').StyleOption | null} */ best, option) => (
    best === null || option.premium > best.premium ? option : best), null);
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

/** What wearing an option costs, from paint or materials bought ready-made. @param {import('../data/styles.js').StyleOption} option */
export function wearCost(option) {
  if (option.paint) return materialById(option.paint).price;
  if (!option.recipe) throw new Error(`"${option.id}" is neither painted nor crafted, so it costs nothing to wear.`);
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
 *   | { material: Material, n: number }
 *   | { item: import('../data/styles.js').StyleOption, n: number }} Need
 */

/**
 * What making one duck in a style takes: the vinyl it is moulded from, and what wearing each of
 * its options takes.
 * @param {import('./style.js').DuckStyle} style
 * @param {number} [vinyl]  the vinyl it is moulded from, where a press's yield makes it less
 * @returns {Need[]}
 */
export function duckNeeds(style, vinyl = tuning.vinylPerDuck) {
  return [
    { supply: supplyById(VINYL), n: vinyl },
    ...optionsOf(style).map(wornNeed).filter(need => need !== null),
  ];
}

/**
 * What a duck wearing an option takes: a coat of its paint, or one of it from the storeroom; null
 * for an option that takes nothing.
 * @param {import('../data/styles.js').StyleOption} option
 * @returns {Need | null}
 */
export function wornNeed(option) {
  if (option.paint) return { material: materialById(option.paint), n: 1 };
  if (isItem(option)) return { item: option, n: 1 };
  return null;
}

/** How much of what a need names is on hand. @param {GameState} state @param {Need} need */
export function needOnHand(state, need) {
  if ('supply' in need) return state.supplies[need.supply.id];
  if ('material' in need) return onHand(state, need.material);
  return inStoreroom(state, need.item);
}

/**
 * Takes what a need names out of its stock; its taker checks first that there is enough.
 * @param {GameState} state @param {Need} need
 */
export function takeNeed(state, need) {
  if ('supply' in need) state.supplies[need.supply.id] -= need.n;
  else if ('material' in need) state.materials[need.material.id] -= need.n;
  else state.storeroom[need.item.id] -= need.n;
}

/**
 * What stops the bench duck being made: the first of its needs there is too little of, a raw
 * supply only when it cannot be reordered; null when nothing does.
 * @param {GameState} state
 */
export function shipBlocker(state) {
  const suppliesShort = !canHaveSupplies(state, duckSupplies(state.bench));
  return duckNeeds(state.bench)
    .find(need => needOnHand(state, need) < need.n && (!('supply' in need) || suppliesShort)) ?? null;
}

/**
 * The raw supplies a duck of a style is made from, so that what it is short of can be reordered
 * as for any making.
 * @param {import('./style.js').DuckStyle} style
 * @returns {Record<string, number>}  supply id → amount
 */
export function duckSupplies(style) {
  return Object.fromEntries(duckNeeds(style).flatMap(need => 'supply' in need ? [[need.supply.id, need.n]] : []));
}

/**
 * What selling one of a machine gives back: what the last one cost, so that buying and selling
 * again comes to nothing.
 * @param {GameState} state @param {import('../data/machines.js').Machine} machine
 */
export function resaleValue(state, machine) {
  if (!machine.output) throw new Error(`Machine "${machine.id}" makes nothing, so it cannot be sold.`);
  return costAt(machine, level(state, machine.id) - 1);
}

/**
 * What a machine costs with a number of them owned: its price grows by a factor with each one, and
 * is rounded to whole dollars, as every price is.
 * @param {import('../data/machines.js').Machine} machine @param {number} owned
 */
function costAt(machine, owned) {
  return Math.round(machine.cost.money * machine.cost.growth ** owned);
}

/**
 * Which of a machine's stages a level is, and how many times it has been reached: past the last
 * stage, the last is reached again with every level.
 * @param {import('../data/machines.js').Machine} machine @param {number} owned  at least one
 */
export function stageAt(machine, owned) {
  if (!machine.stages?.length) throw new Error(`Machine "${machine.id}" has no stages.`);
  if (owned < 1) throw new Error(`Machine "${machine.id}" is at no stage before one is owned.`);
  const index = Math.min(owned, machine.stages.length) - 1;
  return { stage: machine.stages[index], times: owned - index };
}

/** @param {GameState} state @param {import('../data/machines.js').Machine} machine */
export function machineCost(state, machine) {
  return costAt(machine, level(state, machine.id));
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

/** Whether the shop is open: until it is, nobody comes to buy. @param {GameState} state */
export function shopOpen(state) {
  return state.ducksMade >= tuning.shopOpensAfter;
}

/** Whether the test has begun: time runs only once the task has been accepted. @param {GameState} state */
export function hasBegun(state) {
  return state.time > 0;
}

/** Requisitions already bought, one with stages from its first, in the order the catalog lists them. @param {GameState} state */
export function boughtRequisitions(state) {
  return requisitions.filter(req => stagesBought(state, req) > 0);
}

/** Requisitions on offer: revealed, and not bought, or for one with stages not to its last. @param {GameState} state */
export function openRequisitions(state) {
  return requisitions.filter(req => !fullyBought(state, req) && req.reveal(state));
}

/**
 * Whether a requisition is bought to its end: once, or to its last stage.
 * @param {GameState} state @param {import('../data/requisitions.js').Requisition} req
 */
export function fullyBought(state, req) {
  return stagesBought(state, req) >= (req.stages?.length ?? 1);
}

/**
 * Whether nothing is left to unlock: every pattern found and every requisition bought to its end.
 * More of a machine, and the stages a machine goes on taking after its named ones, are not things
 * to unlock.
 * @param {GameState} state
 */
export function nothingLeftToUnlock(state) {
  return unfoundPatterns(state).length === 0 && requisitions.every(req => fullyBought(state, req));
}

/**
 * The stage of a requisition buying it next reaches; null for one without stages, and for one
 * bought to its last.
 * @param {GameState} state @param {import('../data/requisitions.js').Requisition} req
 */
export function nextStage(state, req) {
  return req.stages?.[stagesBought(state, req)] ?? null;
}

/**
 * What buying a requisition next costs: its cost, or that of the stage it reaches next.
 * @param {GameState} state @param {import('../data/requisitions.js').Requisition} req
 */
export function requisitionCost(state, req) {
  const cost = req.stages ? nextStage(state, req)?.cost : req.cost;
  if (cost === undefined) throw new Error(`Requisition "${req.id}" has nothing left to buy, or no cost.`);
  return cost;
}

/**
 * What a requisition does now: nothing before it is bought, then its effects, or for one with
 * stages those of the last stage bought, which replace the ones before.
 * @param {GameState} state @param {import('../data/requisitions.js').Requisition} req
 */
export function requisitionEffects(state, req) {
  const bought = stagesBought(state, req);
  if (bought === 0) return [];
  return req.stages ? req.stages[bought - 1].effects : req.effects ?? [];
}

/** Whether there are presses that could stand idle: any owned, switched on or not. @param {GameState} state */
export function hasPresses(state) {
  return machines.some(machine => machine.output?.job === 'mould' && level(state, machine.id) > 0);
}

/**
 * Presses that cannot run: there is output but no vinyl, and nothing will reorder it.
 * @param {GameState} state
 */
export function pressesIdle(state) {
  if (outputRate(state, 'mould') === 0 || state.supplies[VINYL] >= tuning.vinylPerDuck) return false;
  const vinyl = supplyById(VINYL);
  return !(reorders(state, vinyl) && state.funds >= batchPrice(state, vinyl));
}


