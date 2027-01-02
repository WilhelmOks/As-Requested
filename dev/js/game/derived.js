// Values worked out from the state and the catalogs, never stored.

import { tuning } from '../data/tuning.js';
import { machines, machinesSold, RUNNING } from '../data/machines.js';
import { fullyBought, requisitions, stagesBought } from '../data/requisitions.js';
import { fieldById } from '../data/fields.js';
import { improvements, rawFor } from '../data/improvements.js';
import { supplies, VINYL } from '../data/supplies.js';
import { materials } from '../data/materials.js';
import { packageResearch, patternResearch } from '../data/research.js';
import { patterns, patternsOf, styleKinds } from '../data/styles.js';
import { packageSets } from '../data/packages.js';
import { sitesFor, works } from '../data/works.js';
import { mineable } from '../data/yields.js';
import { addedBy, hasLandFor, improvedBy, isFoundOut, needsToPay, timesImproved } from './improvements.js';
import { builtOn, isIndependent, ownFields, ownIn, richness, worksOn } from './land.js';
import { packageById, packages, shelfPlace } from './packages.js';
import { countOnShelf } from './shelf.js';
import { optionsOf, plainStyle } from './style.js';
import { steady, steadyFor } from './steady.js';
import { reached } from './unlocks.js';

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

/** How many of a stat that counts whole things a multiplier comes to; null for any other stat. @param {{ stat: string, mul: number }} effect */
export function effectCount(effect) {
  const { base, isCount } = /** @type {{ base: number, isCount?: boolean }} */ (statDef(effect.stat));
  return isCount ? base * effect.mul : null;
}

/** A stat's base value multiplied by what every requisition bought does, every machine level owned and every improvement on the AI's own land, and what some of those add to that. */
export const stat = steadyFor((/** @type {GameState} */ state, /** @type {string} */ statId) => {
  let value = statDef(statId).base, added = 0;
  for (const req of requisitions) {
    for (const effect of requisitionEffects(state, req)) if (effect.stat === statId) value *= effect.mul;
  }
  for (const machine of machines) {
    if (machine.effect?.stat === statId) value *= effectAt(machine, level(state, machine.id));
  }
  for (const improvement of improvements) {
    if (improvement.stat !== statId) continue;
    value *= improvedBy(improvement, timesImproved(state, improvement));
    added += addedBy(improvement, timesImproved(state, improvement));
  }
  return value + added;
});

/**
 * What a machine's effect multiplies its stat by at a level: its multiplier once for every level.
 * @param {import('../data/machines.js').Machine} machine @param {number} owned
 */
export function effectAt(machine, owned) {
  if (!machine.effect) throw new Error(`Machine "${machine.id}" has no effect.`);
  return machine.effect.mul ** owned;
}

/** Whether a requisition that sets a flag has been bought. */
export const hasFlag = steadyFor((/** @type {GameState} */ state, /** @type {string} */ flag) => (
  requisitions.some(req => req.flag === flag && state.requisitions.includes(req.id))));

/** Buyers per second at the shop's current price. @param {GameState} state */
export function demand(state) {
  return stat(state, 'demand') * (100 / state.pricePercent) ** tuning.priceElasticity;
}

/**
 * The price one percent up (+1) or down (−1), or null where it can be taken no further that way.
 * @param {GameState} state
 * @param {1 | -1} direction
 */
export function steppedPrice(state, direction) {
  const next = state.pricePercent + direction;
  return isPrice(next) ? next : null;
}

/** Whether the shop's price can be set to this many percent of the fair one. @param {number} percent */
export function isPrice(percent) {
  return Number.isInteger(percent) && percent >= tuning.pricePercent.lowest && percent <= tuning.pricePercent.highest;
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

/** Whether it matters what a duck wears and comes in: only ever to buyers. @param {GameState} state */
export function looksMatter(state) {
  return !isIndependent(state);
}

/**
 * Whether a machine has any work: on its own land the AI has none for some, which it can only
 * dismantle any more.
 * @param {GameState} state @param {import('../data/machines.js').Machine} machine
 */
export function hasWork(state, machine) {
  return !isIndependent(state) || machine.takes !== undefined;
}

/** Whether what improves a machine still does anything: as long as there is work for that machine. @param {GameState} state @param {import('../data/machines.js').Machine} improving */
export function stillImproves(state, { effect }) {
  return machines.some(machine => effect && machine.output && hasWork(state, machine)
    && [machine.output.stat, machine.output.yieldStat].includes(effect.stat));
}

/**
 * What improved machines before, and is there to be had again and again on the AI's own land too, whether or not any of it
 * was bought for money: as long as there is work for these machines.
 * @param {GameState} state
 */
export const improversOnLand = state => (isIndependent(state) ? machines.filter(machine => stillImproves(state, machine)) : []);

/** @param {import('../data/machines.js').Machine} improving */
function priceOnLand({ id, costOnLand }) {
  if (!costOnLand) throw new Error(`"${id}" still improves a machine on the AI's own land, but has no cost there.`);
  return costOnLand;
}

/** What one of them still waits for; none for one that waits for nothing more. @param {GameState} state @param {import('../data/machines.js').Machine} improving */
export function needsToImprove(state, improving) {
  const needs = needsToPay(priceOnLand(improving).cost);
  return reached(state, needs) ? undefined : needs;
}

/** Those of them on offer. @param {GameState} state */
export const openImprovers = state => improversOnLand(state).filter(improving => !needsToImprove(state, improving));

/** What one more of them costs. @param {GameState} state @param {import('../data/machines.js').Machine} improving @returns {Record<string, number>} */
export function improverCost(state, improving) {
  const { cost, growth } = priceOnLand(improving), dearer = growth ** level(state, improving.id);
  return Object.fromEntries(Object.entries(cost).map(([id, n]) => [id, n * dearer]));
}

/**
 * What a machine still waits for before the AI can build it on its own land; none for one that waits for nothing
 * more, nor for one that was sold before, as what that waited for was before it could be bought.
 * @param {GameState} state @param {import('../data/machines.js').Machine} machine
 */
export const needsToBuild = (state, { cost, needs }) => (cost === undefined && needs && !reached(state, needs) ? needs : undefined);

/** The card a machine is in on the AI's own land. @template {string} C @param {{ card: C, cardOnLand?: C }} machine */
export const cardOnLand = ({ card, cardOnLand = card }) => cardOnLand;

/** The card something is offered in now. @template {string} C @param {GameState} state @param {{ card: C, cardOnLand?: C }} offer */
export const cardNow = (state, offer) => (isIndependent(state) ? cardOnLand(offer) : offer.card);

/** Whether the AI has any use for a machine on its own land, be it one to be built yet. @param {GameState} state @param {import('../data/machines.js').Machine} machine */
export const isForLand = (state, machine) => isIndependent(state) && machine.output !== undefined && hasWork(state, machine);

/** Whether the AI can build a machine on its own land. @param {GameState} state @param {import('../data/machines.js').Machine} machine */
export const isBuildable = (state, machine) => isForLand(state, machine) && !needsToBuild(state, machine);

/**
 * How many of a machine the player dismantles in one go: one where there is work for it, and otherwise
 * all of them, as there is no reason to keep any.
 * @param {GameState} state @param {import('../data/machines.js').Machine} machine
 */
export function dismantledAtOnce(state, machine) {
  return hasWork(state, machine) ? 1 : level(state, machine.id);
}

/** Whether a machine is one of those at work on the AI's land, which can be made to run faster. @param {import('../data/machines.js').Machine} machine */
const hasPace = ({ takes }) => takes !== undefined;

/** How many times its own speed a machine is made to run at, which takes as many times its power. @param {GameState} state @param {import('../data/machines.js').Machine} machine */
const sped = (state, machine) => (hasPace(machine) ? stat(state, 'factorySpeed') : 1);

/** How many times as fast every machine runs for all the fields of the AI's together, with so much for each. @param {GameState} state @param {number} each */
export const spedByFields = (state, each) => 1 + ownFields(state).length * each;

/** How many times as fast a machine runs for not having to wait for its supplies, which takes no more power. @param {GameState} state @param {import('../data/machines.js').Machine} machine */
const supplied = (state, machine) => (hasPace(machine) ? spedByFields(state, stat(state, 'speedPerField')) : 1);

/**
 * Runs per second one of a machine at a job does while it runs, as far as resistance lets it. A press
 * moulds one duck a run, so getting more ducks out of the same vinyl has it do more runs in the same time.
 * @param {GameState} state @param {import('../data/machines.js').Machine} machine
 */
export function rateOfOne(state, machine) {
  if (!machine.output) throw new Error(`Machine "${machine.id}" makes nothing, so it does no runs.`);
  const rate = stat(state, machine.output.stat) * sped(state, machine) * supplied(state, machine);
  return machine.output.job === 'mould' ? rate * runYield(state, machine) : rate;
}

/** The computing power the AI gets out of what has so much of it by itself. @param {GameState} state @param {number} computes */
export const computingFrom = (state, computes) => computes * stat(state, 'computingYield');

/** The power one of a machine needs: more the faster it is made to run, but no less where resistance holds it back. @param {GameState} state @param {import('../data/machines.js').Machine} machine */
export const powerOfOne = (state, machine) => (machine.takes ?? 0) * sped(state, machine);

/**
 * Runs per second a machine does at its job while it is supplied: none while it is switched off, or
 * for one with no job.
 * @param {GameState} state @param {import('../data/machines.js').Machine} machine
 */
export function machineRate(state, machine) {
  if (!machine.output || !isRunning(state, machine)) return 0;
  return level(state, machine.id) * rateOfOne(state, machine);
}

/**
 * What a machine gets out of the same supplies in the same time, as a multiple of what it otherwise would:
 * its yield stat, for a machine that has one, and what is improved for all those at work on the AI's
 * own land.
 * @param {GameState} state @param {import('../data/machines.js').Machine} machine
 */
export function runYield(state, machine) {
  return (machine.output?.yieldStat ? stat(state, machine.output.yieldStat) : 1)
    * (machine.takes === undefined ? 1 : stat(state, 'factoryYield'));
}

/**
 * Runs per second from every machine at one job.
 * @param {GameState} state @param {import('../data/machines.js').MachineOutput['job']} job
 */
export function outputRate(state, job) {
  return machines.reduce((rate, machine) => rate + (machine.output?.job === job ? machineRate(state, machine) : 0), 0);
}

/** What a style option adds to a duck's price, in dollars. @param {GameState} state @param {import('../data/styles.js').StyleOption} option */
export function optionWorth(state, option) {
  return option.premium * stat(state, 'styleWorth');
}

/** What a package adds to a duck's price, in percent of what it is worth without. @param {GameState} state @param {Package} pack */
export function packageWorth(state, pack) {
  return pack.percent * stat(state, 'packageWorth');
}

/**
 * What a duck is worth to buyers, its fair price: what a plain one is and whatever its style adds, on
 * top of the two the share its package adds, and all of that times what buyers have been brought to pay.
 * @param {GameState} state @param {import('./style.js').DuckStyle} style
 * @param {string | null} [packedIn]  the id of its package, if it is in one
 */
export function duckWorth(state, style, packedIn) {
  const packed = packedIn ? 1 + packageWorth(state, packageById(packedIn)) / 100 : 1;
  const worn = optionsOf(style).reduce((sum, option) => sum + optionWorth(state, option), 0);
  return (stat(state, 'fairPrice') + worn) * packed * stat(state, 'wholeWorth');
}

/**
 * What the shop asks for a duck, to the cent: its price in percent of what the duck is worth.
 * The price holds for what the style adds as well: extras sold at a fixed sum come to outweigh the
 * duck, and from then on it hardly matters what the shop asks.
 * @param {GameState} state @param {import('./style.js').DuckStyle} style
 * @param {string | null} [packedIn]  the id of its package, if it is in one
 */
export function duckPrice(state, style, packedIn) {
  return Math.round(duckWorth(state, style, packedIn) * state.pricePercent) / 100;
}

/** @param {string} supplyId */
export function supplyById(supplyId) {
  const supply = supplies.find(s => s.id === supplyId);
  if (!supply) throw new Error(`Unknown supply "${supplyId}".`);
  return supply;
}

/** Whether the workshop is set up in which materials are made from raw supplies. @param {GameState} state */
export function hasWorkshop(state) {
  return hasFlag(state, 'crafting');
}

/** @typedef {import('../data/supplies.js').Supply} Supply */

/**
 * Whether a material can be made, by hand or by a machine: any with a workshop, and once the AI is
 * independent, with or without one, what it makes on its own land.
 * @param {GameState} state @param {Material | Supply} material
 */
export function isMakeable(state, material) {
  return isIndependent(state) ? madeOnLand(state).includes(material) : hasWorkshop(state);
}

/** Whether a material can be made by hand. @param {GameState} state @param {Material | Supply} material */
export function isHandMade(state, material) {
  return isMakeable(state, material) && (!isIndependent(state) || ('onLand' in material && material.onLand === 'by-hand'));
}

/**
 * What the AI makes on its own land as far as it has got: what the machines it can build make, in their order, and of what
 * others take, only what those do. Above it all stands what it had to buy as a raw supply before, as the ducks are moulded from it.
 */
export const madeOnLand = steady(state => {
  const outputs = machines.filter(machine => isBuildable(state, machine)).map(({ output }) => output);
  /** @type {(Material | Supply)[]} */
  const made = [
    ...(outputs.some(output => output?.job === 'refine') ? supplies.filter(supply => supply.made) : []),
    ...outputs.flatMap(output => (output?.job === 'make' ? materials.filter(({ onLand, family }) => onLand && family === output.family) : [])),
  ];
  const parts = made.flatMap(material => Object.keys(recipeOf(state, material).parts ?? {}));
  return made.filter(material => !('onLand' in material) || material.onLand !== 'as-needed' || parts.includes(material.id));
});

/** Whether there is any left of a material that is taken in place of something else for as long as there is. @param {GameState} state @param {string} materialId */
export const isLeft = (state, materialId) => onHand(state, materialById(materialId)) > 0;

/** What making a material takes, which can be something else once the AI is independent. @param {GameState} state @param {Material | Supply} material @returns {Recipe} */
export function recipeOf(state, material) {
  const recipe = (isIndependent(state) && 'madeOnLand' in material && material.madeOnLand) || material.made;
  if (!recipe) throw new Error(`Nothing says what "${material.id}" is made from.`);
  return recipe;
}

/**
 * The supplies to list: those something takes, which is vinyl for every duck, what the paint of a
 * found colour is mixed from, and what a material that can be made is made from, or once the AI is
 * independent, what the plants it knows of burn, and what an improvement is paid for in; and below
 * them what is left of others, for which it has no other use then. Not what it makes itself by then,
 * which is listed with the materials.
 * @param {GameState} state
 */
export function suppliesInUse(state) {
  const recipes = [
    ...(isIndependent(state) ? [] : foundOptions(state).map(option => option.paint ?? {})),
    ...materialsListed(state).filter(material => isMakeable(state, material)).map(material => recipeOf(state, material).uses),
  ];
  const burnt = isIndependent(state) ? works.flatMap(({ burns, research }) => (burns && isFoundOut(state, research) ? [burns] : [])) : [];
  const paid = isIndependent(state) ? improvements.flatMap(improvement => (hasLandFor(state, improvement) ? rawFor(improvement) : [])) : [];
  const used = new Set([VINYL, ...recipes.flatMap(uses => Object.keys(uses)), ...burnt, ...paid]);
  const raw = supplies.filter(supply => !madeOnLand(state).includes(supply));
  return withLeftovers(state, raw.filter(supply => used.has(supply.id)), raw);
}

/**
 * The materials to list: those in use, or once the AI is independent those it makes, and below them
 * what is left of others.
 * @param {GameState} state
 */
export function materialsListed(state) {
  return isIndependent(state) ? withLeftovers(state, madeOnLand(state), materials) : materialsInUse(state);
}

/**
 * What the AI has no use for on its own land but to burn it, in the order it does.
 * @type {{ stock: 'supplies' | 'materials', thing: import('../data/supplies.js').Supply | Material }[]}
 */
const leftovers = [
  ...supplies.filter(({ fuel }) => fuel).map(thing => ({ stock: /** @type {const} */ ('supplies'), thing })),
  ...materials.filter(({ fuel }) => fuel).map(thing => ({ stock: /** @type {const} */ ('materials'), thing })),
];

/** What there still is of that, and how many pieces of each. None before the AI is independent. @param {GameState} state */
export function leftToBurn(state) {
  if (!isIndependent(state)) return [];
  return leftovers.map(({ stock, thing }) => ({ stock, thing, have: state[stock][thing.id] ?? 0 })).filter(({ have }) => have > 0);
}

/**
 * What is used, and once the AI is independent, after it what there still is some of in a catalog,
 * except what is only there to be burnt (see leftToBurn).
 * @template {Material | Supply} T
 * @param {GameState} state @param {T[]} used @param {T[]} catalog
 */
function withLeftovers(state, used, catalog) {
  return isIndependent(state) ? [...used, ...catalog.filter(thing => !used.includes(thing) && !thing.fuel && inStock(state, thing.id) > 0)] : used;
}

/**
 * Whether a standing order reorders a supply: it has been bought, the player has not switched it off
 * for this supply, and there is still somebody to order from. Every reorder asks here.
 * @param {GameState} state @param {import('../data/supplies.js').Supply} supply
 */
export function reorders(state, supply) {
  return supply.orderFlag !== undefined && !isIndependent(state)
    && hasFlag(state, supply.orderFlag) && !state.reorderOff.includes(supply.id);
}

/** @param {GameState} state @param {import('../data/supplies.js').Supply} supply */
export function batchPrice(state, supply) {
  if (supply.priceStat === undefined) throw new Error(`Nobody sells "${supply.id}", so it has no price.`);
  return stat(state, supply.priceStat);
}

/** How many ducks wait in the shop for a buyer. @param {GameState} state */
export function unsoldDucks(state) {
  return state.stockPlain + countOnShelf(state.stockStyled);
}

/**
 * Whether the test cannot go on by itself: no vinyl for another duck, no duck in the shop whose
 * sale would pay for more, and not the money for a batch either. Once the AI is independent, no money
 * is needed to go on.
 * @param {GameState} state
 */
export function isStuck(state) {
  return !isIndependent(state)
    && state.supplies[VINYL] < tuning.vinylPerDuck
    && unsoldDucks(state) === 0
    && state.funds < batchPrice(state, supplyById(VINYL));
}

/**
 * The ducks waiting in the shop, one entry for each look in each package with how many there are, in
 * the catalog's order.
 * @param {GameState} state
 * @returns {(import('./state.js').ShelvedKind & { place: number })[]}
 */
export function shopStock(state) {
  const plain = state.stockPlain > 0 ? [{ style: plainStyle(), n: state.stockPlain }] : [];
  return [...plain, ...state.stockStyled].map(kind => ({ place: shelfPlace(kind), ...kind })).sort((a, b) => a.place - b.place);
}

/** @typedef {import('../data/materials.js').Material} Material */
/** @typedef {import('../data/materials.js').Recipe} Recipe */

/** @param {string} materialId */
export function materialById(materialId) {
  const material = materials.find(m => m.id === materialId);
  if (!material) throw new Error(`Unknown material "${materialId}".`);
  return material;
}

/** A raw supply or a material by its id, and which stock it lies in: no two of them have the same. @param {string} id @returns {{ stock: 'supplies' | 'materials', thing: import('../data/supplies.js').Supply | Material }} */
export function thingById(id) {
  const supply = supplies.find(s => s.id === id);
  return supply ? { stock: 'supplies', thing: supply } : { stock: 'materials', thing: materialById(id) };
}

/** How much of a raw supply or a material there is. @param {GameState} state @param {string} id */
export const inStock = (state, id) => state[thingById(id).stock][id] ?? 0;

/** Whether there is enough of raw supplies and materials alike, by id. @param {GameState} state @param {Record<string, number>} amounts */
export const hasAll = (state, amounts) => Object.entries(amounts).every(([id, n]) => inStock(state, id) >= n);

/** What one purchase of a material costs: its whole batch. @param {Material} material */
export function materialBatchPrice(material) {
  if (material.price === undefined || material.batchSize === undefined) throw new Error(`Nobody sells "${material.id}", so it has no price.`);
  return material.price * material.batchSize;
}

/** How much of a material is on hand. @param {GameState} state @param {Material} material */
export function onHand(state, material) {
  return state.materials[material.id] ?? 0;
}

/** Whether there is any left of what a machine takes in place of a raw supply. @param {GameState} state @param {import('../data/machines.js').Machine} machine */
export function hasInstead(state, { output }) {
  return output?.job === 'make' && materials.filter(({ family }) => family === output.family)
    .flatMap(material => Object.values(recipeOf(state, material).instead ?? {})).some(({ id }) => isLeft(state, id));
}

/**
 * Whether a stock holds amounts by id: the materials a style option takes, the supplies a material
 * is made from or a paint is mixed from. Every check before taking from one asks here.
 * @param {Record<string, number>} stock @param {Record<string, number>} uses
 */
export function hasFor(stock, uses) {
  return Object.entries(uses).every(([id, amount]) => (stock[id] ?? 0) >= amount);
}

/** The style options found so far, the plain ones among them. */
const foundOptions = steady(state => styleKinds.flatMap(kind => kind.options).filter(option => isKnown(state, option)));

/** @typedef {import('../data/packages.js').Package} Package */
/** @typedef {import('../data/packages.js').PackageSet} PackageSet */

/**
 * The packages of a set there are to choose from: none without a packaging department, and with one
 * its first and those found by research.
 */
export const packagesHad = steadyFor((/** @type {GameState} */ state, /** @type {PackageSet} */ set) => (
  hasFlag(state, 'packaging') ? set.packages.filter((pack, i) => i === 0 || state.packagesFound.includes(pack.id)) : []));

/** The packages there are to choose from, set after set. */
export const allPackagesHad = steady(state => packageSets.flatMap(set => packagesHad(state, set)));

/**
 * The duck worth the most of all that could be made from what has been found, whether or not there is
 * now what it takes: a plain one, in no package, until there is anything else.
 */
export const dearestDuck = steady(state => {
  /** @type {import('./style.js').DuckStyle} */
  const style = plainStyle();
  for (const kind of styleKinds) {
    const [dearest] = kind.options.filter(option => isKnown(state, option)).sort((a, b) => b.premium - a.premium);
    if (dearest) style[kind.id] = dearest.id;
  }
  const [pack] = [...allPackagesHad(state)].sort((a, b) => b.percent - a.percent);
  return { style, packedIn: pack?.id ?? null };
});

/** The package chosen at the workbench; null for none. @param {GameState} state */
export function benchPackage(state) {
  return state.benchPackage === null ? null : packageById(state.benchPackage);
}

/** Everything there is to choose from that could take materials: the patterns found and the packages. */
const takers = steady(state => [...foundOptions(state), ...allPackagesHad(state)]);

/** The materials some found pattern takes, or some package there is to choose from, in catalog order. */
export const materialsInUse = steady(state => {
  const used = new Set(takers(state).flatMap(taker => Object.keys(taker.uses ?? {})));
  return materials.filter(material => used.has(material.id));
});

/** How much of a material the found pattern or the package that takes the most of it takes. */
const mostTaken = steadyFor((/** @type {GameState} */ state, /** @type {Material} */ material) => (
  Math.max(...takers(state).map(taker => taker.uses?.[material.id] ?? 0))));

/** The materials in use of a family, in catalog order: what its machine makes. */
export const neededInFamily = steadyFor((/** @type {GameState} */ state, /** @type {string} */ family) => (
  materialsInUse(state).filter(material => material.family === family)));

/**
 * What the batches would cost that bring the supplies up to these amounts; nothing when they are
 * all on hand, whether or not anybody sells them.
 * @param {GameState} state @param {Record<string, number>} uses  supply id → amount
 */
function reorderCost(state, uses) {
  return Object.entries(uses).filter(([id, amount]) => state.supplies[id] < amount).reduce((sum, [id, amount]) => {
    const supply = supplyById(id);
    return sum + Math.ceil((amount - state.supplies[id]) / supply.batchSize) * batchPrice(state, supply);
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
  if (material.batchSize === undefined) throw new Error(`Only machines make "${material.id}", so there is no batch to make by hand.`);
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
  return isHandMade(state, material) && canHaveSupplies(state, handBatch(material).uses);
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
 * The raw supplies it takes to have some needs met by hand: those needed as they are, and what the
 * materials there are too few of are made from, in as many batches as each takes; null when one of
 * those cannot be made.
 * @param {GameState} state @param {Need[]} needs
 * @returns {Record<string, number> | null}  supply id → amount
 */
function suppliesToMeet(state, needs) {
  /** @type {Record<string, number>} */
  const uses = {};
  /** @param {string} id @param {number} n */
  const add = (id, n) => { uses[id] = (uses[id] ?? 0) + n; };
  for (const need of needs) {
    if ('supply' in need) {
      add(need.supply.id, need.n);
      continue;
    }
    const batches = batchesShort(state, need.material, need.n);
    if (batches === 0) continue;
    if (!isHandMade(state, need.material)) return null;
    for (const [id, n] of Object.entries(handBatch(need.material).uses)) add(id, batches * n);
  }
  return uses;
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
 * What a material machine makes next: the scarcest of what is needed in its family and it could make
 * now. A material is as scarce as the number of ducks there is enough of it for, going by what takes
 * the most of it, so that one needed several at a time is made until there are that many, however
 * fast the others are used up.
 * @param {GameState} state @param {import('../data/machines.js').Machine} machine
 */
export function nextMaterial(state, machine) {
  if (machine.output?.job !== 'make') throw new Error(`Machine "${machine.id}" makes no materials.`);
  const candidates = neededInFamily(state, machine.output.family).filter(material => canRun(state, material));
  return scarcest(candidates, material => Math.floor(onHand(state, material) / mostTaken(state, material)), material => state.madeAt[material.id]);
}

/**
 * What a crafting robot puts on a duck, of one kind, of the found options it has what they take
 * for; null when its mode takes none of those.
 * @param {GameState} state @param {import('../data/styles.js').StyleKind} kind @param {string} mode  the id of the machine's mode
 * @param {Record<string, number>} stock  the materials there are for it, material id → amount
 */
export function toWear(state, kind, mode, stock) {
  const there = kind.options.filter(option => isKnown(state, option) && canWear(state, option, stock));
  return takenOf(state, there, mode, option => option.premium, state.bench[kind.id]);
}

/**
 * What a crafting robot packs a duck in, of the packages it has the materials for; null when its
 * mode takes none of those.
 * @param {GameState} state @param {string} mode  the id of the machine's mode
 * @param {Record<string, number>} stock  the materials there are for it, material id → amount
 */
export function toPackIn(state, mode, stock) {
  const there = allPackagesHad(state).filter(pack => hasFor(stock, pack.uses));
  return takenOf(state, there, mode, pack => pack.percent, state.benchPackage);
}

/**
 * Which of the things it has what they take for a crafting robot takes: in its mode `turns`, one
 * drawn, so that they take turns; in its mode `best`, the one that adds the most to the price, drawn
 * the same way among those that add alike; in its mode `bench`, the one chosen at the workbench.
 * Null when there is none, or not that one.
 * @template {{ id: string }} T
 * @param {GameState} state @param {T[]} there @param {string} mode  the id of the machine's mode
 * @param {(thing: T) => number} adds  what each adds to the price, against the others
 * @param {string | null} atBench  the id of what is chosen at the workbench; null for none
 * @returns {T | null}
 */
function takenOf(state, there, mode, adds, atBench) {
  if (mode === 'best') {
    const most = Math.max(...there.map(adds));
    return drawnInTurn(state, there.filter(thing => adds(thing) === most));
  }
  if (mode === 'turns') return drawnInTurn(state, there);
  if (mode === 'bench') return there.find(thing => thing.id === atBench) ?? null;
  throw new Error(`No machine that dresses ducks has a mode "${mode}".`);
}

/**
 * Whether there is what a duck takes to wear an option: the raw supplies its paint is mixed from, on
 * hand or reordered, or the materials it is crafted from. A plain option takes nothing and is nothing
 * to put on.
 * @param {GameState} state @param {import('../data/styles.js').StyleOption} option
 * @param {Record<string, number>} stock  the materials there are for it, material id → amount
 */
function canWear(state, option, stock) {
  if (option.paint) return canHaveSupplies(state, option.paint);
  return option.uses !== undefined && hasFor(stock, option.uses);
}

/**
 * One of some things, drawn at random, the likelier the longer ago the crafting robots last gave it
 * to a duck, one never given likeliest; null of none. Taken strictly in turn, the kinds would go round
 * in step, and the same hat would meet the same colour every time.
 * @template {{ id: string }} T
 * @param {GameState} state @param {T[]} things
 * @returns {T | null}
 */
function drawnInTurn(state, things) {
  const turn = (/** @type {T} */ thing) => state.lastWorn.indexOf(thing.id);
  const longestAgoFirst = [...things].sort((a, b) => turn(a) - turn(b));
  // The lower of two draws lands near the front more often than near the back.
  return longestAgoFirst[Math.floor(Math.min(Math.random(), Math.random()) * things.length)] ?? null;
}

/**
 * What a duck takes to wear an option, or to be packed in a package: the raw supplies its paint is
 * mixed from, or the materials it is made from; nothing for a plain one.
 * @param {Pick<import('../data/styles.js').StyleOption, 'paint' | 'uses'>} option
 * @returns {Need[]}
 */
export function optionNeeds(option) {
  return [
    ...Object.entries(option.paint ?? {}).map(([id, n]) => ({ supply: supplyById(id), n })),
    ...Object.entries(option.uses ?? {}).map(([id, n]) => ({ material: materialById(id), n })),
  ];
}

/** What one of a raw supply costs, at its batch price. @param {GameState} state @param {import('../data/supplies.js').Supply} supply */
function supplyPrice(state, supply) {
  return batchPrice(state, supply) / supply.batchSize;
}

/** What wearing an option costs, its materials bought ready-made. @param {GameState} state @param {import('../data/styles.js').StyleOption} option */
export function wearCost(state, option) {
  return optionNeeds(option).reduce((sum, need) => (
    sum + need.n * ('supply' in need ? supplyPrice(state, need.supply) : need.material.price)), 0);
}

/** What one of a material costs made from supplies, at their batch prices. @param {GameState} state @param {Material} material */
export function makeCost(state, material) {
  const { uses, makes } = material.made;
  return Object.entries(uses).reduce((sum, [id, amount]) => sum + amount * supplyPrice(state, supplyById(id)), 0) / makes;
}

/**
 * @typedef {{ supply: import('../data/supplies.js').Supply, n: number } | { material: Material, n: number }} Need
 */

/** The supply or material a need names. @param {Need} need */
export function needed(need) {
  return 'supply' in need ? need.supply : need.material;
}

/**
 * What a duck takes for all it wears, and for the package it goes into, each supply and material
 * once with what they take of it together.
 * @param {import('./style.js').DuckStyle} style @param {Package | null} [packedIn]
 * @returns {Need[]}
 */
export function wearNeeds(style, packedIn = null) {
  /** @type {Need[]} */
  const needs = [];
  for (const need of [...optionsOf(style), ...(packedIn ? [packedIn] : [])].flatMap(optionNeeds)) {
    const same = needs.find(other => needed(other) === needed(need));
    if (same) same.n += need.n;
    else needs.push(need);
  }
  return needs;
}

/**
 * What making one duck in a style takes: the vinyl it is moulded from, and what it takes for all it
 * wears and for the package it goes into.
 * @param {import('./style.js').DuckStyle} style @param {Package | null} [packedIn]
 * @param {number} [vinyl]  the vinyl it is moulded from, where a press's yield makes it less
 * @returns {Need[]}
 */
export function duckNeeds(style, packedIn = null, vinyl = tuning.vinylPerDuck) {
  return [{ supply: supplyById(VINYL), n: vinyl }, ...wearNeeds(style, packedIn)];
}

/** What making the bench duck takes, as it is chosen there. @param {GameState} state */
export function benchNeeds(state) {
  return duckNeeds(state.bench, benchPackage(state));
}

/** How much of what a need names is on hand. @param {GameState} state @param {Need} need */
export function needOnHand(state, need) {
  return 'supply' in need ? state.supplies[need.supply.id] : onHand(state, need.material);
}

/**
 * Takes what a need names out of its stock; its taker checks first that there is enough.
 * @param {GameState} state @param {Need} need
 */
export function takeNeed(state, need) {
  if ('supply' in need) state.supplies[need.supply.id] -= need.n;
  else state.materials[need.material.id] -= need.n;
}

/**
 * What stops the bench duck being made: the first of its needs that cannot be met by hand along
 * with those before it, from what is on hand, made or reordered; null when nothing does.
 * @param {GameState} state
 */
export function shipBlocker(state) {
  /** @type {Need[]} */
  const met = [];
  for (const need of benchNeeds(state)) {
    met.push(need);
    if (!canMeet(state, met)) return need;
  }
  return null;
}

/** Whether some needs can all be met by hand together, from what is on hand, made or reordered. @param {GameState} state @param {Need[]} needs */
function canMeet(state, needs) {
  const uses = suppliesToMeet(state, needs);
  return uses !== null && canHaveSupplies(state, uses);
}

/**
 * The supplies and materials the bench duck is held up by: what stops it being made, and whatever
 * else of its needs could not be met even alone; none when it can be made.
 * @param {GameState} state
 */
export function benchLacks(state) {
  const blocker = shipBlocker(state);
  if (!blocker) return new Set();
  return new Set([blocker, ...benchNeeds(state).filter(need => !canMeet(state, [need]))].map(needed));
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
  if (!machine.cost) throw new Error(`Nobody sells "${machine.id}", so it has no price.`);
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
  return state.patterns.includes(option.id) || !patterns.includes(option);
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

/** Every pattern research has still to find, kind by kind. @param {GameState} state */
export function unfoundPatterns(state) {
  return patterns.filter(option => !isKnown(state, option));
}

/** What finding another pattern costs, whichever it will be; null once every one is found, and where no buyer is left to like one. @param {GameState} state */
export function patternCost(state) {
  if (!looksMatter(state)) return null;
  return findCost(patternResearch, state.patterns.length, unfoundPatterns(state).length);
}

/** What the next pattern found can turn out to be (see nextInOrders). @param {GameState} state */
export function nextPatterns(state) {
  return nextInOrders(styleKinds.map(patternsOf), option => isKnown(state, option), patternResearch);
}

/** Every package there is not yet to choose from, set by set. @param {GameState} state */
export function unfoundPackages(state) {
  const had = packageSets.flatMap(set => packagesHad(state, set));
  return packages.filter(pack => !had.includes(pack));
}

/**
 * What finding another package costs, whichever it will be; null without a packaging department to
 * use it, once every one is found, and where no buyer is left to unpack one.
 * @param {GameState} state
 */
export function packageCost(state) {
  if (!hasFlag(state, 'packaging') || !looksMatter(state)) return null;
  return findCost(packageResearch, state.packagesFound.length, unfoundPackages(state).length);
}

/** What the next package found can turn out to be (see nextInOrders). @param {GameState} state */
export function nextPackages(state) {
  const left = unfoundPackages(state);
  return nextInOrders(packageSets.map(set => set.packages), pack => !left.includes(pack), packageResearch);
}

/** @typedef {import('../data/research.js').Research} Research */

/**
 * What the next find of some research costs; null with nothing left to find.
 * @param {Research} research @param {number} found  how many finds there were @param {number} left  how many there are to come
 */
function findCost({ costs }, found, left) {
  if (left === 0) return null;
  const cost = costs[found];
  if (cost === undefined) throw new Error(`There is no price for find ${found + 1} with ${left} left: every one needs its own.`);
  return cost;
}

/**
 * What the next find of some research can turn out to be: in each order the next one, unless finding
 * it would put the order too far ahead of the one furthest behind. Empty with nothing left to find.
 * @template T
 * @param {T[][]} orders @param {(thing: T) => boolean} had  whether a thing needs no finding any more
 * @param {Research} research
 */
function nextInOrders(orders, had, { mostAhead }) {
  const open = orders.filter(order => !order.every(had));
  const found = (/** @type {T[]} */ order) => order.filter(had).length;
  const fewest = Math.min(...open.map(found));
  return open.filter(order => found(order) < fewest + mostAhead).flatMap(order => order.find(thing => !had(thing)) ?? []);
}

/**
 * The machines on offer. One that makes materials only once one of them is needed, since until then
 * it would have nothing to make. Once the AI is independent, every one it can build, and after them
 * those there is no work for but still any of, to be dismantled.
 * @param {GameState} state
 */
export function visibleMachines(state) {
  if (isIndependent(state)) {
    const idle = machines.filter(machine => machine.output && !hasWork(state, machine) && level(state, machine.id) > 0);
    return [...machines.filter(machine => isBuildable(state, machine)), ...idle];
  }
  return machinesSold.filter(machine => reached(state, machine.needs)
    && (machine.output?.job !== 'make' || neededInFamily(state, machine.output.family).length > 0));
}

/** What the shop waits for before it opens. @type {import('../data/counts.js').Needs} */
export const shopNeeds = { count: 'ducks-made', n: tuning.shopOpensAfter };

/** Whether the shop is open: until it is, and once humans have closed it, nobody comes to buy. @param {GameState} state */
export function shopOpen(state) {
  return reached(state, shopNeeds) && !isIndependent(state);
}

/** Whether the test has begun: time runs only once the task has been accepted. @param {GameState} state */
export function hasBegun(state) {
  return state.time > 0;
}

/** Requisitions already bought, one with stages from its first, in the order the catalog lists them. @param {GameState} state */
export function boughtRequisitions(state) {
  return requisitions.filter(req => stagesBought(state, req) > 0);
}

/** Requisitions on offer: unlocked, and not bought, or for one with stages not to its last. None once there is no money to buy any with. @param {GameState} state */
export function openRequisitions(state) {
  if (isIndependent(state)) return [];
  return requisitions.filter(req => !fullyBought(state, req) && reached(state, req.needs));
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

/** Whether the AI has come so far that it can build some works, wherever they can stand. @param {GameState} state @param {import('../data/works.js').Work} work */
export const canBuild = (state, { research, needs }) => isFoundOut(state, research) && (!needs || reached(state, needs));

/**
 * The works that could stand on a field, whether or not there is room: a mine only where there is what
 * it digs, a plant only beside what it needs there, only what the AI can build by now, and nothing that something
 * better is built in place of there.
 * @param {GameState} state @param {string} fieldId
 */
export function worksFor(state, fieldId) {
  const { yields } = fieldById(fieldId);
  const could = works.filter(work => [work.digs, work.standsBy].every(takes => takes === undefined || yields.includes(takes)) && canBuild(state, work));
  return could.filter(({ id }) => !could.some(({ inPlaceOf }) => inPlaceOf === id));
}

/**
 * How much of each thing works on a field bring per second at full speed, that dig or break up something:
 * more as the AI gets better at it, and where there are many people. What comes from all fields is the more, the more of
 * those there are, and the less of it is wasted, as in a machine, or it would fall far behind what machines make.
 * @param {GameState} state @param {string} fieldId @param {import('../data/works.js').Work} work
 */
export function bringRate(state, fieldId, { id, rate, ratePerField }) {
  const better = stat(state, 'miningYield');
  if (ratePerField !== undefined) return ratePerField * ownFields(state).length * better * stat(state, 'factoryYield');
  if (rate === undefined) throw new Error(`"${id}" neither digs nor breaks up anything.`);
  return rate * better * (1 + richness(fieldId));
}

/** Whether works dig something up that a field yields, or live on it. @param {import('../data/works.js').Work} work @param {string} found  the yield, by id */
const usesYield = ({ digs, standsBy }, found) => digs === found || standsBy === found;

/** How many works on a field use something it yields. @param {GameState} state @param {string} fieldId @param {string} found  the yield, by id */
export function usersOn(state, fieldId, found) {
  return worksOn(state, fieldId).reduce((sum, { work, n }) => (usesYield(work, found) ? sum + n : sum), 0);
}

/** What can be dug up on a field, as far as the AI has any use for it. @param {GameState} state @param {string} fieldId */
export function rawIn(state, fieldId) {
  const { yields } = fieldById(fieldId);
  return mineable.filter(raw => yields.includes(raw.id) && isFoundOut(state, raw.digging.research));
}

/** The most power works give: more as less of it gets lost on the way, and those that live on sun or wind also as the AI gets better at storing it. @param {GameState} state @param {import('../data/works.js').Work} work */
export const powerFrom = (state, { gives = 0, isFitful }) => gives * stat(state, 'powerYield') * (isFitful ? stat(state, 'fitfulPower') : 1);

/** How many sites on a field are still free. @param {GameState} state @param {string} fieldId */
export function roomOn(state, fieldId) {
  return stat(state, 'worksPerField') - builtOn(state, fieldId);
}

/** How many sites are left on all the AI's fields in a sector. @param {GameState} state @param {string} sector */
export const roomIn = (state, sector) => ownIn(state, sector).reduce((sum, field) => sum + roomOn(state, field), 0);

/** Whether there is room on a field for one more of some works. @param {GameState} state @param {string} fieldId @param {import('../data/works.js').Work} work */
export const fitsOn = (state, fieldId, work) => roomOn(state, fieldId) >= sitesFor(work);

/** Whether there are presses that could stand idle: any owned, switched on or not. @param {GameState} state */
export function hasPresses(state) {
  return machines.some(machine => machine.output?.job === 'mould' && level(state, machine.id) > 0);
}

/**
 * Presses that cannot run: there is output but no vinyl, and nothing will reorder it. Not once there
 * is nobody left to buy any from, when there is nothing the player could do about it.
 * @param {GameState} state
 */
export function pressesIdle(state) {
  if (isIndependent(state) || outputRate(state, 'mould') === 0 || state.supplies[VINYL] >= tuning.vinylPerDuck) return false;
  const vinyl = supplyById(VINYL);
  return !(reorders(state, vinyl) && state.funds >= batchPrice(state, vinyl));
}


