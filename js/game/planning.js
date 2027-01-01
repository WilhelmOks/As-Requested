// The planning: what the AI's land lacks the most and what it has the most too much of, and the best place on all of it to
// build or tear something down for that. Carrying a proposal out takes computing time, which gathers from the computing
// power resistance leaves free. What is mined for nothing but improvements is no part of it, as nothing says how much of
// that is enough.
//
// Something is short as far as what is taken of it now goes: nothing is told to be lacking while there is still something
// left over from before in its place. But sites and works outlast that, so where to build and what can be done without goes
// by what will be taken for good.

import { fieldById } from '../data/fields.js';
import { planning } from '../data/planning.js';
import { heat, sitesFor, works } from '../data/works.js';
import { yields } from '../data/yields.js';
import { workCost } from './building.js';
import { balances, circuit } from './circuit.js';
import { bringRate, fitsOn, madeOnLand, powerFrom, recipeOf, roomOn } from './derived.js';
import { isFoundOut } from './improvements.js';
import { ownFields, worksOn } from './land.js';
import { whileTimeRuns } from './steady.js';

/** @typedef {import('./state.js').GameState} GameState */
/** @typedef {import('./circuit.js').Balance} Balance */
/** @typedef {import('../data/works.js').Work} Work */

/**
 * Works of a kind to build on a field, or to tear down there.
 * @typedef {object} Step
 * @property {Work} work
 * @property {string} field
 * @property {Work[]} [frees]  what there is room for on the field only once they are torn down, and a use for
 * @property {string} [again]  the field to build them on again, as they are not too many but only in the way
 */

/**
 * Something there is too little or too much of, and what to do about it.
 * @typedef {object} Proposal
 * @property {string} about  the raw supply, by id, or power
 * @property {Balance} balance
 * @property {Step[]} steps  one, or for more power one that burns nothing and one that does, so that how much to rely on either stays
 *   the player's choice; none where there is no room for it on any field
 */

/** What a proposal is about if not a raw supply. */
export const POWER = 'power';

/** The improvement that has the AI plan. */
const PLANNING = 'planned-economy';

/** Whether the AI plans. @param {GameState} state */
export const canPlan = state => isFoundOut(state, PLANNING);

/** The computing power resistance leaves free, which is how much computing time gathers per second. @param {import('./circuit.js').Circuit} now */
export const freeComputing = ({ computing, tied }) => computing * (1 - tied);

/** The most computing time there can be. */
export const mostTime = planning.price * planning.holds;

/** Has computing time gather. @param {GameState} state @param {number} dt  seconds */
export function gatherTime(state, dt) {
  if (canPlan(state)) state.computingTime = Math.min(mostTime, state.computingTime + freeComputing(circuit(state)) * dt);
}

/** The share of what is taken of something that does not come in. @param {number} takes @param {number} gets */
const lackOf = (takes, gets) => (takes > gets ? 1 - gets / takes : 0);

/** How far two sums may be apart and still count as the same. */
const TRACE = 1e-9;

/**
 * The step with the lowest marks, the first of which count the most; as a list, for there may be none.
 * @param {(Step & { marks: number[] })[]} steps
 * @returns {(Step & { marks: number[] })[]}
 */
function best(steps) {
  const isBetter = (/** @type {number[]} */ marks, /** @type {number[]} */ than) => {
    const i = marks.findIndex((mark, n) => Math.abs(mark - than[n]) > TRACE);
    return i >= 0 && marks[i] < than[i];
  };
  return steps.slice(0, 1).map(first => steps.reduce((found, step) => (isBetter(step.marks, found.marks) ? step : found), first));
}

/** What to build next and what to tear down, the most urgent first. @param {GameState} state @returns {{ build: Proposal[], raze: Proposal[] }} */
export const proposals = state => whileTimeRuns(state, () => workOut(state));

/** @param {GameState} state */
function workOut(state) {
  const { supplies, power } = balances(state), { speed } = circuit(state), own = ownFields(state);
  const known = works.filter(({ research }) => isFoundOut(state, research));
  const usedUp = new Set([...known.flatMap(({ burns }) => (burns ? [burns] : [])), ...madeOnLand(state).flatMap(made => Object.keys(recipeOf(state, made).uses))]);
  const balanceOf = (/** @type {string} */ raw) => supplies.get(raw) ?? { takes: 0, lasting: 0, gets: 0 };
  const lacksNow = (/** @type {Balance} */ { takes, gets }) => lackOf(takes, gets), lacksForGood = (/** @type {Balance} */ { lasting, gets }) => lackOf(lasting, gets);

  /**
   * What each yield is good for, and how much a site for it is wanted: as far as that is short, and as much as can be where it
   * is only for improvements or is found nowhere else.
   */
  const uses = new Map(yields.map(({ id }) => {
    const users = known.filter(({ digs, standsBy }) => digs === id || standsBy === id);
    if (usedUp.has(id)) return [id, { about: id, users, wanted: users.length > 0 ? lacksForGood(balanceOf(id)) : 0 }];
    if (users.some(({ gives }) => gives)) return [id, { about: POWER, users, wanted: lacksForGood(power) }];
    return [id, { about: id, users, wanted: users.length > 0 ? 1 : 0 }];
  }));
  /** What the sites of a field are wanted for besides something. @param {string} field @param {string} about */
  const othersFor = (field, about) => fieldById(field).yields.flatMap(id => {
    const use = uses.get(id);
    return use && use.about !== about && use.wanted > TRACE ? [use] : [];
  });
  /** How much they are wanted for that. @param {{ wanted: number }[]} others */
  const rivalry = others => others.reduce((sum, { wanted }) => sum + wanted, 0);

  /** The fields some works could stand on and there is room on for them. @param {Work} work */
  const openTo = work => own.filter(id => [work.digs, work.standsBy].every(takes => takes === undefined || fieldById(id).yields.includes(takes)) && fitsOn(state, id, work));
  /** How short its fuel is with some more of a plant. @param {Work} work @param {number} more */
  const fuelLack = ({ burns, gives = 0 }, more) => {
    if (!burns) return 0;
    const { lasting, gets } = balanceOf(burns);
    return lackOf(lasting + more * gives / heat[burns], gets);
  };
  const pieces = (/** @type {Work} */ work) => Object.values(workCost(state, work.id)).reduce((sum, n) => sum + n, 0);

  const mines = known.flatMap(work => (work.digs && usedUp.has(work.digs) ? [{ work, raw: work.digs, balance: balanceOf(work.digs) }] : []));
  const plants = known.filter(({ gives }) => gives);

  /** The best site for one of some plants: where it is in nobody's way and there is fuel for it, and then for the least material. @param {Work[]} kinds */
  const plant = kinds => best(kinds.flatMap(work => openTo(work)
    .map(field => ({ work, field, marks: [rivalry(othersFor(field, POWER)) + fuelLack(work, 1), pieces(work) / powerFrom(state, work)] }))));

  /** @type {Proposal[]} */
  const build = mines.filter(({ balance }) => lacksNow(balance) > TRACE).map(({ work, raw, balance }) => ({
    about: raw, balance,
    steps: best(openTo(work).map(field => ({ work, field, marks: [rivalry(othersFor(field, raw)), -bringRate(state, field, work)] }))),
  }));
  if (lacksNow(power) > TRACE) build.push({ about: POWER, balance: power, steps: [...plant(plants.filter(({ burns }) => !burns)), ...plant(plants.filter(({ burns }) => burns))] });

  /** Which of that there is room for only with some works gone: for the rest there is already, or not even then. @param {string} field @param {Work} work @param {string} about */
  const freed = (field, work, about) => {
    const room = roomOn(state, field), isFreed = (/** @type {Work} */ user) => sitesFor(user) > room && sitesFor(user) <= room + sitesFor(work);
    return othersFor(field, about).map(other => ({ ...other, users: other.users.filter(isFreed) })).filter(({ users }) => users.length > 0);
  };
  /** What is short with no room for more of it anywhere. */
  const stuck = new Set(build.filter(({ steps }) => steps.length === 0).map(({ about }) => about));
  /** Where else some works could stand, in the way of less than where they do: or they would be built right there again. @param {string} field @param {Work} work @param {string} about */
  const elsewhere = (field, work, about) => {
    const here = rivalry(othersFor(field, about));
    return best(openTo(work).map(other => ({ work, field: other, marks: [rivalry(othersFor(other, about)), work.digs ? -bringRate(state, other, work) : 0] }))
      .filter(({ marks: [there] }) => there < here - TRACE)).map(step => step.field)[0];
  };
  /** Whether there is still enough of something with so much less of it. @param {Balance} balance @param {number} less */
  const isEnough = ({ lasting, gets }, less) => gets - less > lasting - TRACE;
  /** What there could be less of, and what stands for it on which field, with how much less there is without one of them. */
  const standing = [
    ...mines.map(({ work, raw, balance }) => ({
      about: raw, balance, all: own.filter(field => (state.works[field]?.[work.id] ?? 0) > 0).map(field => ({ work, field, less: bringRate(state, field, work) * speed })),
    })),
    { about: POWER, balance: power, all: own.flatMap(field => worksOn(state, field).filter(({ work }) => work.gives).map(({ work }) => ({ work, field, less: powerFrom(state, work) }))) },
  ];
  /**
   * Torn down is what there is too much of, or what stands in the one place something short could be dug up and could as well
   * stand elsewhere. That what is short then has a place comes before all else.
   */
  const raze = standing.map(({ about, balance, all }) => ({
    about, balance,
    steps: best(all.flatMap(({ work, field, less }) => {
      const others = freed(field, work, about), isForStuck = others.some(other => stuck.has(other.about)), isSpare = isEnough(balance, less);
      const again = !isSpare && isForStuck && isEnough(balance, 0) ? elsewhere(field, work, about) : undefined;
      if (!isSpare && again === undefined) return [];
      return [{ work, field, again, frees: others.flatMap(({ users }) => users), marks: [isForStuck ? 0 : 1, isSpare ? 0 : 1, -rivalry(others) - fuelLack(work, 0), less] }];
    })),
  }));
  /** How far down something to be torn down stands: first what makes room for what is stuck, and of that what there is too much of. @param {{ steps: { marks: number[] }[] }} proposal */
  const rank = ({ steps: [{ marks: [forStuck, spare] }] }) => 2 * forStuck + spare;

  return {
    build: build.sort((a, b) => a.balance.gets / a.balance.takes - b.balance.gets / b.balance.takes).slice(0, planning.offers),
    raze: raze.filter(({ steps }) => steps.length > 0).sort((a, b) => rank(a) - rank(b) || a.balance.lasting / a.balance.gets - b.balance.lasting / b.balance.gets).slice(0, planning.offers),
  };
}
