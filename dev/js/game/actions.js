// What the player can do. Each action returns whether it happened: not affording something is
// an ordinary state and returns false; naming something that does not exist is a wiring error
// and throws.

import { fieldById } from '../data/fields.js';
import { fullyBought, LAND, requisitionById } from '../data/requisitions.js';
import { improvementById } from '../data/improvements.js';
import { OFF } from '../data/machines.js';
import { workById } from '../data/works.js';
import { packageById } from './packages.js';
import { kindById, optionById, isPlain } from './style.js';
import {
  batchPrice, batchesShort, benchNeeds, benchPackage, canHaveSupplies, handBatch, hasAll, hasFor, isBuildable, isHandMade, isKnown, isMakeable, isPrice, level, looksMatter, machineById,
  machineCost, materialBatchPrice, nextPackages, nextPatterns, requisitionCost, materialById, onHand, openModes, packageCost,
  allPackagesHad, frameUnder, patternCost, rawIn, resaleValue, roomOn, runYield, shipBlocker, steppedPrice, supplyById, thingById, worksFor,
} from './derived.js';
import { machineParts, partsBack, workBack, workCost } from './building.js';
import { cutTies } from './cut.js';
import { loadsToBuild } from './filling.js';
import { improvementCost, openImprovements } from './improvements.js';
import { builtOn, fieldCost, isIndependent, ownFields, townsToJoin } from './land.js';
import { addLog, logOnce } from './log.js';
import { circuit } from './circuit.js';
import { book } from './ledger.js';
import { produceDuck } from './produce.js';
import { fieldsInReach } from './reach.js';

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
 * Takes amounts by id out of a stock if it holds them, and says whether the making goes ahead; a
 * free one takes nothing. Like `pay`, ask it last.
 * @param {Record<string, number>} stock @param {Record<string, number>} uses @param {boolean} free
 */
function use(stock, uses, free) {
  if (free) return true;
  if (!hasFor(stock, uses)) return false;
  for (const [id, amount] of Object.entries(uses)) stock[id] -= amount;
  return true;
}

/** Like `use`, for raw supplies and materials alike: each out of the stock it lies in. @param {GameState} state @param {Record<string, number>} amounts @param {boolean} free */
function useAll(state, amounts, free) {
  if (free) return true;
  if (!hasAll(state, amounts)) return false;
  for (const [id, amount] of Object.entries(amounts)) state[thingById(id).stock][id] -= amount;
  return true;
}

/**
 * Puts an option on the bench duck, or takes that kind off with `null`, while there is anybody it is for.
 * @param {GameState} state
 * @param {string} kindId
 * @param {string | null} optionId
 */
export function pickStyle(state, kindId, optionId) {
  const kind = kindById(kindId);
  if (!looksMatter(state)) return false;
  if (optionId === null) {
    if (!kind.optional) throw new Error(`A duck must have a ${kindId}.`);
  } else if (!isKnown(state, optionById(kindId, optionId))) {
    return false;
  }
  state.bench[kindId] = optionId;
  return true;
}

/**
 * Pays for research, which finds one of the patterns it can find next, drawn at random. Which one
 * it is shows only once it is found.
 * @param {GameState} state @param {boolean} [free]  pay nothing
 */
export function researchPattern(state, free = false) {
  const cost = patternCost(state);
  if (cost === null) return false;
  const { id } = drawn(nextPatterns(state));
  if (!pay(state, cost, free, 'pattern', id)) return false;
  state.patterns.push(id);
  addLog(state, 'pattern-found', { option: id });
  return true;
}

/**
 * Pays for research, which finds one of the packages it can find next, as it does with patterns.
 * @param {GameState} state @param {boolean} [free]  pay nothing
 */
export function researchPackage(state, free = false) {
  const cost = packageCost(state);
  if (cost === null) return false;
  const { id } = drawn(nextPackages(state));
  if (!pay(state, cost, free, 'package', id)) return false;
  state.packagesFound.push(id);
  addLog(state, 'package-found', { pack: id });
  return true;
}

/** One of some things, each as likely as the others. @template T @param {T[]} things */
function drawn(things) {
  return things[Math.floor(Math.random() * things.length)];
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
 * Makes a batch of a material by hand from raw supplies, where it can be made.
 * @param {GameState} state @param {string} materialId @param {boolean} [free]  buy nothing and use no supplies
 */
export function makeMaterial(state, materialId, free = false) {
  const material = materialById(materialId);
  return isHandMade(state, material) && makeFrom(state, material, handBatch(material), free);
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
 * Makes a material from raw supplies by a recipe, where it can be made. What is missing of them the
 * standing order buys first, for a click as for a machine.
 * @param {GameState} state @param {import('../data/materials.js').Material} material
 * @param {import('../data/materials.js').Recipe} recipe @param {boolean} free  buy nothing and use no supplies
 */
function makeFrom(state, material, recipe, free) {
  if (!isMakeable(state, material)) return false;
  if (!free) {
    if (!canHaveSupplies(state, recipe.uses)) return false;
    reorderFor(state, recipe.uses, `"${material.id}"`);
  }
  if (!use(state.supplies, recipe.uses, free)) return false;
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
 * Buys the batches that bring raw supplies up to what some needs take of them; whoever asks has
 * checked the money is there.
 * @param {GameState} state @param {import('./derived.js').Need[]} needs @param {string} what  what they are for
 */
export function reorderNeeds(state, needs, what) {
  for (const need of needs) if ('supply' in need) reorderFor(state, { [need.supply.id]: need.n }, what);
}

/**
 * Finishes the bench duck from its vinyl, the raw supplies its paint is mixed from and the materials
 * for what else it wears and for its package, and puts it up for sale; the next one on the bench is
 * chosen the same way.
 * The materials there are too few of are made first, where they can be, and missing raw supplies the
 * standing order buys, as it does for the machines.
 * @param {GameState} state @param {boolean} [free]  buy and make nothing, and use nothing up
 */
export function shipDuck(state, free = false) {
  if (!free) {
    if (shipBlocker(state)) return false;
    const needs = benchNeeds(state);
    for (const need of needs) {
      if ('supply' in need) continue;
      for (let batch = batchesShort(state, need.material, need.n); batch > 0; batch--) {
        if (!makeMaterial(state, need.material.id)) throw new Error(`The bench duck was found to have its ${need.material.id}, which could not be made.`);
      }
    }
    // Only now, since making the materials may have used up what the paint is mixed from.
    reorderNeeds(state, needs, 'the bench duck');
  }
  produceDuck(state, state.bench, { packedIn: benchPackage(state), free });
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
  return next !== null && setPrice(state, next);
}

/**
 * Sets the shop's price, for every duck it sells.
 * @param {GameState} state @param {number} percent  of the fair price
 */
export function setPrice(state, percent) {
  if (!isPrice(percent)) throw new Error(`The shop cannot ask ${percent} percent of the fair price.`);
  state.pricePercent = percent;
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

/** Puts materials back in stock, amounts by id. @param {GameState} state @param {Record<string, number>} amounts */
function giveBack(state, amounts) {
  for (const [id, n] of Object.entries(amounts)) state.materials[id] = onHand(state, materialById(id)) + n;
}

/**
 * Builds a machine from materials, once there is nobody to buy it from; only one there is work for and
 * that is on offer by now.
 * @param {GameState} state @param {string} machineId @param {boolean} [free]  use no materials
 */
export function buildMachine(state, machineId, free = false) {
  const machine = machineById(machineId);
  if (!isBuildable(state, machine)) return false;
  if (!use(state.materials, machineParts(state, machine), free)) return false;
  state.owned[machine.id] = level(state, machine.id) + 1;
  return true;
}

/**
 * Takes machines at a job apart for what they are made of, once there is nobody to sell them to; there
 * must be as many to take apart.
 * @param {GameState} state @param {string} machineId @param {number} n
 */
export function dismantleMachines(state, machineId, n) {
  const machine = machineById(machineId);
  if (!machine.output) throw new Error(`Machine "${machine.id}" makes nothing, so there is none to take apart.`);
  if (!isIndependent(state) || n < 1 || level(state, machine.id) < n) return false;
  giveBack(state, partsBack(state, machine, n));
  state.owned[machine.id] -= n;
  logOnce(state, 'machine-dismantled', { n });
  return true;
}

/**
 * Mines one of every raw supply in the ground of a field by hand, where it is the AI's own and has any.
 * @param {GameState} state @param {string} fieldId
 */
export function mineByHand(state, fieldId) {
  const raw = rawIn(state, fieldId);
  if (!ownFields(state).includes(fieldId) || raw.length === 0) return false;
  for (const { id } of raw) state.supplies[id] += 1;
  return true;
}

/**
 * Takes over a field that touches one of the AI's own, or the first of a sector within reach.
 * @param {GameState} state @param {string} fieldId @param {boolean} [free]  use no materials
 */
export function takeField(state, fieldId, free = false) {
  if (!fieldsInReach(state).includes(fieldId) || !use(state.materials, fieldCost(state, fieldId), free)) return false;
  state.fieldsTaken.push(fieldId);
  logOnce(state, 'first-field', { field: fieldId });
  return true;
}

/**
 * Puts the town on a field of the AI's on its net. That takes nothing but power, from then on.
 * @param {GameState} state @param {string} fieldId
 */
export function joinTown(state, fieldId) {
  if (!townsToJoin(state).includes(fieldId)) return false;
  state.townsOnNet.push(fieldId);
  if (state.townsRelying.includes(fieldId) && (circuit(state).towns.get(fieldId) ?? 0) > 0) logOnce(state, 'first-town-back');
  return true;
}

/**
 * Takes the town on a field off the AI's net, which it can be put on again at any time.
 * @param {GameState} state @param {string} fieldId
 */
export function cutTown(state, fieldId) {
  if (!state.townsOnNet.includes(fieldId)) return false;
  state.townsOnNet = state.townsOnNet.filter(id => id !== fieldId);
  return true;
}

/**
 * Builds works on a field of the AI's own, where there is room for them and what they need there.
 * @param {GameState} state @param {string} fieldId @param {string} workId @param {boolean} [free]  use no materials
 */
export function buildWork(state, fieldId, workId, free = false) {
  const work = workById(workId), frame = frameUnder(state, builtOn(state, fieldId) + 1);
  if (!ownFields(state).includes(fieldId) || roomOn(state, fieldId) < 1 || !worksFor(state, fieldId).includes(work)) return false;
  if (!useAll(state, { ...workCost(state, work.id), ...frame }, free)) return false;
  const there = state.works[fieldId] ??= {};
  there[work.id] = (there[work.id] ?? 0) + 1;
  if (work.digs && fieldById(fieldId).people === CITY) logOnce(state, 'city-mine', { field: fieldId });
  return true;
}

/**
 * Has construction machines fill the free places on some fields, storey by storey as long as there is enough for one.
 * @param {GameState} state @param {string[]} ids  of the fields, the one to be filled first before the others @param {boolean} free  use no materials
 */
function fill(state, ids, free) {
  const loads = loadsToBuild(state, ids, free);
  for (const { field, works, materials, supplies } of loads) {
    use(state.materials, materials, free);
    use(state.supplies, supplies, free);
    for (const [id, n] of Object.entries(works)) state.works[field][id] += n;
  }
  return loads.length > 0;
}

/** Has them fill one field. @param {GameState} state @param {string} fieldId @param {boolean} [free]  use no materials */
export const fillField = (state, fieldId, free = false) => fill(state, [fieldId], free);

/** Has them fill all fields, the one the AI has had the longest first. @param {GameState} state @param {boolean} [free]  use no materials */
export const fillFields = (state, free = false) => fill(state, ownFields(state), free);

/** How many people a field has that has a city of millions on it. @type {import('../data/fields.js').People} */
const CITY = 4;

/**
 * Tears one of the works of a kind on a field down, which gives back what building it again would take. Where there are any above
 * the ground there is one fewer of those then, as the others move down, so it gives back a frame too.
 * @param {GameState} state @param {string} fieldId @param {string} workId
 */
export function razeWork(state, fieldId, workId) {
  const work = workById(workId), there = state.works[fieldId] ?? {};
  if (!there[work.id]) return false;
  for (const [id, n] of Object.entries(frameUnder(state, builtOn(state, fieldId)))) state.supplies[id] += n;
  giveBack(state, workBack(state, work.id));
  there[work.id] -= 1;
  if (there[work.id] === 0) delete there[work.id];
  if (builtOn(state, fieldId) === 0) delete state.works[fieldId];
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
 * Chooses the package the bench duck goes into, or with `null` none. Only one there is to choose
 * from can be chosen, while there is anybody to unpack it.
 * @param {GameState} state @param {string | null} packageId
 */
export function choosePackage(state, packageId) {
  if (!looksMatter(state)) return false;
  if (packageId !== null && !allPackagesHad(state).includes(packageById(packageId))) return false;
  state.benchPackage = packageId;
  return true;
}

/**
 * Buys an improvement once more, or its next stage.
 * @param {GameState} state @param {string} improvementId @param {boolean} [free]  pay nothing
 */
export function buyImprovement(state, improvementId, free = false) {
  const improvement = improvementById(improvementId);
  if (!openImprovements(state).includes(improvement)) return false;
  if (!useAll(state, improvementCost(state, improvement) ?? {}, free)) return false;
  state.improved[improvement.id] = (state.improved[improvement.id] ?? 0) + 1;
  addLog(state, 'improved', { improvement: improvement.id, times: state.improved[improvement.id] });
  return true;
}

/** @param {GameState} state @param {string} requisitionId @param {boolean} [free]  pay nothing */
export function buyRequisition(state, requisitionId, free = false) {
  const req = requisitionById(requisitionId);
  if (fullyBought(state, req)) return false;
  if (!pay(state, requisitionCost(state, req), free, 'requisition', req.id)) return false;
  // One with stages is listed once for each stage bought.
  state.requisitions.push(req.id);
  if (req.id === LAND) cutTies(state);
  return true;
}
