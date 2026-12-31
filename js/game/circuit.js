// The cycle on the AI's own land: mines dig, plants and the generator make power, the factory turns what
// is mined into what is built with, and all of it goes only as fast as there is power and what it takes.
// The power is one for all of the land (see power.js). The towns on the AI's net take of it as well, and
// wake less resistance the more of it they get. Everything flows evenly rather than in whole pieces, so
// that what is short slows down what hangs on it instead of switching it on and off. Resistance slows
// down everything that digs or makes something, and never what gives power or computes, so that whatever
// is wrong with the power is never its doing.

import { contest } from '../data/resistance.js';
import { HOME } from '../data/fields.js';
import { COMPUTING, PLAIN_DUCK } from '../data/machine-things.js';
import { machines } from '../data/machines.js';
import { COAL, VINYL } from '../data/supplies.js';
import { tuning } from '../data/tuning.js';
import { generator, heat, works } from '../data/works.js';
import { fullResistance, tiedUp } from './resistance.js';
import { bringRate, computingFrom, isLeft, isRunning, leftToBurn, level, madeOnLand, materialById, onHand, powerFrom, powerNeed, powerOfOne, rateOfOne, recipeOf, runYield, stat, supplyById } from './derived.js';
import { isIndependent, townPower, worksOn } from './land.js';
import { shareOut } from './power.js';
import { produceDuck } from './produce.js';
import { steady } from './steady.js';
import { plainStyle } from './style.js';

/** @typedef {import('./state.js').GameState} GameState */
/** @typedef {Record<string, number>} Amounts  by the id of a supply or material */

/**
 * Something a run takes from a stock, and the material it takes in its place while there is any.
 * @typedef {{ stock: 'supplies' | 'materials', id: string, n: number, instead?: string }} Taken
 */

/**
 * The machines of one kind making one thing in the factory. Those that make two have a shift for each,
 * and share their time out between them.
 * @typedef {object} Shift
 * @property {import('../data/machines.js').Machine} machine
 * @property {number} takes  the power they need at full speed
 * @property {number} runs  how many they do per second at full speed, with nothing else to make
 * @property {Taken[]} uses  what each run takes
 * @property {{ stock: 'supplies' | 'materials', id: string } | null} fills  what they make; null for ducks
 * @property {number} makes  how much of it per run
 * @property {number} [keeps]  how much of it to have in stock, for what is only made for other machines;
 *   the nearer that is, the less of their time goes into it
 */

/**
 * What stands on the land, which only the player changes.
 * @typedef {object} Layout
 * @property {{ field: string, work: string, raw?: string, parts?: string[], rate: number, takes: number }[]} mines  what digs
 *   up a raw supply or breaks something up into materials, by id: all works of one kind on a field together, that kind by its id, as below
 * @property {{ field: string, work: string, gives: number, burns?: string, stretch: number }[]} plants  `stretch`: how
 *   many times as much power a piece of the fuel comes to as it otherwise would
 * @property {Shift[]} shifts
 * @property {({ field: string, takes: number, computes: number } & ({ machine: import('../data/machines.js').Machine } | { work: string }))[]} centres
 *   what computes, with the power it needs and the computing power it has with it: the machines of one kind
 *   in the factory, or on a field
 * @property {number} computing  the computing power the AI has without any of those
 * @property {{ field: string, wakes: number, takes: number }[]} people  those of every field taken over: the
 *   resistance they put up without power from the AI, and the power their town takes, none where it is not on the net
 * @property {string} key  the same for two that are alike
 */

/** The power that could be made on a field with the fuel there is, and what would be used there if there were enough of it. @typedef {{ most: number, needs: number }} FieldPower */

/**
 * How the power of all the land stands.
 * @typedef {object} Power
 * @property {number} most  what could be made with the fuel there is
 * @property {number} needs  what would be used if there were enough of it
 * @property {number} first  the share of what they need that the towns get, and whatever computes: they are served before all others
 * @property {number} rest  that which everybody else gets
 * @property {number} generator  what the generator makes
 * @property {Record<string, number>} plants  what all plants of a kind make together, by the id of the works
 * @property {number} towns  what the towns use
 * @property {Record<string, number>} machines  what all machines of a kind use, by id
 * @property {Record<string, number>} works  what all works of a kind use, by id
 */

/**
 * What a kind of machine does at the moment.
 * @typedef {object} Doing
 * @property {number} runs  those it does per second
 * @property {number} most  those it could do
 * @property {import('./sim.js').Shortage | null} short  what holds it back
 * @property {string | null} lacks  the id of the supply or material there is too little of, where that does
 * @property {Record<string, import('./throughput.js').Part>} parts  how it works on each of the things it makes, by id
 */

/**
 * What happens on the land at the moment.
 * @typedef {object} Circuit
 * @property {Power} power
 * @property {Map<string, FieldPower>} fields  every field that needs power or has something to make it, by its id
 * @property {Map<string, Record<string, number>>} works  what all works of a kind on a field bring together, by the field's id and theirs: what
 *   mines dig up per second or breaking yards get of each material, the power plants make, or the computing power data centres have
 * @property {Amounts} supplies  how much of each there is more of every second, or less
 * @property {Amounts} materials  likewise
 * @property {Record<string, Doing>} machines  by id, those switched on
 * @property {number} burnt  how many pieces of what is left over are burnt per second
 * @property {number} dug  how many pieces all mines together bring up per second
 * @property {Amounts} made  how much is made per second of each supply and material the factory makes,
 *   whatever becomes of it
 * @property {number} ducks  how many ducks are pressed per second
 * @property {Map<string, number>} towns  the share of what it needs that each town on the net gets, by its field's id
 * @property {Map<string, number>} resisted  the resistance on every field taken over, by its id
 * @property {number} resistance  all of that together
 * @property {number} computing  the computing power there is against it
 * @property {number} tied  the share of the AI it ties up
 * @property {number} speed  how fast that lets mines and machines go, as a share of their own speed
 * @property {string[]} lacksFuel  the raw supplies there is too little of to burn, by id, so that less power can be made than otherwise
 */

/** Everything a run by a recipe takes. @param {import('../data/materials.js').Recipe} recipe @returns {Taken[]} */
function takenBy({ uses, parts = {}, instead = {} }) {
  return [
    ...Object.entries(uses).map(([id, n]) => ({ stock: /** @type {const} */ ('supplies'), id, n, ...(instead[id] && { instead: instead[id] }) })),
    ...Object.entries(parts).map(([id, n]) => ({ stock: /** @type {const} */ ('materials'), id, n })),
  ];
}

/**
 * What the machines of one family make of materials: one all the time, and any others as needed.
 * @param {GameState} state @param {string} family
 */
export function madeBy(state, family) {
  const made = /** @type {import('../data/materials.js').Material[]} */ (madeOnLand(state).filter(material => 'family' in material && material.family === family));
  const always = made.filter(material => material.onLand !== 'as-needed').length;
  if (always !== 1) throw new Error(`Machines at work on the AI's land make one material all the time, but there are ${always} of "${family}".`);
  return made;
}

const layoutOf = steady((/** @type {GameState} */ state) => {
  /** @type {Layout} */
  const layout = { mines: [], plants: [], shifts: [], centres: [], computing: computingFrom(state, contest.computing), people: [], key: '' };
  for (const field of state.fieldsTaken) {
    layout.people.push({ field, wakes: fullResistance(state, field), takes: state.townsOnNet.includes(field) ? townPower(field) : 0 });
  }
  // What no longer gets lost on the way needs no fuel.
  const stretch = stat(state, 'powerYield');
  for (const field of Object.keys(state.works)) {
    for (const { work, n } of worksOn(state, field)) {
      const { id, digs, breaksInto, computes, takes = 0, gives, burns } = work;
      if (digs || breaksInto) layout.mines.push({ field, work: id, raw: digs, parts: breaksInto, rate: n * bringRate(state, field, work), takes: n * powerNeed(state, takes) });
      if (gives) layout.plants.push({ field, work: id, gives: n * powerFrom(state, work), burns, stretch });
      if (computes) layout.centres.push({ field, work: id, takes: n * powerNeed(state, takes), computes: n * computingFrom(state, computes) });
    }
  }
  for (const machine of machines) {
    const n = level(state, machine.id);
    if (!machine.takes || n === 0 || !isRunning(state, machine)) continue;
    const at = { machine, takes: n * powerOfOne(state, machine), runs: n * rateOfOne(state, machine) };
    if (machine.output?.job === 'make') {
      for (const material of madeBy(state, machine.output.family)) {
        const recipe = recipeOf(state, material);
        layout.shifts.push({
          ...at, uses: takenBy(recipe), fills: { stock: 'materials', id: material.id }, makes: recipe.makes * runYield(state, machine),
          ...(material.onLand === 'as-needed' && { keeps: 0 }),
        });
      }
    } else if (machine.output?.job === 'refine') {
      const recipe = recipeOf(state, supplyById(VINYL));
      layout.shifts.push({ ...at, uses: takenBy(recipe), fills: { stock: 'supplies', id: VINYL }, makes: recipe.makes * runYield(state, machine) });
    } else if (machine.output?.job === 'compute') {
      layout.centres.push({ field: HOME, machine, takes: at.takes, computes: at.runs });
    } else {
      layout.shifts.push({ ...at, uses: [{ stock: 'supplies', id: VINYL, n: tuning.vinylPerDuck / runYield(state, machine) }], fills: null, makes: 1 });
    }
  }
  for (const shift of layout.shifts) {
    if (shift.keeps === undefined) continue;
    const perSecond = layout.shifts.flatMap(({ uses, runs }) => uses.filter(({ id }) => id === shift.fills?.id).map(({ n }) => n * runs));
    shift.keeps = perSecond.reduce((sum, n) => sum + n, 0) * tuning.partsSeconds;
  }
  layout.key = JSON.stringify(layout, (name, value) => (name === 'machine' ? value.id : value));
  return layout;
});

/** A share of the whole in steps, so that the same comes up again and again and need not be worked out anew. @param {number} share */
const inSteps = share => Math.round(Math.min(1, Math.max(0, share)) * 100) / 100;

/**
 * How fast something can go on what there is: at full speed with enough for a while of it, and slower as
 * far as that is short.
 * @param {number} have @param {number} perSecond  what it takes at full speed
 */
const pace = (have, perSecond) => (perSecond === 0 ? 1 : inSteps(have / (perSecond * tuning.steadySeconds)));

/**
 * How a shift could go on what there is: how much of its machines' time it has, how fast it goes in that,
 * what it would lack the most if it went slower, as a kind and by its id, and which materials it takes in place of supplies.
 * @typedef {{ share: number, supplied: number, lacks: 'supplies' | 'materials' | 'vinyl', lacksId: string | null, swaps: string[] }} ShiftPace
 */

/**
 * How fast whatever burns and each kind of machine could go on what there is, power aside. What burns
 * goes on at full speed to the last of what is left over, so that none of that lies about for good, and
 * so does what a machine takes in place of something else. Otherwise the fires come first: machines
 * leave them what they need.
 * @param {GameState} state @param {Layout} layout
 */
function pacesOf(state, layout) {
  const onLeftovers = leftToBurn(state).length > 0;
  /** What all fires together burn per second at their most. @type {Amounts} */
  const burning = {};
  for (const { gives, burns, stretch } of [{ ...generator, stretch: 1 }, ...layout.plants]) {
    if (burns) burning[burns] = (burning[burns] ?? 0) + gives / stretch / heat[burns];
  }
  if (onLeftovers) burning[COAL] = 0;
  const left = (/** @type {string} */ id) => state.supplies[id] - (burning[id] ?? 0) * tuning.steadySeconds;
  // What has gone into the ducks begun is taken from the stock only with whole ducks, and would have
  // their presses speed up and slow down with every one.
  const begun = (/** @type {Shift} */ { machine, fills }) => (fills ? 0 : state.progress[machine.id] ?? 0);
  const inStock = (/** @type {string} */ id) => onHand(state, materialById(id));
  /** What goes into each part made only as needed, by the machine that makes it; the rest is for what else that makes. */
  const forParts = (/** @type {Shift} */ { fills, keeps }) => (keeps && fills ? inSteps(1 - inStock(fills.id) / keeps) : 0);
  return {
    onLeftovers,
    fires: /** @type {Amounts} */ (Object.fromEntries(Object.entries(burning).map(([id, perSecond]) => [id, pace(state.supplies[id], perSecond)]))),
    shifts: layout.shifts.map(shift => {
      const parts = layout.shifts.filter(({ machine, keeps }) => machine === shift.machine && keeps !== undefined);
      const share = shift.keeps === undefined ? 1 - parts.reduce((sum, part) => sum + forParts(part), 0) : forParts(shift);
      /** @type {ShiftPace} */
      const found = { share, supplied: 1, lacks: shift.fills ? 'supplies' : 'vinyl', lacksId: null, swaps: [] };
      for (const { stock, id, n, instead } of shift.uses) {
        if (instead && isLeft(state, instead)) {
          found.swaps.push(instead);
          continue;
        }
        const have = stock === 'materials' ? inStock(id) : left(id) - begun(shift) * n;
        const supplied = pace(have, shift.runs * share * n);
        if (supplied >= found.supplied) continue;
        found.supplied = supplied;
        found.lacksId = id;
        if (shift.fills) found.lacks = stock;
      }
      return found;
    }),
  };
}

/** How much heat there is in the fuels, the most first. */
const heats = [...new Set(works.flatMap(({ burns }) => (burns ? [heat[burns]] : [])))].sort((a, b) => b - a);
/** When a plant gives power, by what it burns: first what burns nothing, then what gets the most out of a piece. @param {string} [burns] */
const turnOf = burns => (burns ? 1 + heats.indexOf(heat[burns]) : 0);

/**
 * Everything that makes power, with the most it can.
 * @param {Layout['plants']} plants @param {Amounts} [fires]  how fast what burns each fuel can go on what there is of it; without, there is enough
 */
const sourcesOf = (plants, fires = {}) => [{ field: HOME, gives: generator.gives, burns: generator.burns, stretch: 1 }, ...plants].map(({ field, gives, burns, stretch }) => (
  { field, gives: burns ? gives * (fires[burns] ?? 1) : gives, burns, stretch, turn: turnOf(burns) }));

/** The heat taken out of each fuel for the power every source makes. @param {ReturnType<typeof sourcesOf>} sources @param {number[]} made */
function heatFor(sources, made) {
  /** @type {Amounts} */
  const fires = {};
  sources.forEach(({ burns, stretch }, i) => { if (burns) fires[burns] = (fires[burns] ?? 0) + made[i] / stretch; });
  return fires;
}

/** What was worked out lately for the same layout, by the paces it was for. @type {Map<string, Circuit>} */
const known = new Map();
let knownFor = '';
/** How many of those are kept. The paces swing between a few steps each, and rarely come to more. */
const MOST_KNOWN = 500;

/** What happens on the land at the moment, which its asker must leave as it is. @param {GameState} state */
export function circuit(state) {
  const layout = layoutOf(state);
  const paces = pacesOf(state, layout);
  if (knownFor !== layout.key || known.size > MOST_KNOWN) known.clear();
  knownFor = layout.key;
  const key = JSON.stringify(paces);
  let found = known.get(key);
  if (!found) {
    found = workOut(layout, paces);
    known.set(key, found);
  }
  return found;
}

/**
 * How much more power could be made on some fields than they need, below none where it is less. For all fields
 * together that is what the whole of the land has left, or lacks: plants never make more than is used, so what
 * they make at the moment would always come to nothing.
 * @param {Circuit} now @param {string[]} ids
 */
export const powerLeft = (now, ids) => ids.reduce((sum, id) => {
  const { most, needs } = now.fields.get(id) ?? { most: 0, needs: 0 };
  return sum + most - needs;
}, 0);

/** @param {Layout} layout @param {ReturnType<typeof pacesOf>} paces @returns {Circuit} */
function workOut({ mines, plants, shifts, centres, computing: own, people }, paces) {
  const sources = sourcesOf(plants, paces.fires);
  const most = sources.reduce((sum, { gives }) => sum + gives, 0);

  // The towns and what computes are served first. So the power they get does not hang on what the machines
  // need, which hangs on how much resistance ties up, and that on the two of them; nor does it tie up more
  // where power runs short for the machines alone.
  const first = [...people, ...centres].reduce((sum, { takes }) => sum + takes, 0);
  const { first: served } = shareOut(sources, first, 0);
  const towns = new Map(people.filter(({ takes }) => takes > 0).map(({ field }) => [field, served]));
  const resisted = new Map(people.map(({ field, wakes }) => [field, wakes * (1 - (towns.get(field) ?? 0))]));
  const resistance = [...resisted.values()].reduce((sum, one) => sum + one, 0);
  const computing = centres.reduce((sum, { computes }) => sum + computes * served, own);
  const tied = tiedUp(resistance, computing), speed = 1 - tied;

  /** What each shift needs of power, as fast as it can go on what there is. */
  const inShifts = shifts.map(({ takes }, i) => takes * speed * paces.shifts[i].share * paces.shifts[i].supplied);
  const later = [...mines.map(({ takes }) => takes * speed), ...inShifts].reduce((sum, one) => sum + one, 0);
  const { rest, made } = shareOut(sources, first, later);
  const [fromGenerator, ...fromPlants] = made;
  const fires = heatFor(sources, made);

  /** @type {Circuit} */
  const now = {
    power: { most, needs: first + later, first: served, rest, generator: fromGenerator, plants: {}, towns: 0, machines: {}, works: {} },
    fields: new Map(), works: new Map(), supplies: {}, materials: {}, machines: {},
    burnt: paces.onLeftovers ? fires[COAL] / heat.leftover : 0, dug: 0, made: {}, ducks: 0,
    towns, resisted, resistance, computing, tied, speed,
    lacksFuel: Object.keys(paces.fires).filter(id => paces.fires[id] < 1),
  };

  /** @param {Amounts} stock @param {string} id @param {number} n */
  const add = (stock, id, n) => { stock[id] = (stock[id] ?? 0) + n; };
  const at = (/** @type {string} */ field) => {
    const known = now.fields.get(field) ?? { most: 0, needs: 0 };
    now.fields.set(field, known);
    return known;
  };
  for (const { field, gives } of sources) at(field).most += gives;
  for (const { field, takes } of people) {
    if (takes === 0) continue;
    at(field).needs += takes;
    now.power.towns += takes * served;
  }

  const brings = (/** @type {string} */ field, /** @type {string} */ work, /** @type {number} */ amount) => {
    const there = now.works.get(field) ?? {};
    there[work] = amount;
    now.works.set(field, there);
  };
  for (const { field, work, raw, parts = [], rate, takes } of mines) {
    const got = rate * speed * rest;
    at(field).needs += takes * speed;
    add(now.power.works, work, takes * speed * rest);
    brings(field, work, got);
    for (const id of parts) add(now.materials, id, got);
    if (!raw) continue;
    add(now.supplies, raw, got);
    now.dug += got;
  }
  plants.forEach(({ field, work }, i) => {
    brings(field, work, fromPlants[i]);
    add(now.power.plants, work, fromPlants[i]);
  });
  for (const { field, takes, computes, ...centre } of centres) {
    at(field).needs += takes;
    if ('work' in centre) {
      brings(field, centre.work, computes * served);
      add(now.power.works, centre.work, takes * served);
    } else {
      const runs = computes * served;
      now.machines[centre.machine.id] = { runs, most: computes, short: served < 1 - 1e-6 ? 'power' : null, lacks: null, parts: { [COMPUTING]: { share: 1, runs } } };
      add(now.power.machines, centre.machine.id, takes * served);
    }
  }
  for (const [id, heated] of Object.entries(fires)) if (id !== COAL || !paces.onLeftovers) add(now.supplies, id, -heated / heat[id]);
  shifts.forEach(({ machine, runs: atMost, uses, fills, makes }, i) => {
    const most = atMost * speed;
    const doing = now.machines[machine.id] ??= { runs: 0, most, short: null, lacks: null, parts: {} };
    at(HOME).needs += inShifts[i];
    add(now.power.machines, machine.id, inShifts[i] * rest);
    const { share, supplied, lacks, lacksId, swaps } = paces.shifts[i];
    const part = doing.parts[fills?.id ?? PLAIN_DUCK] = { share, runs: 0 };
    if (share === 0) return;
    const power = supplied > 0 ? rest : 1;
    const isFull = supplied * power > 1 - 1e-6;
    const runs = most * share * (isFull ? 1 : supplied * power);
    for (const { stock, id, n, instead } of uses) {
      if (instead && swaps.includes(instead)) add(now.materials, instead, -n * runs);
      else add(now[stock], id, -n * runs);
    }
    if (fills) {
      add(now[fills.stock], fills.id, makes * runs);
      add(now.made, fills.id, makes * runs);
    } else {
      now.ducks += makes * runs;
    }
    doing.runs += runs;
    part.runs = runs;
    if (isFull || doing.short) return;
    const isUnderfed = supplied < power;
    doing.short = isUnderfed ? lacks : 'power';
    doing.lacks = isUnderfed ? lacksId : null;
  });
  // The parts of its time that a machine spends on one thing and another add up to all of it only but for a trace.
  for (const doing of Object.values(now.machines)) if (doing.short === null) doing.runs = doing.most;
  return now;
}

/**
 * How much of something the land takes per second, and how much of it comes in; of power, how much there is at once.
 * @typedef {object} Balance
 * @property {number} takes
 * @property {number} lasting  what it will take once nothing is left over from before that is used up in its place
 * @property {number} gets
 */

/** How much of its machines' time a shift takes where it makes no more parts than are used. @param {Shift} shift @param {Shift[]} shifts @returns {number} */
function shareAtFull(shift, shifts) {
  if (shift.keeps !== undefined) return Math.min(1, shift.keeps / tuning.partsSeconds / (shift.runs * shift.makes));
  const parts = shifts.filter(({ machine, keeps }) => machine === shift.machine && keeps !== undefined);
  return Math.max(0, 1 - parts.reduce((sum, part) => sum + shareAtFull(part, shifts), 0));
}

/**
 * How it all would balance if nothing ran short. What there is now says little about that: machines that lack something slow
 * down until they take no more of it than comes in, so what is short the most looks as though there were just enough.
 * @param {GameState} state
 * @returns {{ supplies: Map<string, Balance>, power: Balance }}  the raw supplies by id
 */
export function balances(state) {
  const layout = layoutOf(state), { mines, plants, shifts, centres, people } = layout, { speed } = circuit(state), paces = pacesOf(state, layout);
  /** @type {Map<string, Balance>} */
  const supplies = new Map();
  const of = (/** @type {string} */ id) => {
    const known = supplies.get(id) ?? { takes: 0, lasting: 0, gets: 0 };
    supplies.set(id, known);
    return known;
  };
  const take = (/** @type {string} */ id, /** @type {number} */ n, /** @type {boolean} */ isSpared) => {
    const balance = of(id);
    balance.lasting += n;
    if (!isSpared) balance.takes += n;
  };
  const first = [...people, ...centres].reduce((sum, { takes }) => sum + takes, 0);
  let later = 0;
  for (const { raw, rate, takes } of mines) {
    later += takes * speed;
    if (raw) of(raw).gets += rate * speed;
  }
  shifts.forEach((shift, i) => {
    const share = shareAtFull(shift, shifts) * speed, { swaps } = paces.shifts[i];
    later += shift.takes * share;
    for (const { stock, id, n, instead } of shift.uses) if (stock === 'supplies') take(id, n * shift.runs * share, instead !== undefined && swaps.includes(instead));
  });
  const sources = sourcesOf(plants);
  for (const [fuel, heated] of Object.entries(heatFor(sources, shareOut(sources, first, later).made))) take(fuel, heated / heat[fuel], fuel === COAL && paces.onLeftovers);
  return { supplies, power: { takes: first + later, lasting: first + later, gets: sources.reduce((sum, { gives }) => sum + gives, 0) } };
}

/**
 * Lets time pass on the land.
 * @param {GameState} state @param {number} dt  seconds
 * @returns {Record<string, import('./sim.js').MachineRuns>}  the runs of each machine that is switched on
 */
export function runLand(state, dt) {
  if (!isIndependent(state)) throw new Error('There is no land of its own yet for time to pass on.');
  const now = circuit(state);
  burn(state, now.burnt * dt);
  // What the presses take of the vinyl goes duck by duck, below.
  for (const [id, rate] of Object.entries({ ...now.supplies, [VINYL]: now.made[VINYL] ?? 0 })) state.supplies[id] = Math.max(0, state.supplies[id] + rate * dt);
  for (const [id, rate] of Object.entries(now.materials)) state.materials[id] = Math.max(0, onHand(state, materialById(id)) + rate * dt);
  for (const [id, rate] of Object.entries(now.made)) if (rate > 0 && id !== VINYL) state.madeAt[id] = state.time;
  if (now.ducks > 0) pressDucks(state, now, dt);
  return Object.fromEntries(Object.entries(now.machines).map(([id, { runs, most, short }]) => [id, { due: most * dt, done: runs * dt, short }]));
}

/** Presses what the runs since the last duck come to: ducks are whole. @param {GameState} state @param {Circuit} now @param {number} dt */
function pressDucks(state, now, dt) {
  for (const { machine, uses: [{ n: vinyl }], fills } of layoutOf(state).shifts) {
    if (fills) continue;
    const progress = (state.progress[machine.id] ?? 0) + now.machines[machine.id].runs * dt;
    const ducks = Math.floor(progress);
    state.progress[machine.id] = progress - ducks;
    for (let i = 0; i < ducks && state.supplies[VINYL] >= vinyl; i++) produceDuck(state, plainStyle(), { vinyl });
  }
}

/** Burns so many pieces of what is left over, one kind after another. @param {GameState} state @param {number} pieces */
function burn(state, pieces) {
  let left = pieces;
  for (const { stock, thing, have } of leftToBurn(state)) {
    const taken = Math.min(left, have);
    state[stock][thing.id] = have - taken;
    left -= taken;
  }
}
