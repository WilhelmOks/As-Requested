// What a machine takes and what it makes, as its row shows it: how much of each one of them comes to at full
// speed, and how much all of them come to as they work at the moment. For most of it that is per second.

import { ALL_MATERIALS, ALL_SUPPLIES, COMPUTING, machineThings, PLAIN_DUCK, POWER, STYLED_DUCK } from '../data/machine-things.js';
import { materials } from '../data/materials.js';
import { styleKinds } from '../data/styles.js';
import { supplies, VINYL } from '../data/supplies.js';
import { tuning } from '../data/tuning.js';
import { madeBy } from './circuit.js';
import { allPackagesHad, isKnown, isLeft, level, neededInFamily, optionNeeds, needed, powerOfOne, rateOfOne, recipeOf, runYield, supplyById } from './derived.js';
import { isIndependent } from './land.js';

/** @typedef {import('./state.js').GameState} GameState */
/** @typedef {import('../data/machines.js').Machine} Machine */
/** @typedef {Record<string, number>} Amounts  by id */

/**
 * One thing a machine makes, and what a run of it takes and makes.
 * @typedef {{ id: string, takes: Amounts, makes: number, asNeeded?: boolean }} Making  `asNeeded`: it is only made for other machines
 */

/**
 * How the machines of a kind work on one of the things they make: the share of their time that goes into it,
 * and the runs all of them do of it per second.
 * @typedef {{ share: number, runs: number }} Part
 */

/**
 * One of the things a machine takes or makes: how much of it one at full speed comes to, how much all of them
 * do at the moment, and whether they would do more if there were more of it.
 * @typedef {{ id: string, each: number, all: number, lacks: boolean }} Flow
 */

/** @typedef {{ takes: Flow[], makes: Flow[] }} Throughput */

/**
 * How the machines of a kind that people pay for have worked lately.
 * @typedef {object} Work
 * @property {number} share  the share of the runs they had time for that they did
 * @property {import('./sim.js').Shortage | null} short  what they lacked for the others
 * @property {Amounts} mix  what a run came to on average (see `mixBefore`)
 */

const order = [...machineThings, ...supplies, ...materials].map(({ id }) => id);
/** The ids of all there is any of, in the order of the catalogs, which holds wherever something is listed. @param {Amounts} amounts */
export const inOrder = amounts => Object.keys(amounts).sort((a, b) => order.indexOf(a) - order.indexOf(b));

/** @param {Amounts} into @param {Amounts} amounts @param {number} [times] */
export function addAmounts(into, amounts, times = 1) {
  for (const [id, n] of Object.entries(amounts)) into[id] = (into[id] ?? 0) + n * times;
}

/** How a machine makes something by its recipe. @param {GameState} state @param {Machine} machine @param {import('../data/materials.js').Material | import('../data/supplies.js').Supply} thing @returns {Making} */
function byRecipe(state, machine, thing) {
  const { uses, parts = {}, instead = {}, makes } = recipeOf(state, thing);
  const taken = Object.entries(uses).map(([id, n]) => (instead[id] && isLeft(state, instead[id].id) ? [instead[id].id, n * instead[id].n] : [id, n]));
  return {
    id: thing.id, takes: { ...Object.fromEntries(taken), ...parts }, makes: makes * runYield(state, machine),
    asNeeded: 'onLand' in thing && isIndependent(state) && thing.onLand === 'as-needed',
  };
}

/**
 * Everything a machine makes as things are, whichever of it it is at right now.
 * @param {GameState} state @param {Machine} machine @param {Amounts} [mix]  for one that dresses ducks, what a run takes besides the duck
 * @returns {Making[]}
 */
function makingsOf(state, machine, mix = {}) {
  const { output } = machine;
  if (!output) throw new Error(`Machine "${machine.id}" makes nothing, so nothing goes into it.`);
  switch (output.job) {
    case 'mould': return [{ id: PLAIN_DUCK, takes: { [VINYL]: tuning.vinylPerDuck / runYield(state, machine) }, makes: 1 }];
    case 'compute': return [{ id: COMPUTING, takes: {}, makes: 1 }];
    case 'refine': return [byRecipe(state, machine, supplyById(VINYL))];
    case 'make': return materialsOf(state, output.family).map(material => byRecipe(state, machine, material));
    case 'dress': {
      const sum = (/** @type {{ id: string }[]} */ kinds) => kinds.reduce((all, { id }) => all + (mix[id] ?? 0), 0);
      return [{ id: STYLED_DUCK, takes: { [PLAIN_DUCK]: 1, [ALL_SUPPLIES]: sum(supplies), [ALL_MATERIALS]: sum(materials) }, makes: 1 }];
    }
  }
}

/** The materials a machine of a family makes: those there is a use for, and while there is none for any, all it could. @param {GameState} state @param {string} family */
function materialsOf(state, family) {
  if (isIndependent(state)) return madeBy(state, family);
  const used = neededInFamily(state, family);
  return used.length > 0 ? used : materials.filter(material => material.family === family && material.made);
}

/**
 * @param {Making[]} makings @param {Record<string, Part>} parts  by what they make @param {number} rate  the runs one does per second at full speed
 * @param {string[]} lacking  what there is too little of
 * @returns {Throughput}
 */
function flowsOf(makings, parts, rate, lacking) {
  /** @type {Amounts[]} */
  const [takenByOne, takenByAll] = [{}, {}];
  const makes = makings.map(({ id, takes, makes: n }) => {
    const { share, runs } = parts[id] ?? { share: 0, runs: 0 };
    addAmounts(takenByOne, takes, rate * share);
    addAmounts(takenByAll, takes, runs);
    return { id, each: n * rate * share, all: n * runs, lacks: false };
  });
  const takes = inOrder(takenByOne).map(id => ({ id, each: takenByOne[id], all: takenByAll[id], lacks: lacking.includes(id) }));
  return { takes, makes };
}

/**
 * On the AI's own land, where power is one of the things that go into a machine.
 * @param {GameState} state @param {Machine} machine @param {import('./circuit.js').Circuit} now
 * @returns {Throughput}
 */
export function throughputOnLand(state, machine, now) {
  const makings = makingsOf(state, machine), doing = now.machines[machine.id];
  // Resistance holds back all of them but those that compute, and none of them needs less power for it.
  const speed = machine.output?.job === 'compute' ? 1 : now.speed;
  const parts = doing?.parts ?? Object.fromEntries(makings.map(({ id, asNeeded }) => [id, { share: asNeeded ? 0 : 1, runs: 0 }]));
  const { takes, makes } = flowsOf(makings, parts, rateOfOne(state, machine) * speed, doing?.lacks ? [doing.lacks] : []);
  const power = { id: POWER, each: powerOfOne(state, machine), all: now.power.machines[machine.id] ?? 0, lacks: doing?.short === 'power' };
  return { takes: [...takes, power], makes };
}

/**
 * In the factory people pay for, where a machine that makes several things is at one of them at a time, so that only
 * how it has worked lately tells how much of each it makes.
 * @param {GameState} state @param {Machine} machine @param {Work} work  with no runs done by one that is switched off
 * @returns {Throughput}
 */
export function throughputInFactory(state, machine, { share: done, short, mix }) {
  const makings = makingsOf(state, machine, mix), rate = rateOfOne(state, machine), runs = level(state, machine.id) * rate * done;
  const isMixed = machine.output?.job === 'make';
  const parts = Object.fromEntries(makings.map(({ id }) => {
    const share = isMixed ? Math.round((mix[id] ?? 0) * 100) / 100 : 1;
    return [id, { share, runs: runs * share }];
  }));
  return flowsOf(makings, parts, rate, lackingOf(state, makings, short));
}

/** What exactly there is too little of. @param {GameState} state @param {Making[]} makings @param {import('./sim.js').Shortage | null} short @returns {string[]} */
function lackingOf(state, makings, short) {
  switch (short) {
    case 'vinyl': return [VINYL];
    case 'ducks': return [PLAIN_DUCK];
    case 'materials': return [ALL_SUPPLIES, ALL_MATERIALS];
    case 'supplies': return makings.flatMap(({ takes }) => Object.keys(takes).filter(id => state.supplies[id] < takes[id]));
    default: return [];
  }
}

/**
 * What a run comes to on average before there has been any, as though everything took turns: for a machine that makes
 * materials, how much of it goes into each, and for one that dresses ducks, how much of everything it takes
 * besides the duck.
 * @param {GameState} state @param {Machine} machine @returns {Amounts}
 */
export function mixBefore(state, { output }) {
  if (output?.job === 'make') {
    const made = materialsOf(state, output.family);
    return Object.fromEntries(made.map(({ id }) => [id, 1 / made.length]));
  }
  /** @type {Amounts} */
  const mix = {};
  if (output?.job !== 'dress') return mix;
  for (const choices of [...styleKinds.map(({ options }) => options.filter(option => isKnown(state, option))), allPackagesHad(state)]) {
    for (const choice of choices) for (const need of optionNeeds(choice)) addAmounts(mix, { [needed(need).id]: need.n }, 1 / choices.length);
  }
  return mix;
}
