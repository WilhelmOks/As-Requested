// The cycle on the AI's own land: mines dig, plants and the generator make power, the factory turns what
// is mined into what is built with, and all of it goes only as fast as the power gets there and what it
// takes is there. The towns on the AI's net take power as well, and wake less resistance the more of it they get. Everything flows evenly rather than in whole pieces, so that what is short somewhere
// slows down what hangs on it instead of switching it on and off. Containment slows down everything that
// digs or makes something, and never what gives power or computes, so that whatever is wrong with the
// power is never its doing. The other sectors have nets of their own, which send the factory what they
// have left over (see nets.js).

import { containment } from '../data/containment.js';
import { fieldById, HOME, lineEnds } from '../data/fields.js';
import { machines } from '../data/machines.js';
import { FIRST, landOf } from '../data/sectors.js';
import { COAL, VINYL } from '../data/supplies.js';
import { tuning } from '../data/tuning.js';
import { generator, heat, works } from '../data/works.js';
import { fullResistance, tiedUp } from './containment.js';
import { bringRate, isRunning, leftToBurn, level, madeOnLand, materialById, onHand, powerFrom, powerNeed, rateOfOne, recipeOf, runYield, stat, supplyById } from './derived.js';
import { isIndependent, sizeOn, townPower, worksOn } from './land.js';
import { shareOut } from './nets.js';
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
 * @property {{ field: string, work: string, gives: number, burns?: string }[]} plants
 * @property {Shift[]} shifts
 * @property {({ field: string, takes: number, computes: number } & ({ machine: import('../data/machines.js').Machine } | { work: string }))[]} centres
 *   what computes, with the power it needs and the computing power it has with it: the machines of one kind
 *   in the factory, or on a field
 * @property {{ field: string, wakes: number, takes: number }[]} people  those of every field taken over: the
 *   resistance they put up without power from the AI, and the power their town takes, none where it is not on the net
 * @property {{ id: string, a: string, b: string, cables: number, carries: number }[]} lines
 * @property {string[]} sectors  the ids of those with land of the AI's, the factory's first
 * @property {string} key  the same for two that are alike
 */

/**
 * How a field stands with power: how much it needs right now, how much of that it gets, why not more,
 * and how much is made there of the most there could be. `share` is how much of what they need the works
 * and machines get that have to wait for those served first.
 * @typedef {{ needs: number, gets: number, share: number, lack: import('./grid.js').Lack | null, made: number, gives: number }} FieldPower
 */

/**
 * What a kind of machine does at the moment: the runs it does per second, those it could, and what holds it back.
 * @typedef {{ runs: number, most: number, short: import('./sim.js').Shortage | null }} Doing
 */

/**
 * What happens on the land at the moment.
 * @typedef {object} Circuit
 * @property {Map<string, FieldPower>} fields  every field that needs or makes any power, by its id
 * @property {Map<string, Record<string, number>>} works  what all works of a kind on a field bring together, by the field's id and theirs: what
 *   mines dig up per second or breaking yards get of each material, the power plants make, or the computing power data centres have
 * @property {{ id: string, a: string, b: string, cables: number, carries: number, load: number, isTight: boolean }[]} lines
 *   `load` is the power in it, below zero where it runs from b to a; a tight one is full and holds somebody up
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
 * @property {number} containment  the share of that it ties up
 * @property {number} speed  how fast that lets mines and machines go, as a share of their own speed
 * @property {Map<string, import('./nets.js').Delivery>} deliveries  what every other sector does for the power of the factory, by its id
 * @property {number} fromPlants  the power all plants together make
 * @property {number} fromGenerator  the power the generator makes
 * @property {string[]} lacksFuel  the raw supplies there is too little of to burn, by id, so that less power can be made than otherwise
 */

/** What the AI makes its vinyl from. */
function vinylRecipe() {
  const { made } = supplyById(VINYL);
  if (!made) throw new Error('Nothing says what vinyl is made from.');
  return made;
}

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
function madeBy(state, family) {
  const made = madeOnLand(state).filter(material => material.family === family);
  const always = made.filter(material => material.onLand !== 'as-needed').length;
  if (always !== 1) throw new Error(`Machines at work on the AI's land make one material all the time, but there are ${always} of "${family}".`);
  return made;
}

const layoutOf = steady((/** @type {GameState} */ state) => {
  /** @type {Layout} */
  const layout = { mines: [], plants: [], shifts: [], centres: [], people: [], lines: [], sectors: [], key: '' };
  for (const field of state.fieldsTaken) {
    layout.people.push({ field, wakes: fullResistance(state, field), takes: state.townsOnNet.includes(field) ? townPower(field) : 0 });
  }
  const carries = stat(state, 'cableCarries');
  for (const field of Object.keys(state.works)) {
    for (const { work, n } of worksOn(state, field)) {
      const { id, digs, breaksInto, computes, takes = 0, gives, burns } = work;
      if (digs || breaksInto) layout.mines.push({ field, work: id, raw: digs, parts: breaksInto, rate: n * bringRate(state, field, work), takes: n * powerNeed(state, takes) });
      if (gives) layout.plants.push({ field, work: id, gives: n * powerFrom(state, work), burns });
      if (computes) layout.centres.push({ field, work: id, takes: n * powerNeed(state, takes), computes: n * computes });
    }
  }
  for (const machine of machines) {
    const n = level(state, machine.id);
    if (!machine.takes || n === 0 || !isRunning(state, machine)) continue;
    const at = { machine, takes: n * powerNeed(state, machine.takes), runs: n * rateOfOne(state, machine) };
    if (machine.output?.job === 'make') {
      for (const material of madeBy(state, machine.output.family)) {
        const recipe = recipeOf(state, material);
        layout.shifts.push({
          ...at, uses: takenBy(recipe), fills: { stock: 'materials', id: material.id }, makes: recipe.makes * runYield(state, machine),
          ...(material.onLand === 'as-needed' && { keeps: 0 }),
        });
      }
    } else if (machine.output?.job === 'refine') {
      const recipe = vinylRecipe();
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
  for (const [id, cables] of Object.entries(state.cables)) {
    if (cables === 0) continue;
    const [a, b] = lineEnds(id);
    layout.lines.push({ id, a, b, cables, carries: cables * carries * sizeOn(a) });
  }
  layout.sectors = [...new Set([FIRST, ...state.fieldsTaken.map(id => fieldById(id).sector)])];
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
 * what it would lack the most if it went slower, and which materials it takes in place of supplies.
 * @typedef {{ share: number, supplied: number, lacks: 'supplies' | 'materials' | 'vinyl', swaps: string[] }} ShiftPace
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
  for (const { gives, burns } of [generator, ...layout.plants]) if (burns) burning[burns] = (burning[burns] ?? 0) + gives / heat[burns];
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
      const found = { share, supplied: 1, lacks: shift.fills ? 'supplies' : 'vinyl', swaps: [] };
      for (const { stock, id, n, instead } of shift.uses) {
        if (instead && inStock(instead) > 0) {
          found.swaps.push(instead);
          continue;
        }
        const have = stock === 'materials' ? inStock(id) : left(id) - begun(shift) * n;
        const supplied = pace(have, shift.runs * share * n);
        if (supplied >= found.supplied) continue;
        found.supplied = supplied;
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

/** @param {Layout} layout @param {ReturnType<typeof pacesOf>} paces @returns {Circuit} */
function workOut({ mines, plants, shifts, centres, people, lines, sectors }, paces) {
  const sources = [{ field: HOME, gives: generator.gives, burns: generator.burns }, ...plants].map(({ field, gives, burns }) => (
    { field, gives: burns ? gives * paces.fires[burns] : gives, most: gives, burns, turn: turnOf(burns) }));
  const isIn = (/** @type {string} */ sector, /** @type {string} */ field) => fieldById(field).sector === sector;

  // The towns and what computes are served first. So the power they get does not hang on what the machines
  // need, which hangs on containment, and that on the two of them; nor does containment rise where power
  // runs short for the machines alone.
  /** The power for all that computes on a field. @type {Map<string, number>} */
  const forCentres = new Map();
  for (const { field, takes } of centres) forCentres.set(field, (forCentres.get(field) ?? 0) + takes);
  /** @type {(import('./nets.js').SectorNet & { first: { isTown: boolean }[] })[]} */
  const nets = sectors.map(sector => ({
    home: landOf(sector).home, lines: lines.filter(({ a }) => isIn(sector, a)), sources: sources.filter(({ field }) => isIn(sector, field)),
    first: [
      ...people.filter(({ field, takes }) => takes > 0 && isIn(sector, field)).map(({ field, takes }) => ({ field, needs: takes, isTown: true })),
      ...[...forCentres].filter(([field]) => isIn(sector, field)).map(([field, needs]) => ({ field, needs, isTown: false })),
    ],
    rest: [],
  }));
  const early = nets.some(({ first }) => first.length > 0) ? shareOut(nets).balances : [];
  /** The share of its power that each town gets, and all that computes on a field, by the field's id. @type {Map<string, number>[]} */
  const [towns, centresGet] = [new Map(), new Map()];
  nets.forEach(({ first }, net) => first.forEach(({ field, isTown }, i) => (isTown ? towns : centresGet).set(field, early[net].served[i])));
  const resisted = new Map(people.map(({ field, wakes }) => [field, wakes * (1 - (towns.get(field) ?? 0))]));
  const resistance = [...resisted.values()].reduce((sum, one) => sum + one, 0);
  const computing = centres.reduce((sum, { field, computes }) => sum + computes * /** @type {number} */ (centresGet.get(field)), containment.computing);
  const held = tiedUp(resistance, computing), speed = 1 - held;

  /** @type {Map<string, number>} */
  const needs = new Map();
  const need = (/** @type {string} */ field, /** @type {number} */ power) => needs.set(field, (needs.get(field) ?? 0) + power * speed);
  for (const { field, takes } of mines) need(field, takes);
  shifts.forEach(({ takes }, i) => need(HOME, takes * paces.shifts[i].share * paces.shifts[i].supplied));

  const working = [...needs].filter(([, power]) => power > 0).map(([field, power]) => ({ field, needs: power }));
  sectors.forEach((sector, net) => { nets[net].rest = working.filter(({ field }) => isIn(sector, field)); });
  const { balances, deliveries } = shareOut(nets);
  /** What each source makes, whichever net it is in. */
  const made = sources.map(source => {
    const net = nets.findIndex(({ sources }) => sources.includes(source));
    return balances[net].made[nets[net].sources.indexOf(source)];
  });
  const [fromGenerator, ...fromPlants] = made;
  /** The power made by burning each fuel. @type {Amounts} */
  const fires = {};
  sources.forEach(({ burns }, i) => { if (burns) fires[burns] = (fires[burns] ?? 0) + made[i]; });

  /** @type {Circuit} */
  const now = {
    fields: new Map(), works: new Map(), lines: [], supplies: {}, materials: {}, machines: {},
    burnt: paces.onLeftovers ? fires[COAL] / heat.leftover : 0, dug: 0, made: {}, ducks: 0,
    towns, resisted, resistance, computing, containment: held, speed,
    deliveries: new Map(deliveries.map((delivery, i) => [sectors[i + 1], delivery])),
    fromPlants: fromPlants.reduce((sum, one) => sum + one, 0), fromGenerator,
    lacksFuel: Object.keys(paces.fires).filter(id => paces.fires[id] < 1),
  };
  const at = (/** @type {string} */ field) => {
    const known = now.fields.get(field) ?? { needs: 0, gets: 0, share: 0, lack: null, made: 0, gives: 0 };
    now.fields.set(field, known);
    return known;
  };
  nets.forEach(({ first, rest }, net) => {
    const { served, short } = balances[net];
    [...first, ...rest].forEach(({ field, needs }, i) => {
      const here = at(field);
      here.needs += needs;
      here.gets += needs * served[i];
      here.lack ??= short[i];
      if (i >= first.length) here.share = served[i];
    });
  });
  // Where the power of a sector sets out for the factory, it is as if the factory stood there, unless
  // there is nothing yet that could make any.
  deliveries.forEach(({ sent, wanted, lack }, i) => {
    if (wanted === 0 || nets[i + 1].sources.length === 0) return;
    const here = at(nets[i + 1].home);
    here.needs += wanted;
    here.gets += sent;
    here.lack ??= lack;
  });
  sources.forEach(({ field, most }, i) => {
    at(field).made += made[i];
    at(field).gives += most;
  });
  now.lines = nets.flatMap((net, i) => net.lines.map((line, place) => (
    { .../** @type {Layout['lines'][number]} */ (line), load: balances[i].loads[place], isTight: balances[i].tight.has(place) })));

  /** @param {Amounts} stock @param {string} id @param {number} n */
  const add = (stock, id, n) => { stock[id] = (stock[id] ?? 0) + n; };
  const brings = (/** @type {string} */ field, /** @type {string} */ work, /** @type {number} */ amount) => {
    const there = now.works.get(field) ?? {};
    there[work] = amount;
    now.works.set(field, there);
  };
  for (const { field, work, raw, parts = [], rate } of mines) {
    const got = rate * speed * (now.fields.get(field)?.share ?? 0);
    brings(field, work, got);
    for (const id of parts) add(now.materials, id, got);
    if (!raw) continue;
    add(now.supplies, raw, got);
    now.dug += got;
  }
  plants.forEach(({ field, work }, i) => brings(field, work, fromPlants[i]));
  for (const { field, computes, ...centre } of centres) {
    const share = /** @type {number} */ (centresGet.get(field));
    if ('work' in centre) brings(field, centre.work, computes * share);
    else now.machines[centre.machine.id] = { runs: computes * share, most: computes, short: share < 1 - 1e-6 ? 'power' : null };
  }
  for (const [id, power] of Object.entries(fires)) if (id !== COAL || !paces.onLeftovers) add(now.supplies, id, -power / heat[id]);
  shifts.forEach(({ machine, runs: atMost, uses, fills, makes }, i) => {
    const most = atMost * speed;
    const doing = now.machines[machine.id] ??= { runs: 0, most, short: null };
    const { share, supplied, lacks, swaps } = paces.shifts[i];
    if (share === 0) return;
    const power = supplied > 0 ? now.fields.get(HOME)?.share ?? 0 : 1;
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
    if (!isFull) doing.short ??= supplied < power ? lacks : 'power';
  });
  return now;
}

/**
 * Whether the town on a field is without any power: it has no plants of its own any more, and gets none from the AI.
 * @param {GameState} state @param {Circuit} now @param {string} id
 */
export function isDark(state, now, id) {
  return state.townsRelying.includes(id) && !now.towns.get(id);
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
  for (const [id, share] of now.towns) if (share > 0 && !state.townsRelying.includes(id)) state.townsRelying.push(id);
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
